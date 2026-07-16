import type { PointerEvent as ReactPointerEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CircleDollarSign,
  Infinity as InfinityIcon,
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
import "./VoiceGamePage.css";

type MicStatus = "idle" | "requesting" | "active" | "denied";
type GameMode = "campaign" | "endless";
type SubmitState = "idle" | "auto" | "submitting" | "success" | "error";

const meterBars = Array.from({ length: 18 }, (_, index) => index);
const scoreFormatter = new Intl.NumberFormat("zh-CN");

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
      gameMode === "endless"
        ? createEndlessLevel(endlessStage)
        : LEVELS[levelIndex],
    [endlessStage, gameMode, levelIndex],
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
        await fetchLeaderboard(playerProfileRef.current.playerKey),
      );
    } catch (error) {
      setLeaderboardError(
        error instanceof Error ? error.message : "排行榜暂时无法连接",
      );
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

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
      if (!ticket) throw new Error("本次挑战缺少计分凭证，请重新开始");
      const entry = await submitLeaderboardScore(
        safeName,
        ticket,
        scoreProofEventsRef.current,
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
    [persistProfile, refreshLeaderboard],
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
    const runnerLevel =
      gameMode === "endless" ? createEndlessLevel(0) : LEVELS[levelIndex];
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
              setSubmitMessage("新的最高分正在自动更新到榜单…");
              void syncLeaderboardRecord(
                currentProfile.name,
                finalScore,
                reachedStage,
              )
                .then(() => {
                  setSubmitState("success");
                  setSubmitMessage("新的最高分已经自动更新到榜单");
                })
                .catch((error) => {
                  setSubmitState("error");
                  setSubmitMessage(
                    error instanceof Error
                      ? error.message
                      : "自动更新失败，可以点击我要上榜重试",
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
      { initialHealth: healthRef.current },
    );
    return () => {
      game.destroy(true);
      parent.replaceChildren();
    };
  }, [gameMode, levelIndex, persistProfile, runKey, syncLeaderboardRecord]);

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
        error instanceof Error ? error.message : "挑战凭证获取失败，请稍后重试";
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
      setSubmitMessage("至少获得 1 分才能上榜");
      return;
    }

    const safeName = sanitizePlayerName(playerName);
    if (!safeName) {
      setSubmitState("error");
      setSubmitMessage("请输入 1 至 16 个字的名字");
      return;
    }

    setSubmitState("submitting");
    setSubmitMessage("正在把回声写入榜单…");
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
        error instanceof Error ? error.message : "提交失败，请稍后重试",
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
      ? "声音已连接"
      : micStatus === "requesting"
        ? "正在唤醒麦克风"
        : micStatus === "denied"
          ? "麦克风未授权 · 可按空格或触摸"
          : "等待声音";

  return (
    <>
      <PageMeta
        title="声跃奇境 · 声音操控横版冒险"
        description="用声音控制跳跃高度，穿过三段会呼吸的奇境，并挑战无尽回声。"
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
            aria-label="按住辅助跳跃"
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
                <span className="hud-kicker">第 {level.id} 幕</span>
                <strong>{level.name}</strong>
              </div>
            )}
            {gameMode !== "endless" && (
              <div
                className="journey-progress"
                aria-label={`旅程进度 ${Math.round(progress * 100)}%`}
              >
                <div className="progress-caption">
                  <span>旅程</span>
                  <span>{Math.round(progress * 100)}%</span>
                </div>
                <div className="progress-track">
                  <span style={{ width: `${Math.max(2, progress * 100)}%` }} />
                </div>
              </div>
            )}
            <div className="hud-actions">
              <span className="score-count" aria-label={`当前积分 ${score}`}>
                <CircleDollarSign size={14} />
                <b>{scoreFormatter.format(score)}</b>
              </span>
              <span
                key={damagePulse}
                className={`health-status ${health < RUNNER_MAX_HEALTH ? "is-hurt" : ""}`}
                aria-label={
                  gameMode === "endless"
                    ? `当前护盾 ${health}/${RUNNER_MAX_HEALTH}`
                    : `当前护盾 ${health}/${RUNNER_MAX_HEALTH}，剩余 ${lives} 条命`
                }
              >
                <small>护盾</small>
                <span className="health-cells">
                  {Array.from({ length: RUNNER_MAX_HEALTH }, (_, index) => (
                    <i key={index} className={index < health ? "is-lit" : ""} />
                  ))}
                </span>
                <b>{gameMode === "endless" ? "∞" : `×${lives}`}</b>
              </span>
              <span
                className="rune-count"
                aria-label={`收集回声 ${runes.collected}/${runes.total}`}
              >
                <i /> {runes.collected}/{runes.total}
              </span>
              <button
                type="button"
                className="icon-button"
                aria-label={phase === "paused" ? "继续游戏" : "暂停游戏"}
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
                aria-label={`当前音量 ${Math.round(volume * 100)}%`}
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
              <span className="input-hint">声音越响，跳得越高</span>
            )}
          </div>
        )}

        {phase === "playing" && damagePulse > 0 && (
          <div key={damagePulse} className="damage-toast" role="status">
            护盾受损 · 短暂无敌
          </div>
        )}

        {phase === "intro" && (
          <section className="opening-scene" aria-labelledby="game-title">
            <div className="title-lockup">
              <div className="sonic-sigil" aria-hidden="true">
                <span />
                <i />
              </div>
              <p className="opening-kicker">一场用声音行走的横版冒险</p>
              <h1 id="game-title">声跃奇境</h1>
              <p className="opening-subtitle">把声音变成跃过世界的风</p>
              <div className="opening-actions">
                <button
                  type="button"
                  className="primary-action"
                  onClick={beginJourney}
                >
                  <Volume2 size={19} />
                  {micStatus === "requesting"
                    ? "正在聆听…"
                    : campaignProgress.unlockedLevel === 1
                      ? "开始第一幕"
                      : `继续第 ${campaignProgress.unlockedLevel} 幕`}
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
                      {endlessStarting ? "正在准备挑战" : "无尽挑战"}
                    </strong>
                    <small>
                      {endlessStarting ? "签发本局计分凭证" : "冲击排行榜"}
                    </small>
                  </span>
                  <span className="endless-action-go" aria-hidden="true">
                    GO
                  </span>
                </button>
              </div>
              <p className="endless-intro-copy">
                三幕无缝相接，速度逐段攀升。金币、回声与踩怪都会化为积分。
              </p>
              {endlessStartError && (
                <p className="permission-note" role="status">
                  {endlessStartError}
                </p>
              )}
              {micStatus === "denied" && (
                <p className="permission-note">
                  未获得麦克风权限。仍可按住空格键或触摸画面完成冒险。
                </p>
              )}
            </div>

            <aside className="leaderboard-panel" aria-label="无尽挑战排行榜">
              <div className="leaderboard-heading">
                <span className="leaderboard-mark">
                  <Trophy size={17} />
                </span>
                <span>
                  <small>TOP 50</small>
                  <strong>无尽回声榜</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void refreshLeaderboard()}
                  disabled={leaderboardLoading}
                  aria-label="刷新排行榜"
                >
                  <RotateCcw size={14} />
                </button>
              </div>
              <div className="leaderboard-list">
                {leaderboardLoading && leaderboard.length === 0 && (
                  <div className="leaderboard-empty">
                    <LoaderCircle size={18} className="is-spinning" />
                    正在聆听远方的回声
                  </div>
                )}
                {!leaderboardLoading && leaderboardError && (
                  <button
                    type="button"
                    className="leaderboard-empty is-error"
                    onClick={() => void refreshLeaderboard()}
                  >
                    {leaderboardError} · 点击重试
                  </button>
                )}
                {!leaderboardLoading &&
                  !leaderboardError &&
                  leaderboard.length === 0 && (
                    <div className="leaderboard-empty">
                      还没有回声留下名字，第一名正在等你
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
                    <b>{scoreFormatter.format(entry.score)}</b>
                  </div>
                ))}
              </div>
              <p>每台设备保留一个名字 · 只记录最高分</p>
            </aside>

            <div className="level-select" aria-label="关卡选择">
              <div className="level-select-heading">
                <strong>三幕旅程</strong>
                <span>完成前一幕，即可唤醒下一段风景</span>
              </div>
              <div className="level-path">
                {LEVELS.map((item, index) => {
                  const isUnlocked = item.id <= campaignProgress.unlockedLevel;
                  const isCompleted = campaignProgress.completedLevels.includes(
                    item.id,
                  );
                  const isCurrent =
                    isUnlocked &&
                    !isCompleted &&
                    item.id === campaignProgress.unlockedLevel;
                  const statusLabel = isCompleted
                    ? "已通过"
                    : isUnlocked
                      ? "可挑战"
                      : "未解锁";

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`level-card ${isCompleted ? "is-completed" : ""} ${isCurrent ? "is-current" : ""} ${!isUnlocked ? "is-locked" : ""}`}
                      disabled={!isUnlocked}
                      aria-label={`第 ${item.id} 幕 ${item.name}，${statusLabel}`}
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
            <p className="opening-accessibility">
              进度保存在此设备 · 每条命有两格护盾
            </p>
          </section>
        )}

        {phase === "paused" && (
          <section className="state-overlay" aria-labelledby="pause-title">
            <p className="state-kicker">风停在这里</p>
            <h2 id="pause-title">旅程已暂停</h2>
            <p>
              {gameMode === "endless"
                ? `当前已获得 ${scoreFormatter.format(score)} 分。`
                : "准备好时，让声音再次流动。"}
            </p>
            <div className="state-actions">
              <button
                type="button"
                className="primary-action"
                onClick={() => setPhase("playing")}
              >
                <Play size={18} /> 继续前行
              </button>
              <button
                type="button"
                className="secondary-action"
                disabled={endlessStarting}
                onClick={restartRun}
              >
                <RotateCcw size={17} />
                {gameMode === "endless" ? "重新开始挑战" : "重新开始本关"}
              </button>
              <button
                type="button"
                className="secondary-action is-quiet"
                onClick={exitToLevelSelect}
              >
                <LogOut size={17} /> 退出到关卡选择
              </button>
            </div>
          </section>
        )}

        {phase === "dead" && (
          <section
            className="state-overlay danger-state"
            aria-labelledby="fall-title"
          >
            <p className="state-kicker">回声散开了</p>
            <h2 id="fall-title">再听一次风</h2>
            <p>
              {lives > 0
                ? `本条命的两格护盾已耗尽，还剩 ${lives} 次回响。本关获得 ${scoreFormatter.format(score)} 分。`
                : "回声已耗尽，但旅程可以重新开始。"}
            </p>
            <button
              type="button"
              className="primary-action"
              onClick={restartRun}
            >
              <RotateCcw size={18} /> {lives > 0 ? "从此幕重来" : "重燃回声"}
            </button>
          </section>
        )}

        {phase === "endless-result" && (
          <section
            className="state-overlay endless-result-state"
            aria-labelledby="endless-result-title"
          >
            <p className="state-kicker">无尽回声暂歇</p>
            <h2 id="endless-result-title">风记住了这次奔跑</h2>
            <div className="final-score" aria-label={`最终积分 ${score}`}>
              <small>FINAL SCORE</small>
              <strong>{scoreFormatter.format(score)}</strong>
              <span>
                本机最高分 {scoreFormatter.format(playerProfile.bestScore)}
              </span>
            </div>

            {showScoreForm && (
              <div className="score-submit-form">
                <label htmlFor="leaderboard-name">留下你的名字</label>
                <div className="score-name-field">
                  <input
                    id="leaderboard-name"
                    value={playerName}
                    maxLength={16}
                    autoComplete="nickname"
                    placeholder="1 至 16 个字"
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
                  确认上榜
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
                  title={score <= 0 ? "至少获得 1 分才能上榜" : undefined}
                  onClick={() => {
                    setShowScoreForm(true);
                    setSubmitState("idle");
                    setSubmitMessage("");
                  }}
                >
                  <Trophy size={18} />
                  {score <= 0 ? "至少获得 1 分才能上榜" : "我要上榜"}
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
                {endlessStarting ? "正在准备新挑战" : "再来一次"}
              </button>
              <button
                type="button"
                className="secondary-action is-quiet"
                onClick={exitToLevelSelect}
              >
                <LogOut size={17} /> 返回关卡选择
              </button>
            </div>
          </section>
        )}

        {phase === "level-complete" && (
          <section
            className="state-overlay completion-state"
            aria-labelledby="complete-title"
          >
            <p className="state-kicker">第 {level.id} 幕完成</p>
            <h2 id="complete-title">{level.name} 已在身后</h2>
            <p>
              收集 {runes.collected} 枚回声，本幕获得{" "}
              {scoreFormatter.format(score)} 分。前方的风更急了。
            </p>
            <div className="state-actions">
              <button
                type="button"
                className="primary-action"
                onClick={goToNextLevel}
              >
                进入下一幕 <span aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                className="secondary-action is-quiet"
                onClick={exitToLevelSelect}
              >
                返回关卡选择
              </button>
            </div>
          </section>
        )}

        {phase === "game-complete" && (
          <section
            className="state-overlay finale-state"
            aria-labelledby="finale-title"
          >
            <p className="state-kicker">三幕终章</p>
            <h2 id="finale-title">你让黎明听见了声音</h2>
            <p>
              从听风原野到星坠峡谷，每一次呼吸都铺成了路。本次旅程获得{" "}
              {scoreFormatter.format(score)} 分。
            </p>
            <div className="state-actions">
              <button
                type="button"
                className="primary-action"
                onClick={startOver}
              >
                <RotateCcw size={18} /> 从第一幕重游
              </button>
              <button
                type="button"
                className="secondary-action is-quiet"
                onClick={exitToLevelSelect}
              >
                返回关卡选择
              </button>
            </div>
          </section>
        )}
      </div>
    </>
  );
};

export default VoiceGamePage;
