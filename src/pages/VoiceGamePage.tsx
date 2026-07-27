import type { PointerEvent as ReactPointerEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ArrowLeft,
  CircleDollarSign,
  Infinity as InfinityIcon,
  Languages,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
} from "lucide-react";
import { Link } from "react-router-dom";
import PageMeta from "@/components/common/PageMeta";
import {
  createVoiceRunnerGame,
  RUNNER_MAX_HEALTH,
  type RunnerPhase,
} from "@/game/VoiceRunnerGame";
import { createEndlessLevel, getStageClearBonus } from "@/game/endless";
import {
  fetchLeaderboard,
  getPlayerNameLength,
  type LeaderboardEntry,
  loadLocalPlayerProfile,
  type LocalPlayerProfile,
  sanitizePlayerName,
  saveLocalPlayerProfile,
  startEndlessRun,
  submitLeaderboardScore,
} from "@/game/leaderboard";
import { LEVELS } from "@/game/levels";
import type { ScoreProofEvent } from "@/game/scoreProof";
import {
  completeCampaignLevel,
  createDefaultProgress,
  parseCampaignProgress,
  PROGRESS_STORAGE_KEY,
} from "@/game/progress";
import { useI18n } from "@/i18n/I18nProvider";
import { localizeLevel } from "@/i18n/game";
import { localizeErrorMessage } from "@/i18n/translations";
import { localizePath } from "@/lib/sitePaths";
import "./VoiceGamePage.css";

type MicStatus = "idle" | "requesting" | "active" | "denied";
type GameMode = "campaign" | "endless";
type SubmitState = "idle" | "auto" | "submitting" | "success" | "error";

const meterBars = Array.from({ length: 18 }, (_, index) => index);

const loadCampaignProgress = () => {
  if (typeof window === "undefined") return createDefaultProgress();
  try {
    return parseCampaignProgress(
      window.localStorage.getItem(PROGRESS_STORAGE_KEY),
      LEVELS.length,
    );
  } catch {
    return createDefaultProgress();
  }
};

const VoiceGamePage = () => {
  const { formatNumber, language, t, toggleLanguage } = useI18n();
  const gameHostRef = useRef<HTMLDivElement>(null);
  const volumeRef = useRef(0);
  const manualInputRef = useRef(0);
  const phaseRef = useRef<RunnerPhase>("intro");
  const healthRef = useRef(RUNNER_MAX_HEALTH);
  const scoreRef = useRef(0);
  const endlessStageRef = useRef(0);
  const endlessRunTicketRef = useRef("");
  const endlessRunStartedAtRef = useRef(0);
  const scoreProofEventsRef = useRef<ScoreProofEvent[]>([]);
  const endlessStartingRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioFrameRef = useRef<number | null>(null);
  const lastMeterPaintRef = useRef(0);
  const noiseFloorRef = useRef(0.015);

  const [phase, setPhase] = useState<RunnerPhase>("intro");
  const [gameMode, setGameMode] = useState<GameMode>("campaign");
  const [levelIndex, setLevelIndex] = useState(0);
  const [endlessStage, setEndlessStage] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const [volume, setVolume] = useState(0);
  const [progress, setProgress] = useState(0);
  const [runes, setRunes] = useState({ collected: 0, total: 0 });
  const [lives, setLives] = useState(3);
  const [health, setHealth] = useState(RUNNER_MAX_HEALTH);
  const [score, setScore] = useState(0);
  const [damagePulse, setDamagePulse] = useState(0);
  const [micStatus, setMicStatus] = useState<MicStatus>("idle");
  const [campaignProgress, setCampaignProgress] =
    useState(loadCampaignProgress);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState("");
  const [playerProfile, setPlayerProfile] = useState(loadLocalPlayerProfile);
  const playerProfileRef = useRef(playerProfile);
  const [playerName, setPlayerName] = useState(playerProfile.name);
  const [showScoreForm, setShowScoreForm] = useState(false);
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [submitMessage, setSubmitMessage] = useState("");
  const [endlessStarting, setEndlessStarting] = useState(false);
  const [endlessStartError, setEndlessStartError] = useState("");

  const level = useMemo(
    () =>
      localizeLevel(
        gameMode === "endless"
          ? createEndlessLevel(endlessStage)
          : LEVELS[levelIndex],
        language,
      ),
    [endlessStage, gameMode, language, levelIndex],
  );
  const localizedLevels = useMemo(
    () => LEVELS.map((item) => localizeLevel(item, language)),
    [language],
  );
  const themeId = level.themeId ?? level.id;

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    playerProfileRef.current = playerProfile;
  }, [playerProfile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PROGRESS_STORAGE_KEY,
        JSON.stringify(campaignProgress),
      );
    } catch {
      // Storage may be unavailable in strict privacy modes; gameplay still works.
    }
  }, [campaignProgress]);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError("");
    try {
      setLeaderboard(
        await fetchLeaderboard(
          playerProfileRef.current.playerKey,
          t("leaderboard.anonymous"),
        ),
      );
    } catch (error) {
      setLeaderboardError(
        error instanceof Error
          ? localizeErrorMessage(error.message, language)
          : t("error.leaderboardUnavailable"),
      );
    } finally {
      setLeaderboardLoading(false);
    }
  }, [language, t]);

  useEffect(() => {
    void refreshLeaderboard();
  }, [refreshLeaderboard]);

  const persistProfile = useCallback((profile: LocalPlayerProfile) => {
    playerProfileRef.current = profile;
    setPlayerProfile(profile);
    saveLocalPlayerProfile(profile);
  }, []);

  const syncLeaderboardRecord = useCallback(
    async (name: string, finalScore: number, reachedStage: number) => {
      const safeName = sanitizePlayerName(name);
      const ticket = endlessRunTicketRef.current;
      if (!ticket) throw new Error(t("error.missingTicket"));
      const entry = await submitLeaderboardScore(
        safeName,
        ticket,
        scoreProofEventsRef.current,
        t("leaderboard.anonymous"),
      );
      const currentProfile = playerProfileRef.current;
      const nextProfile: LocalPlayerProfile = {
        ...currentProfile,
        name: safeName,
        bestScore: Math.max(currentProfile.bestScore, finalScore, entry.score),
        bestStage: Math.max(
          currentProfile.bestStage,
          reachedStage,
          entry.stage,
        ),
        syncedScore: Math.max(currentProfile.syncedScore, entry.score),
      };
      persistProfile(nextProfile);
      setPlayerName(nextProfile.name);
      await refreshLeaderboard();
      return entry;
    },
    [persistProfile, refreshLeaderboard, t],
  );

  const stopMicrophone = useCallback(() => {
    if (audioFrameRef.current !== null) {
      cancelAnimationFrame(audioFrameRef.current);
      audioFrameRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
  }, []);

  const startMicrophone = useCallback(async () => {
    if (micStatus === "active") return true;
    setMicStatus("requesting");
    const permissionTimer = window.setTimeout(() => {
      setMicStatus((current) =>
        current === "requesting" ? "denied" : current,
      );
    }, 5000);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          autoGainControl: false,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      const audioContext = new AudioContext();
      await audioContext.resume();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      streamRef.current = stream;
      audioContextRef.current = audioContext;
      noiseFloorRef.current = 0.015;

      const readVolume = (time: number) => {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) {
          const centered = (sample - 128) / 128;
          sum += centered * centered;
        }
        const rms = Math.sqrt(sum / samples.length);
        if (rms < noiseFloorRef.current * 1.65) {
          noiseFloorRef.current = noiseFloorRef.current * 0.985 + rms * 0.015;
        }
        const normalized = Math.min(
          1,
          Math.max(0, (rms - noiseFloorRef.current * 0.82) * 8.4),
        );
        const eased = volumeRef.current * 0.64 + normalized * 0.36;
        volumeRef.current = eased;
        if (time - lastMeterPaintRef.current > 32) {
          lastMeterPaintRef.current = time;
          setVolume(eased);
        }
        audioFrameRef.current = requestAnimationFrame(readVolume);
      };

      audioFrameRef.current = requestAnimationFrame(readVolume);
      window.clearTimeout(permissionTimer);
      setMicStatus("active");
      return true;
    } catch {
      window.clearTimeout(permissionTimer);
      setMicStatus("denied");
      return false;
    }
  }, [micStatus]);

  useEffect(() => stopMicrophone, [stopMicrophone]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      event.preventDefault();
      manualInputRef.current = 0.86;
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      event.preventDefault();
      manualInputRef.current = 0;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    const parent = gameHostRef.current;
    if (!parent) return;
    const runnerLevel = localizeLevel(
      gameMode === "endless" ? createEndlessLevel(0) : LEVELS[levelIndex],
      language,
    );
    const recordScoreProofEvent = (
      type: ScoreProofEvent["type"],
      stage: number,
      objectId: number,
    ) => {
      if (gameMode !== "endless" || !endlessRunTicketRef.current) return;
      scoreProofEventsRef.current.push({
        type,
        stage,
        objectId,
        elapsedMs: Math.max(
          0,
          Math.round(performance.now() - endlessRunStartedAtRef.current),
        ),
      });
    };
    parent.replaceChildren();
    setProgress(0);
    setRunes({ collected: 0, total: runnerLevel.runes.length });
    const game = createVoiceRunnerGame(
      parent,
      runnerLevel,
      {
        getInputLevel: () =>
          Math.max(volumeRef.current, manualInputRef.current),
        getPhase: () => phaseRef.current,
      },
      {
        onProgress: (nextProgress, collected, total) => {
          setProgress(nextProgress);
          setRunes({ collected, total });
        },
        onHealthChange: (nextHealth) => {
          const previousHealth = healthRef.current;
          healthRef.current = nextHealth;
          setHealth(nextHealth);
          if (nextHealth > 0 && nextHealth < previousHealth) {
            setDamagePulse((current) => current + 1);
          }
          if (nextHealth < previousHealth) {
            recordScoreProofEvent("damage", endlessStageRef.current, 0);
          }
        },
        onScore: (points, reason, meta) => {
          scoreRef.current += points;
          setScore(scoreRef.current);
          recordScoreProofEvent(reason, meta.stage, meta.objectId);
        },
        onDeath: () => {
          if (gameMode === "endless") {
            const finalScore = scoreRef.current;
            const reachedStage = endlessStageRef.current + 1;
            const currentProfile = playerProfileRef.current;
            const needsLeaderboardSync =
              finalScore > currentProfile.syncedScore;
            const nextProfile: LocalPlayerProfile = {
              ...currentProfile,
              bestScore: Math.max(currentProfile.bestScore, finalScore),
              bestStage: Math.max(currentProfile.bestStage, reachedStage),
            };
            persistProfile(nextProfile);
            setPhase("endless-result");
            setShowScoreForm(false);

            if (currentProfile.name && needsLeaderboardSync) {
              setSubmitState("auto");
              setSubmitMessage(t("error.autoSyncing"));
              void syncLeaderboardRecord(
                currentProfile.name,
                finalScore,
                reachedStage,
              )
                .then(() => {
                  setSubmitState("success");
                  setSubmitMessage(t("error.autoSuccess"));
                })
                .catch((error) => {
                  setSubmitState("error");
                  setSubmitMessage(
                    error instanceof Error
                      ? localizeErrorMessage(error.message, language)
                      : t("error.autoFailed"),
                  );
                });
            } else {
              setSubmitState("idle");
              setSubmitMessage("");
            }
            return;
          }

          setLives((current) => Math.max(0, current - 1));
          setPhase("dead");
        },
        onLevelComplete: (completedStage = 0) => {
          if (gameMode === "endless") {
            recordScoreProofEvent("stage_clear", completedStage, 0);
            const nextStage = completedStage + 1;
            const bonus = getStageClearBonus(completedStage);
            scoreRef.current += bonus;
            setScore(scoreRef.current);
            endlessStageRef.current = nextStage;
            setEndlessStage(nextStage);
            return;
          }

          setCampaignProgress((current) =>
            completeCampaignLevel(current, runnerLevel.id, LEVELS.length),
          );
          setPhase(
            levelIndex === LEVELS.length - 1
              ? "game-complete"
              : "level-complete",
          );
        },
      },
      { initialHealth: healthRef.current, language },
    );
    return () => {
      game.destroy(true);
      parent.replaceChildren();
    };
  }, [
    gameMode,
    language,
    levelIndex,
    persistProfile,
    runKey,
    syncLeaderboardRecord,
    t,
  ]);

  const resetRunVitals = (resetScore = true) => {
    healthRef.current = RUNNER_MAX_HEALTH;
    setHealth(RUNNER_MAX_HEALTH);
    setDamagePulse(0);
    setProgress(0);
    if (resetScore) {
      scoreRef.current = 0;
      setScore(0);
    }
  };

  const startLevel = (targetIndex: number) => {
    const safeIndex = Math.min(LEVELS.length - 1, Math.max(0, targetIndex));
    if (safeIndex + 1 > campaignProgress.unlockedLevel) return;

    endlessRunTicketRef.current = "";
    scoreProofEventsRef.current = [];
    setEndlessStartError("");
    void startMicrophone();
    setGameMode("campaign");
    setLevelIndex(safeIndex);
    setLives(3);
    resetRunVitals();
    setPhase("playing");
    setRunKey((current) => current + 1);
  };

  const beginJourney = () => {
    startLevel(campaignProgress.unlockedLevel - 1);
  };

  const beginEndless = async () => {
    if (endlessStartingRef.current) return;
    endlessStartingRef.current = true;
    setEndlessStarting(true);
    setEndlessStartError("");
    try {
      const run = await startEndlessRun(playerProfileRef.current);
      endlessRunTicketRef.current = run.ticket;
      endlessRunStartedAtRef.current = performance.now();
      scoreProofEventsRef.current = [];
      void startMicrophone();
      setGameMode("endless");
      endlessStageRef.current = 0;
      setEndlessStage(0);
      setLives(1);
      resetRunVitals();
      setShowScoreForm(false);
      setSubmitState("idle");
      setSubmitMessage("");
      setPhase("playing");
      setRunKey((current) => current + 1);
    } catch (error) {
      const message =
        error instanceof Error
          ? localizeErrorMessage(error.message, language)
          : t("error.runStartFailed");
      setEndlessStartError(message);
      setSubmitState("error");
      setSubmitMessage(message);
    } finally {
      endlessStartingRef.current = false;
      setEndlessStarting(false);
    }
  };

  const restartRun = () => {
    if (gameMode === "endless") {
      void beginEndless();
      return;
    }
    if (lives === 0) setLives(3);
    resetRunVitals();
    setPhase("playing");
    setRunKey((current) => current + 1);
  };

  const goToNextLevel = () => {
    setLevelIndex((current) => Math.min(LEVELS.length - 1, current + 1));
    setLives(3);
    resetRunVitals(false);
    setPhase("playing");
    setRunKey((current) => current + 1);
  };

  const startOver = () => {
    startLevel(0);
  };

  const exitToLevelSelect = () => {
    manualInputRef.current = 0;
    volumeRef.current = 0;
    stopMicrophone();
    setMicStatus("idle");
    setVolume(0);
    setGameMode("campaign");
    endlessRunTicketRef.current = "";
    scoreProofEventsRef.current = [];
    endlessStageRef.current = 0;
    setEndlessStage(0);
    resetRunVitals();
    setShowScoreForm(false);
    setSubmitState("idle");
    setSubmitMessage("");
    setEndlessStartError("");
    setPhase("intro");
    setRunKey((current) => current + 1);
  };

  const submitFinalScore = async () => {
    if (scoreRef.current <= 0) {
      setSubmitState("error");
      setSubmitMessage(t("error.scoreMinimum"));
      return;
    }

    const safeName = sanitizePlayerName(playerName);
    if (!safeName) {
      setSubmitState("error");
      setSubmitMessage(t("error.nameInvalid"));
      return;
    }

    setSubmitState("submitting");
    setSubmitMessage(t("error.submitting"));
    try {
      await syncLeaderboardRecord(
        safeName,
        scoreRef.current,
        endlessStageRef.current + 1,
      );
      exitToLevelSelect();
    } catch (error) {
      setSubmitState("error");
      setSubmitMessage(
        error instanceof Error
          ? localizeErrorMessage(error.message, language)
          : t("error.submitFailed"),
      );
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    manualInputRef.current = 0.82;
  };

  const releasePointer = () => {
    manualInputRef.current = 0;
  };

  const microphoneLabel =
    micStatus === "active"
      ? t("mic.connected")
      : micStatus === "requesting"
        ? t("mic.waking")
        : micStatus === "denied"
          ? t("mic.denied")
          : t("mic.waiting");

  return (
    <>
      <PageMeta
        title={t("meta.title")}
        description={t("meta.description")}
        language={language}
        path="/play/"
        pageType="game"
        indexable={false}
      />
      <div className={`voice-game-page level-tone-${themeId}`}>
        <div
          ref={gameHostRef}
          className="game-canvas-host"
          aria-hidden="true"
        />
        <div className="game-vignette" aria-hidden="true" />
        <div className="game-grain" aria-hidden="true" />
        {phase === "playing" && (
          <div
            className="game-input-surface"
            role="button"
            tabIndex={-1}
            aria-label={t("game.holdAssist")}
            onPointerDown={handlePointerDown}
            onPointerUp={releasePointer}
            onPointerCancel={releasePointer}
            onPointerLeave={releasePointer}
          />
        )}

        {phase !== "intro" && (
          <header
            className={`game-hud ${gameMode === "endless" ? "is-endless" : ""}`}
          >
            {gameMode !== "endless" && (
              <div className="hud-level">
                <span className="hud-kicker">
                  {t("hud.act", { act: level.id })}
                </span>
                <strong>{level.name}</strong>
              </div>
            )}
            {gameMode !== "endless" && (
              <div
                className="journey-progress"
                aria-label={t("hud.journeyProgress", {
                  progress: Math.round(progress * 100),
                })}
              >
                <div className="progress-caption">
                  <span>{t("hud.journey")}</span>
                  <span>{Math.round(progress * 100)}%</span>
                </div>
                <div className="progress-track">
                  <span style={{ width: `${Math.max(2, progress * 100)}%` }} />
                </div>
              </div>
            )}
            <div className="hud-actions">
              <span
                className="score-count"
                aria-label={t("hud.currentScore", {
                  score: formatNumber(score),
                })}
              >
                <CircleDollarSign size={14} />
                <b>{formatNumber(score)}</b>
              </span>
              <span
                key={damagePulse}
                className={`health-status ${health < RUNNER_MAX_HEALTH ? "is-hurt" : ""}`}
                aria-label={
                  gameMode === "endless"
                    ? t("hud.currentShield", {
                        health,
                        maxHealth: RUNNER_MAX_HEALTH,
                      })
                    : t("hud.currentShieldLives", {
                        health,
                        maxHealth: RUNNER_MAX_HEALTH,
                        lives,
                      })
                }
              >
                <small>{t("hud.shield")}</small>
                <span className="health-cells">
                  {Array.from({ length: RUNNER_MAX_HEALTH }, (_, index) => (
                    <i key={index} className={index < health ? "is-lit" : ""} />
                  ))}
                </span>
                <b>{gameMode === "endless" ? "∞" : `×${lives}`}</b>
              </span>
              <span
                className="rune-count"
                aria-label={t("hud.echoes", {
                  collected: runes.collected,
                  total: runes.total,
                })}
              >
                <i /> {runes.collected}/{runes.total}
              </span>
              <button
                type="button"
                className="icon-button"
                aria-label={
                  phase === "paused" ? t("hud.resume") : t("hud.pause")
                }
                onClick={() =>
                  setPhase((current) =>
                    current === "paused" ? "playing" : "paused",
                  )
                }
                disabled={phase !== "playing" && phase !== "paused"}
              >
                {phase === "paused" ? <Play size={17} /> : <Pause size={17} />}
              </button>
            </div>
          </header>
        )}

        {phase !== "intro" && (
          <div className="voice-console">
            <div
              className={`mic-orbit ${micStatus === "active" ? "is-active" : ""}`}
            >
              <Mic size={18} />
            </div>
            <div className="voice-readout">
              <span>{microphoneLabel}</span>
              <div
                className="voice-meter"
                aria-label={t("mic.volume", {
                  volume: Math.round(volume * 100),
                })}
              >
                {meterBars.map((bar) => {
                  const threshold = bar / meterBars.length;
                  const shape =
                    0.35 + Math.sin(bar * 0.72) * 0.2 + (bar % 3) * 0.1;
                  return (
                    <i
                      key={bar}
                      className={volume >= threshold ? "is-hot" : ""}
                      style={{ transform: `scaleY(${shape + volume * 0.65})` }}
                    />
                  );
                })}
              </div>
            </div>
            {gameMode !== "endless" && (
              <span className="input-hint">{t("mic.hint")}</span>
            )}
          </div>
        )}

        {phase === "playing" && damagePulse > 0 && (
          <div key={damagePulse} className="damage-toast" role="status">
            {t("game.damage")}
          </div>
        )}

        {phase === "intro" && (
          <section className="opening-scene" aria-labelledby="game-title">
            <div className="opening-utilities">
              <Link
                className="game-site-return"
                to={localizePath(language, "/")}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                {t("opening.backToSite")}
              </Link>
              <button
                type="button"
                className="language-switch"
                aria-label={
                  language === "zh-CN"
                    ? t("language.switchToEnglish")
                    : t("language.switchToChinese")
                }
                title={
                  language === "zh-CN"
                    ? t("language.switchToEnglish")
                    : t("language.switchToChinese")
                }
                onClick={toggleLanguage}
              >
                <Languages size={15} aria-hidden="true" />
                <span>
                  {language === "zh-CN"
                    ? t("language.englishShort")
                    : t("language.chineseShort")}
                </span>
              </button>
              <p className="opening-accessibility">
                {t("levels.progressNote")}
              </p>
            </div>
            <div className="title-lockup">
              <div className="sonic-sigil" aria-hidden="true">
                <span />
                <i />
              </div>
              <p className="opening-kicker">{t("opening.kicker")}</p>
              <h1 id="game-title">{t("opening.title")}</h1>
              <p className="opening-subtitle">{t("opening.subtitle")}</p>
              <p className="opening-summary">{t("opening.summary")}</p>
              <div className="opening-actions">
                <button
                  type="button"
                  className="primary-action"
                  onClick={beginJourney}
                >
                  <Volume2 size={19} />
                  {micStatus === "requesting"
                    ? t("opening.listening")
                    : campaignProgress.unlockedLevel === 1
                      ? t("opening.startFirst")
                      : t("opening.continue", {
                          act: campaignProgress.unlockedLevel,
                        })}
                </button>
                <button
                  type="button"
                  className="secondary-action endless-action"
                  disabled={endlessStarting}
                  onClick={() => void beginEndless()}
                >
                  {endlessStarting ? (
                    <LoaderCircle size={22} className="is-spinning" />
                  ) : (
                    <InfinityIcon size={22} />
                  )}
                  <span className="endless-action-copy">
                    <strong>
                      {endlessStarting
                        ? t("opening.preparing")
                        : t("opening.endless")}
                    </strong>
                    <small>
                      {endlessStarting
                        ? t("opening.issuing")
                        : t("opening.rank")}
                    </small>
                  </span>
                  <span className="endless-action-go" aria-hidden="true">
                    GO
                  </span>
                </button>
              </div>
              <p className="endless-intro-copy">{t("opening.endlessIntro")}</p>
              <p className="creation-note">{t("opening.creationNote")}</p>
              {endlessStartError && (
                <p className="permission-note" role="status">
                  {endlessStartError}
                </p>
              )}
              {micStatus === "denied" && (
                <p className="permission-note">
                  {t("opening.permissionDenied")}
                </p>
              )}
            </div>

            <aside
              className="leaderboard-panel"
              aria-label={t("leaderboard.aria")}
            >
              <div className="leaderboard-heading">
                <span className="leaderboard-mark">
                  <Trophy size={17} />
                </span>
                <span>
                  <small>TOP 50</small>
                  <strong>{t("leaderboard.title")}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void refreshLeaderboard()}
                  disabled={leaderboardLoading}
                  aria-label={t("leaderboard.refresh")}
                >
                  <RotateCcw size={14} />
                </button>
              </div>
              <div className="leaderboard-list">
                {leaderboardLoading && leaderboard.length === 0 && (
                  <div className="leaderboard-empty">
                    <LoaderCircle size={18} className="is-spinning" />
                    {t("leaderboard.loading")}
                  </div>
                )}
                {!leaderboardLoading && leaderboardError && (
                  <button
                    type="button"
                    className="leaderboard-empty is-error"
                    onClick={() => void refreshLeaderboard()}
                  >
                    {t("leaderboard.retry", { message: leaderboardError })}
                  </button>
                )}
                {!leaderboardLoading &&
                  !leaderboardError &&
                  leaderboard.length === 0 && (
                    <div className="leaderboard-empty">
                      {t("leaderboard.empty")}
                    </div>
                  )}
                {leaderboard.map((entry, index) => (
                  <div
                    key={`${entry.display_name}-${entry.score}-${index}`}
                    className={`leaderboard-row rank-${Math.min(index + 1, 4)} ${entry.is_me ? "is-me" : ""}`}
                  >
                    <span className="leaderboard-rank">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="leaderboard-name">
                      <strong>{entry.display_name}</strong>
                    </span>
                    <b>{formatNumber(entry.score)}</b>
                  </div>
                ))}
              </div>
              <p>{t("leaderboard.note")}</p>
            </aside>

            <div className="level-select" aria-label={t("levels.aria")}>
              <div className="level-select-heading">
                <strong>{t("levels.heading")}</strong>
                <span>{t("levels.help")}</span>
              </div>
              <div className="level-path">
                {localizedLevels.map((item, index) => {
                  const isUnlocked = item.id <= campaignProgress.unlockedLevel;
                  const isCompleted = campaignProgress.completedLevels.includes(
                    item.id,
                  );
                  const isCurrent =
                    isUnlocked &&
                    !isCompleted &&
                    item.id === campaignProgress.unlockedLevel;
                  const statusLabel = isCompleted
                    ? t("levels.completed")
                    : isUnlocked
                      ? t("levels.available")
                      : t("levels.locked");

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`level-card ${isCompleted ? "is-completed" : ""} ${isCurrent ? "is-current" : ""} ${!isUnlocked ? "is-locked" : ""}`}
                      disabled={!isUnlocked}
                      aria-label={t("levels.itemAria", {
                        act: item.id,
                        name: item.name,
                        status: statusLabel,
                      })}
                      onClick={() => startLevel(index)}
                    >
                      <span className="level-card-number">0{item.id}</span>
                      <span className="level-card-copy">
                        <strong>{item.name}</strong>
                        <small>{item.subtitle}</small>
                      </span>
                      <span className="level-card-status">
                        {isCompleted ? (
                          <Check size={14} />
                        ) : isUnlocked ? (
                          <Play size={13} />
                        ) : (
                          <LockKeyhole size={13} />
                        )}
                        {statusLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {phase === "paused" && (
          <section className="state-overlay" aria-labelledby="pause-title">
            <p className="state-kicker">{t("pause.kicker")}</p>
            <h2 id="pause-title">{t("pause.title")}</h2>
            <p>
              {gameMode === "endless"
                ? t("pause.endlessScore", { score: formatNumber(score) })
                : t("pause.body")}
            </p>
            <div className="state-actions">
              <button
                type="button"
                className="primary-action"
                onClick={() => setPhase("playing")}
              >
                <Play size={18} /> {t("pause.resume")}
              </button>
              <button
                type="button"
                className="secondary-action"
                disabled={endlessStarting}
                onClick={restartRun}
              >
                <RotateCcw size={17} />
                {gameMode === "endless"
                  ? t("pause.restartEndless")
                  : t("pause.restartLevel")}
              </button>
              <button
                type="button"
                className="secondary-action is-quiet"
                onClick={exitToLevelSelect}
              >
                <LogOut size={17} /> {t("pause.exit")}
              </button>
            </div>
          </section>
        )}

        {phase === "dead" && (
          <section
            className="state-overlay danger-state"
            aria-labelledby="fall-title"
          >
            <p className="state-kicker">{t("dead.kicker")}</p>
            <h2 id="fall-title">{t("dead.title")}</h2>
            <p>
              {lives > 0
                ? t("dead.withLives", {
                    lives,
                    score: formatNumber(score),
                  })
                : t("dead.noLives")}
            </p>
            <button
              type="button"
              className="primary-action"
              onClick={restartRun}
            >
              <RotateCcw size={18} />{" "}
              {lives > 0 ? t("dead.restartAct") : t("dead.rekindle")}
            </button>
          </section>
        )}

        {phase === "endless-result" && (
          <section
            className="state-overlay endless-result-state"
            aria-labelledby="endless-result-title"
          >
            <p className="state-kicker">{t("result.kicker")}</p>
            <h2 id="endless-result-title">{t("result.title")}</h2>
            <div
              className="final-score"
              aria-label={t("result.finalScore", {
                score: formatNumber(score),
              })}
            >
              <small>FINAL SCORE</small>
              <strong>{formatNumber(score)}</strong>
              <span>
                {t("result.best", {
                  score: formatNumber(playerProfile.bestScore),
                })}
              </span>
            </div>

            {showScoreForm && (
              <div className="score-submit-form">
                <label htmlFor="leaderboard-name">
                  {t("result.nameLabel")}
                </label>
                <div className="score-name-field">
                  <input
                    id="leaderboard-name"
                    value={playerName}
                    maxLength={16}
                    autoComplete="nickname"
                    placeholder={t("result.namePlaceholder")}
                    onChange={(event) =>
                      setPlayerName(sanitizePlayerName(event.target.value))
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter") void submitFinalScore();
                    }}
                  />
                  <span>{getPlayerNameLength(playerName)}/16</span>
                </div>
                <button
                  type="button"
                  className="primary-action"
                  disabled={submitState === "submitting" || score <= 0}
                  onClick={() => void submitFinalScore()}
                >
                  {submitState === "submitting" ? (
                    <LoaderCircle size={18} className="is-spinning" />
                  ) : (
                    <Trophy size={18} />
                  )}
                  {t("result.confirm")}
                </button>
              </div>
            )}

            {submitMessage && (
              <p className={`submit-message is-${submitState}`} role="status">
                {submitMessage}
              </p>
            )}

            <div className="state-actions">
              {!showScoreForm && (
                <button
                  type="button"
                  className={`primary-action ${score <= 0 ? "is-score-locked" : ""}`}
                  disabled={score <= 0}
                  title={score <= 0 ? t("result.needScore") : undefined}
                  onClick={() => {
                    setShowScoreForm(true);
                    setSubmitState("idle");
                    setSubmitMessage("");
                  }}
                >
                  <Trophy size={18} />
                  {score <= 0 ? t("result.needScore") : t("result.join")}
                </button>
              )}
              <button
                type="button"
                className="secondary-action"
                disabled={endlessStarting}
                onClick={() => void beginEndless()}
              >
                {endlessStarting ? (
                  <LoaderCircle size={17} className="is-spinning" />
                ) : (
                  <RotateCcw size={17} />
                )}
                {endlessStarting ? t("result.preparing") : t("result.retry")}
              </button>
              <button
                type="button"
                className="secondary-action is-quiet"
                onClick={exitToLevelSelect}
              >
                <LogOut size={17} /> {t("result.back")}
              </button>
            </div>
          </section>
        )}

        {phase === "level-complete" && (
          <section
            className="state-overlay completion-state"
            aria-labelledby="complete-title"
          >
            <p className="state-kicker">
              {t("complete.kicker", { act: level.id })}
            </p>
            <h2 id="complete-title">
              {t("complete.title", { name: level.name })}
            </h2>
            <p>
              {t("complete.body", {
                echoes: runes.collected,
                score: formatNumber(score),
              })}
            </p>
            <div className="state-actions">
              <button
                type="button"
                className="primary-action"
                onClick={goToNextLevel}
              >
                {t("complete.next")} <span aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                className="secondary-action is-quiet"
                onClick={exitToLevelSelect}
              >
                {t("complete.back")}
              </button>
            </div>
          </section>
        )}

        {phase === "game-complete" && (
          <section
            className="state-overlay finale-state"
            aria-labelledby="finale-title"
          >
            <p className="state-kicker">{t("finale.kicker")}</p>
            <h2 id="finale-title">{t("finale.title")}</h2>
            <p>{t("finale.body", { score: formatNumber(score) })}</p>
            <div className="state-actions">
              <button
                type="button"
                className="primary-action"
                onClick={startOver}
              >
                <RotateCcw size={18} /> {t("finale.replay")}
              </button>
              <button
                type="button"
                className="secondary-action is-quiet"
                onClick={exitToLevelSelect}
              >
                {t("finale.back")}
              </button>
            </div>
          </section>
        )}
      </div>
    </>
  );
};

export default VoiceGamePage;
