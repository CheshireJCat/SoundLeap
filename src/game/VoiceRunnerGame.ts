import Phaser from "phaser/dist/phaser-arcade-physics";
import { createEndlessLevel } from "./endless";
import type { Language } from "@/i18n/config";
import { localizeLevel } from "@/i18n/game";
import type {
  EnemyKind,
  LevelSpec,
  ObstacleKind,
  PlatformSpec,
} from "./levels";

export type RunnerPhase =
  | "intro"
  | "playing"
  | "paused"
  | "dead"
  | "endless-result"
  | "level-complete"
  | "game-complete";

export type ScoreReason = "coin" | "rune" | "moth" | "wisp" | "heart";

export interface ScoreEventMeta {
  stage: number;
  objectId: number;
}

export interface RunnerControls {
  getInputLevel: () => number;
  getPhase: () => RunnerPhase;
}

export interface RunnerCallbacks {
  onProgress: (progress: number, collected: number, total: number) => void;
  onHealthChange: (health: number, maxHealth: number) => void;
  onScore: (points: number, reason: ScoreReason, meta: ScoreEventMeta) => void;
  onDeath: () => void;
  onLevelComplete: (completedStage?: number) => void;
}

export interface RunnerOptions {
  initialHealth?: number;
  language?: Language;
}

interface PatrollingEnemy extends Phaser.Physics.Arcade.Sprite {
  enemyKind?: EnemyKind;
  patrolOrigin?: number;
  patrolRange?: number;
  patrolSpeed?: number;
  patrolDirection?: number;
  floatOrigin?: number;
  floatOffset?: number;
}

interface StreamSegment {
  stage: number;
  startX: number;
  endX: number;
  level: LevelSpec;
  objects: Phaser.GameObjects.GameObject[];
}

const VIEW_WIDTH = 1280;
const VIEW_HEIGHT = 720;
const GROUND_DEPTH = 40;
const JUMP_GRACE_MS = 120;
const DAMAGE_INVULNERABILITY_MS = 1400;

export const RUNNER_MAX_HEALTH = 2;

const mixColor = (from: number, to: number, amount: number) => {
  const a = Phaser.Display.Color.ValueToColor(from);
  const b = Phaser.Display.Color.ValueToColor(to);
  return Phaser.Display.Color.GetColor(
    Phaser.Math.Linear(a.red, b.red, amount),
    Phaser.Math.Linear(a.green, b.green, amount),
    Phaser.Math.Linear(a.blue, b.blue, amount),
  );
};

class VoiceRunnerScene extends Phaser.Scene {
  private readonly level: LevelSpec;
  private readonly controls: RunnerControls;
  private readonly callbacks: RunnerCallbacks;
  private readonly isEndless: boolean;
  private readonly language: Language;
  private activeLevel: LevelSpec;
  private sky!: Phaser.GameObjects.Graphics;
  private player!: Phaser.Physics.Arcade.Sprite;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private stumpTops!: Phaser.Physics.Arcade.StaticGroup;
  private hazards!: Phaser.Physics.Arcade.StaticGroup;
  private runeGroup!: Phaser.Physics.Arcade.Group;
  private coinGroup!: Phaser.Physics.Arcade.Group;
  private heartGroup!: Phaser.Physics.Arcade.Group;
  private goalZone?: Phaser.GameObjects.Rectangle;
  private readonly enemies: PatrollingEnemy[] = [];
  private readonly soundRings: Phaser.GameObjects.Arc[] = [];
  private readonly streamSegments: StreamSegment[] = [];
  private currentStage: number;
  private currentSegmentStart = 0;
  private currentSegmentEnd: number;
  private generatedEnd: number;
  private nextStageToGenerate: number;
  private collected = 0;
  private voiceLatched = false;
  private jumpHoldMs = 0;
  private lastProgressAt = 0;
  private lastGrounded = false;
  private lastGroundedAt = 0;
  private health: number;
  private invulnerableUntil = 0;
  private stunUntil = 0;
  private physicsSuspended = false;
  private finished = false;

  constructor(
    level: LevelSpec,
    controls: RunnerControls,
    callbacks: RunnerCallbacks,
    options: RunnerOptions,
  ) {
    super(`voice-runner-${level.id}`);
    this.level = level;
    this.activeLevel = level;
    this.controls = controls;
    this.callbacks = callbacks;
    this.isEndless = level.endlessStage !== undefined;
    this.language = options.language ?? "zh-CN";
    this.currentStage = level.endlessStage ?? 0;
    this.currentSegmentEnd = level.worldWidth;
    this.generatedEnd = level.worldWidth;
    this.nextStageToGenerate = this.currentStage + 1;
    this.health = Phaser.Math.Clamp(
      options.initialHealth ?? RUNNER_MAX_HEALTH,
      1,
      RUNNER_MAX_HEALTH,
    );
  }

  create() {
    this.cameras.main.setBackgroundColor(this.activeLevel.skyTop);
    this.physics.world.setBounds(
      0,
      0,
      this.level.worldWidth + (this.isEndless ? VIEW_WIDTH * 2 : 0),
      VIEW_HEIGHT + 120,
    );
    this.createBackdrop();
    this.createTextures();
    this.initializeWorldGroups();
    this.createPlayer();
    const firstSegment = this.createSegmentContent(
      this.level,
      0,
      !this.isEndless,
    );
    this.streamSegments.push(firstSegment);

    if (this.isEndless) {
      this.appendEndlessSegment();
    } else {
      this.createGoal();
    }

    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.collider(
      this.player,
      this.stumpTops,
      undefined,
      this.canLandOnStump as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      this,
    );
    this.physics.add.overlap(
      this.player,
      this.hazards,
      () => this.takeDamage(),
      undefined,
      this,
    );
    this.physics.add.overlap(
      this.player,
      this.runeGroup,
      this.collectRune as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this,
    );
    this.physics.add.overlap(
      this.player,
      this.coinGroup,
      this.collectCoin as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this,
    );
    this.physics.add.overlap(
      this.player,
      this.heartGroup,
      this.collectHeart as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this,
    );
    if (this.goalZone) {
      this.physics.add.overlap(
        this.player,
        this.goalZone,
        () => this.completeLevel(),
        undefined,
        this,
      );
    }

    this.updateWorldBounds();
    this.cameras.main.startFollow(this.player, true, 0.085, 0.085, -300, 70);
    this.cameras.main.setDeadzone(330, 190);
    this.cameras.main.fadeIn(700, 12, 17, 36);
    this.callbacks.onHealthChange(this.health, RUNNER_MAX_HEALTH);
  }

  update(time: number, delta: number) {
    const phase = this.controls.getPhase();
    if (phase !== "playing" || this.finished) {
      if (!this.physicsSuspended) {
        this.physics.world.pause();
        this.physicsSuspended = true;
      }
      this.player.anims.stop();
      this.player.setTexture("runner-idle");
      this.updateSoundRings(time, 0);
      return;
    }

    if (this.physicsSuspended) {
      this.physics.world.resume();
      this.physicsSuspended = false;
    }

    if (this.isEndless) this.updateEndlessStream();

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const grounded = body.blocked.down || body.touching.down;
    const inputLevel = Phaser.Math.Clamp(this.controls.getInputLevel(), 0, 1);
    const isStunned = time < this.stunUntil;

    if (grounded) this.lastGroundedAt = time;
    const canStartJump =
      grounded || time - this.lastGroundedAt <= JUMP_GRACE_MS;

    this.player.setVelocityX(
      isStunned ? this.activeLevel.speed * 0.68 : this.activeLevel.speed,
    );

    if (grounded) {
      this.jumpHoldMs = 0;
      if (!this.lastGrounded) this.emitLandingDust();
    }

    if (canStartJump && !isStunned && inputLevel > 0.14 && !this.voiceLatched) {
      const jumpVelocity = 410 + inputLevel * 265;
      this.player.setVelocityY(-jumpVelocity);
      this.jumpHoldMs = 0;
      this.voiceLatched = true;
      this.player.anims.stop();
      this.player.setTexture("runner-leap");
      this.emitVoiceBurst(inputLevel);
    } else if (grounded) {
      this.player.anims.play("runner-run", true);
    } else {
      this.jumpHoldMs += delta;
      if (
        !isStunned &&
        inputLevel > 0.16 &&
        body.velocity.y < 90 &&
        this.jumpHoldMs < 310
      ) {
        body.velocity.y -= (260 + inputLevel * 640) * (delta / 1000);
      }
      this.player.anims.stop();
      this.player.setTexture(
        body.velocity.y < 40 ? "runner-leap" : "runner-fall",
      );
      this.player.setRotation(
        Phaser.Math.Clamp(body.velocity.y / 2600, -0.12, 0.16),
      );
    }

    if (grounded) this.player.setRotation(0);
    if (inputLevel < 0.07) this.voiceLatched = false;

    this.lastGrounded = grounded;
    this.updatePlayerAccents(time, inputLevel, grounded);
    this.updateEnemies(time);
    this.updateProgress(time);

    if (this.player.y > VIEW_HEIGHT + 70) this.failRun();
  }

  private createBackdrop() {
    const themeId = this.level.themeId ?? this.level.id;
    const visualVariant = this.level.visualVariant ?? 0;
    this.sky = this.add.graphics().setScrollFactor(0).setDepth(-100);
    this.drawSky(this.level.skyTop, this.level.skyBottom);

    const stars = this.add
      .graphics()
      .setScrollFactor(this.isEndless ? 0 : 0.03)
      .setDepth(-90);
    const starSeed = new Phaser.Math.RandomDataGenerator([
      `voice-runner-${this.level.id}`,
    ]);
    for (let i = 0; i < 86; i += 1) {
      const x = starSeed.between(0, VIEW_WIDTH + 800);
      const y = starSeed.between(24, 390);
      const radius = starSeed.realInRange(0.6, 2.2);
      stars.fillStyle(
        i % 7 === 0 ? this.level.accent : 0xf8f1df,
        starSeed.realInRange(0.28, 0.8),
      );
      stars.fillCircle(x, y, radius);
    }

    const moonX = themeId === 3 ? 970 : 1040 - visualVariant * 38;
    const moonY = 112 + (visualVariant % 3) * 22;
    const moonRadius = 62 + (visualVariant % 2) * 14;
    const moonColor = mixColor(
      0xfff0cf,
      this.level.accent,
      visualVariant * 0.1,
    );
    const moon = this.add.circle(moonX, moonY, moonRadius, moonColor, 0.92);
    moon.setScrollFactor(0).setDepth(-92);
    this.add
      .circle(
        moonX - 18,
        moonY - 16,
        moonRadius * 0.78,
        mixColor(this.level.skyTop, 0x6f6682, 0.35),
        0.25,
      )
      .setScrollFactor(0)
      .setDepth(-91);

    if (this.level.endlessStage !== undefined) {
      const aurora = this.add.graphics().setScrollFactor(0).setDepth(-86);
      for (let band = 0; band < 3; band += 1) {
        aurora.fillStyle(
          band % 2 === 0 ? this.level.haze : this.level.accent,
          0.035 + band * 0.014,
        );
        aurora.fillEllipse(
          260 + band * 390 - visualVariant * 28,
          245 + band * 64,
          720 + visualVariant * 70,
          84 + band * 18,
        );
      }
      this.tweens.add({
        targets: aurora,
        x: 90 + visualVariant * 18,
        alpha: 0.68,
        duration: 7600 - visualVariant * 420,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    }

    const farRidges = this.add
      .graphics()
      .setScrollFactor(this.isEndless ? 0 : 0.12)
      .setDepth(-80);
    farRidges.fillStyle(mixColor(this.level.skyBottom, 0x1b2434, 0.36), 0.82);
    farRidges.beginPath();
    farRidges.moveTo(0, 510);
    for (let x = 0; x <= this.level.worldWidth + VIEW_WIDTH; x += 240) {
      const crest = 390 + Math.sin(x * 0.009 + this.level.id) * 58;
      farRidges.lineTo(x + 120, crest);
      farRidges.lineTo(x + 240, 510);
    }
    farRidges.lineTo(this.level.worldWidth + VIEW_WIDTH, VIEW_HEIGHT);
    farRidges.lineTo(0, VIEW_HEIGHT);
    farRidges.closePath();
    farRidges.fillPath();

    const forest = this.add
      .graphics()
      .setScrollFactor(this.isEndless ? 0 : 0.34)
      .setDepth(-70);
    const forestColor = mixColor(this.level.skyBottom, 0x121a25, 0.68);
    forest.fillStyle(forestColor, 0.96);
    for (let x = -100; x < this.level.worldWidth + VIEW_WIDTH; x += 145) {
      const h = 118 + ((x / 145) % 4) * 22;
      forest.fillTriangle(x, 575, x + 58, 575 - h, x + 116, 575);
      forest.fillTriangle(x + 12, 535, x + 58, 468 - h * 0.24, x + 104, 535);
      forest.fillRect(x + 52, 540, 13, 92);
    }

    const mist = this.add
      .graphics()
      .setScrollFactor(this.isEndless ? 0 : 0.55)
      .setDepth(-60);
    mist.fillStyle(this.level.haze, 0.07);
    for (let x = -120; x < this.level.worldWidth + 900; x += 380) {
      mist.fillEllipse(x, 510 + Math.sin(x) * 25, 520, 92);
    }

    this.tweens.add({
      targets: mist,
      x: this.isEndless ? 24 : 70,
      duration: 9200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
  }

  private drawSky(skyTop: number, skyBottom: number) {
    this.sky.clear();
    const bands = 18;
    for (let i = 0; i < bands; i += 1) {
      const amount = i / (bands - 1);
      this.sky.fillStyle(mixColor(skyTop, skyBottom, amount), 1);
      this.sky.fillRect(
        0,
        (VIEW_HEIGHT / bands) * i,
        VIEW_WIDTH,
        VIEW_HEIGHT / bands + 2,
      );
    }
  }

  private createTextures() {
    this.createRunnerTexture("runner-idle", 0, false);
    this.createRunnerTexture("runner-run-a", -3, false);
    this.createRunnerTexture("runner-run-b", 4, false);
    this.createRunnerTexture("runner-leap", -1, true);
    this.createRunnerTexture("runner-fall", 4, true);
    this.createMothTexture("enemy-moth-a", false);
    this.createMothTexture("enemy-moth-b", true);
    this.createWispTexture("enemy-wisp-a", false);
    this.createWispTexture("enemy-wisp-b", true);
    this.createRuneTexture();
    this.createCoinTexture();
    this.createHeartTexture();

    this.anims.create({
      key: "runner-run",
      frames: [
        { key: "runner-run-a" },
        { key: "runner-idle" },
        { key: "runner-run-b" },
        { key: "runner-idle" },
      ],
      frameRate: 12,
      repeat: -1,
    });
    this.anims.create({
      key: "moth-fly",
      frames: [{ key: "enemy-moth-a" }, { key: "enemy-moth-b" }],
      frameRate: 7,
      repeat: -1,
    });
    this.anims.create({
      key: "wisp-pulse",
      frames: [{ key: "enemy-wisp-a" }, { key: "enemy-wisp-b" }],
      frameRate: 5,
      repeat: -1,
    });
  }

  private createRunnerTexture(
    key: string,
    legShift: number,
    airborne: boolean,
  ) {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x16233a, 0.32);
    g.fillEllipse(37, 68, 46, 10);
    g.fillStyle(0xc94f3e, 1);
    g.fillTriangle(18, 33, 2, 44, 20, 51);
    g.fillStyle(0xe87855, 1);
    g.fillTriangle(28, 18, 34, 0, 43, 20);
    g.fillTriangle(49, 20, 61, 3, 61, 28);
    g.fillStyle(0xffb56f, 1);
    g.fillEllipse(45, 26, 36, 30);
    g.fillRoundedRect(25, 34, 38, 30, 14);
    g.fillStyle(0xffe2b2, 1);
    g.fillEllipse(51, 29, 17, 12);
    g.fillEllipse(45, 47, 20, 16);
    g.fillStyle(0x1a2435, 1);
    g.fillCircle(52, 22, 2.4);
    g.fillCircle(60, 29, 2.1);
    g.fillStyle(0xd45242, 1);
    g.fillTriangle(27, 36, 8, 42, 29, 46);
    g.fillStyle(0x29354b, 1);
    if (airborne) {
      g.fillRoundedRect(25, 56 + legShift, 11, 7, 4);
      g.fillRoundedRect(52, 52 - legShift, 12, 7, 4);
    } else {
      g.fillRoundedRect(24, 56 + legShift, 10, 13, 5);
      g.fillRoundedRect(51, 56 - legShift, 10, 13, 5);
    }
    g.generateTexture(key, 74, 74);
    g.destroy();
  }

  private createMothTexture(key: string, wingsUp: boolean) {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x0d1525, 0.34);
    g.fillEllipse(32, 35, 50, 16);
    g.fillStyle(0x9ec9bd, 0.92);
    const wingY = wingsUp ? 7 : 18;
    g.fillTriangle(31, 28, 2, wingY, 12, 40);
    g.fillTriangle(33, 28, 62, wingY, 52, 40);
    g.fillStyle(0xe8bf77, 0.9);
    g.fillCircle(32, 28, 8);
    g.fillRoundedRect(28, 29, 8, 24, 4);
    g.lineStyle(2, 0xe8bf77, 0.65);
    g.lineBetween(29, 23, 21, 13);
    g.lineBetween(35, 23, 43, 13);
    g.generateTexture(key, 64, 56);
    g.destroy();
  }

  private createWispTexture(key: string, open: boolean) {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(this.level.haze, 0.13);
    g.fillCircle(32, 31, open ? 30 : 26);
    g.fillStyle(0x9ad9c8, 0.86);
    g.fillCircle(32, 29, open ? 19 : 17);
    g.fillTriangle(18, 39, 24, 58, 31, 43);
    g.fillTriangle(31, 43, 39, 59, 46, 38);
    g.fillStyle(0x152238, 1);
    g.fillCircle(27, 28, 2);
    g.fillCircle(38, 28, 2);
    g.lineStyle(2, 0xf6d59b, 0.82);
    g.strokeCircle(32, 30, open ? 23 : 21);
    g.generateTexture(key, 64, 64);
    g.destroy();
  }

  private createRuneTexture() {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(this.level.accent, 0.13);
    g.fillCircle(24, 24, 22);
    g.lineStyle(3, 0xffe1a8, 0.94);
    g.strokeCircle(24, 24, 12);
    g.lineBetween(18, 25, 24, 14);
    g.lineBetween(24, 14, 31, 25);
    g.lineBetween(18, 25, 30, 25);
    g.lineBetween(24, 25, 24, 35);
    g.generateTexture("voice-rune", 48, 48);
    g.destroy();
  }

  private createCoinTexture() {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(this.level.accent, 0.14);
    g.fillCircle(22, 22, 21);
    g.fillStyle(0xf7c76f, 1);
    g.fillCircle(22, 22, 13);
    g.fillStyle(0x9a5f3b, 0.72);
    g.fillCircle(22, 22, 7);
    g.lineStyle(2, 0xffedb4, 0.92);
    g.strokeCircle(22, 22, 12);
    g.lineBetween(17, 18, 27, 25);
    g.fillStyle(0xfff1c7, 0.9);
    g.fillCircle(17, 16, 2.4);
    g.generateTexture("echo-coin", 44, 44);
    g.destroy();
  }

  private createHeartTexture() {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x8fe0bd, 0.14);
    g.fillCircle(26, 26, 25);
    g.fillStyle(0xa8e6c7, 0.96);
    g.fillCircle(19, 21, 10);
    g.fillCircle(33, 21, 10);
    g.fillTriangle(10, 24, 42, 24, 26, 45);
    g.fillStyle(0xf8efd0, 0.9);
    g.fillCircle(20, 18, 3);
    g.lineStyle(2, 0x4d9f81, 0.72);
    g.beginPath();
    g.moveTo(26, 14);
    g.lineTo(26, 35);
    g.strokePath();
    g.generateTexture("echo-heart", 52, 52);
    g.destroy();
  }

  private initializeWorldGroups() {
    this.platforms = this.physics.add.staticGroup();
    this.stumpTops = this.physics.add.staticGroup();
    this.hazards = this.physics.add.staticGroup();
    this.runeGroup = this.physics.add.group({
      allowGravity: false,
      immovable: true,
    });
    this.coinGroup = this.physics.add.group({
      allowGravity: false,
      immovable: true,
    });
    this.heartGroup = this.physics.add.group({
      allowGravity: false,
      immovable: true,
    });
  }

  private createSegmentContent(
    level: LevelSpec,
    startX: number,
    includeTutorials: boolean,
  ): StreamSegment {
    const objects: Phaser.GameObjects.GameObject[] = [];
    this.createTerrainSegment(level, startX, objects);
    this.createEnemies(level, startX, objects);
    this.createRunes(level, startX, objects);
    this.createCoins(level, startX, objects);
    this.createHearts(level, startX, objects);
    if (includeTutorials) this.createTutorialNotes(level, startX, objects);
    if (startX > 0) this.createSegmentMarker(level, startX, objects);

    return {
      stage: level.endlessStage ?? 0,
      startX,
      endX: startX + level.worldWidth,
      level,
      objects,
    };
  }

  private createTerrainSegment(
    level: LevelSpec,
    startX: number,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    const terrain = this.add.graphics().setDepth(4);
    const obstacleGlow = this.add
      .graphics()
      .setDepth(3)
      .setBlendMode(Phaser.BlendModes.ADD);
    objects.push(terrain, obstacleGlow);

    for (const platform of level.platforms) {
      const placedPlatform = { ...platform, x: startX + platform.x };
      this.drawPlatform(terrain, placedPlatform, level);
      const body = this.add
        .rectangle(
          placedPlatform.x + placedPlatform.width / 2,
          placedPlatform.y + GROUND_DEPTH,
          platform.width + 16,
          GROUND_DEPTH * 2,
          0xffffff,
          0,
        )
        .setVisible(false);
      this.physics.add.existing(body, true);
      this.platforms.add(body);
      objects.push(body);
    }

    for (const obstacle of level.obstacles) {
      this.drawObstacle(
        terrain,
        obstacleGlow,
        startX + obstacle.x,
        obstacle.y,
        obstacle.kind,
        level,
        objects,
      );
    }
  }

  private drawPlatform(
    graphics: Phaser.GameObjects.Graphics,
    platform: PlatformSpec,
    level: LevelSpec,
  ) {
    const themeId = level.themeId ?? level.id;
    const soil = themeId === 3 ? 0x292437 : 0x25343a;
    const underSoil = themeId === 1 ? 0x19272d : 0x171f2a;
    graphics.fillStyle(underSoil, 1);
    graphics.fillRoundedRect(
      platform.x,
      platform.y + 8,
      platform.width,
      126,
      18,
    );
    graphics.fillStyle(soil, 1);
    graphics.fillRoundedRect(platform.x, platform.y, platform.width, 44, 16);
    graphics.fillStyle(level.haze, 0.42);
    graphics.fillEllipse(
      platform.x + platform.width / 2,
      platform.y + 3,
      platform.width,
      14,
    );
    graphics.fillStyle(0xd7d09b, 0.38);
    for (
      let x = platform.x + 10;
      x < platform.x + platform.width - 10;
      x += 31
    ) {
      const height = 7 + ((x / 31) % 3) * 3;
      graphics.fillTriangle(
        x,
        platform.y + 2,
        x + 5,
        platform.y - height,
        x + 10,
        platform.y + 2,
      );
    }
    graphics.lineStyle(2, level.haze, 0.12);
    for (let x = platform.x + 30; x < platform.x + platform.width; x += 115) {
      graphics.beginPath();
      graphics.moveTo(x, platform.y + 32);
      graphics.lineTo(x + 18, platform.y + 52);
      graphics.lineTo(x + 8, platform.y + 78);
      graphics.strokePath();
    }
  }

  private drawObstacle(
    graphics: Phaser.GameObjects.Graphics,
    glow: Phaser.GameObjects.Graphics,
    x: number,
    groundY: number,
    kind: ObstacleKind,
    level: LevelSpec,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    let width = 58;
    let height = 56;
    let hitboxX = x;
    if (kind === "stone") {
      glow.fillStyle(level.haze, 0.11);
      glow.fillEllipse(x, groundY - 27, 90, 88);
      glow.lineStyle(8, level.accent, 0.16);
      glow.beginPath();
      glow.moveTo(x - 34, groundY + 2);
      glow.lineTo(x - 18, groundY - 50);
      glow.lineTo(x + 6, groundY - 66);
      glow.lineTo(x + 37, groundY + 2);
      glow.closePath();
      glow.strokePath();
      graphics.fillStyle(0x111c2a, 0.28);
      graphics.fillEllipse(x, groundY + 2, 76, 18);
      graphics.fillStyle(0x53636a, 1);
      graphics.fillTriangle(
        x - 31,
        groundY,
        x - 18,
        groundY - 48,
        x + 6,
        groundY - 62,
      );
      graphics.fillTriangle(
        x - 31,
        groundY,
        x + 6,
        groundY - 62,
        x + 34,
        groundY,
      );
      graphics.fillStyle(level.haze, 0.22);
      graphics.fillTriangle(
        x - 18,
        groundY - 47,
        x + 6,
        groundY - 62,
        x + 3,
        groundY - 34,
      );
      graphics.lineStyle(3, level.accent, 0.82);
      graphics.beginPath();
      graphics.moveTo(x - 31, groundY);
      graphics.lineTo(x - 18, groundY - 48);
      graphics.lineTo(x + 6, groundY - 62);
      graphics.lineTo(x + 34, groundY);
      graphics.closePath();
      graphics.strokePath();
      height = 58;
      width = 60;
    } else if (kind === "stump") {
      glow.fillStyle(0xffb66d, 0.13);
      glow.fillRoundedRect(x - 35, groundY - 74, 70, 82, 20);
      glow.fillStyle(level.haze, 0.09);
      glow.fillEllipse(x, groundY - 58, 78, 35);
      graphics.fillStyle(0x17212c, 0.3);
      graphics.fillEllipse(x, groundY + 2, 70, 16);
      graphics.fillStyle(0x704839, 1);
      graphics.fillRoundedRect(x - 25, groundY - 61, 50, 63, 13);
      graphics.fillStyle(0xb5845d, 1);
      graphics.fillEllipse(x, groundY - 58, 49, 15);
      graphics.lineStyle(3, 0xf3bd78, 0.78);
      graphics.strokeRoundedRect(x - 25, groundY - 61, 50, 63, 13);
      graphics.lineStyle(2, 0x4d302a, 0.75);
      graphics.strokeEllipse(x, groundY - 58, 28, 8);
      graphics.fillStyle(0x91c9a0, 0.65);
      graphics.fillCircle(x + 19, groundY - 25, 7);
      graphics.fillStyle(0xf0785f, 0.9);
      graphics.fillTriangle(
        x - 26,
        groundY - 45,
        x - 36,
        groundY - 37,
        x - 26,
        groundY - 29,
      );
      graphics.fillCircle(x - 28, groundY - 37, 3);

      const safeTop = this.add
        .rectangle(x, groundY - 61, 44, 8, 0xffffff, 0)
        .setVisible(false);
      this.physics.add.existing(safeTop, true);
      this.stumpTops.add(safeTop);
      objects.push(safeTop);

      height = 48;
      width = 14;
      hitboxX = x - 29;
    } else {
      glow.lineStyle(16, 0xff6f5d, 0.16);
      glow.beginPath();
      glow.moveTo(x - 38, groundY + 1);
      glow.lineTo(x - 18, groundY - 44);
      glow.lineTo(x + 2, groundY - 8);
      glow.lineTo(x + 25, groundY - 52);
      glow.lineTo(x + 40, groundY + 1);
      glow.strokePath();
      graphics.lineStyle(6, 0x28362f, 1);
      graphics.beginPath();
      graphics.moveTo(x - 36, groundY);
      graphics.lineTo(x - 18, groundY - 44);
      graphics.lineTo(x + 2, groundY - 8);
      graphics.lineTo(x + 25, groundY - 52);
      graphics.lineTo(x + 38, groundY);
      graphics.strokePath();
      graphics.lineStyle(2, 0xffb07b, 0.88);
      graphics.beginPath();
      graphics.moveTo(x - 36, groundY);
      graphics.lineTo(x - 18, groundY - 44);
      graphics.lineTo(x + 2, groundY - 8);
      graphics.lineTo(x + 25, groundY - 52);
      graphics.lineTo(x + 38, groundY);
      graphics.strokePath();
      graphics.fillStyle(0xe7785f, 0.92);
      graphics.fillTriangle(
        x - 21,
        groundY - 34,
        x - 7,
        groundY - 29,
        x - 16,
        groundY - 20,
      );
      graphics.fillTriangle(
        x + 18,
        groundY - 39,
        x + 34,
        groundY - 35,
        x + 24,
        groundY - 24,
      );
      height = 48;
      width = 70;
    }

    const hitbox = this.add
      .rectangle(hitboxX, groundY - height / 2 + 2, width, height, 0xffffff, 0)
      .setVisible(false);
    this.physics.add.existing(hitbox, true);
    this.hazards.add(hitbox);
    objects.push(hitbox);
  }

  private createPlayer() {
    this.playerShadow = this.add
      .ellipse(160, 596, 62, 14, 0x07101c, 0.3)
      .setDepth(8);
    this.player = this.physics.add.sprite(160, 548, "runner-idle");
    this.player.setDepth(12).setOrigin(0.5, 0.68).setCollideWorldBounds(false);
    this.player.setSize(34, 54).setOffset(20, 13);
    this.player.setMaxVelocity(this.activeLevel.speed + 40, 820);
    this.player.setDragX(0);

    for (let index = 0; index < 3; index += 1) {
      const ring = this.add
        .circle(this.player.x, this.player.y, 18, 0x000000, 0)
        .setStrokeStyle(2, this.activeLevel.accent, 0)
        .setDepth(10);
      this.soundRings.push(ring);
    }
  }

  private createEnemies(
    level: LevelSpec,
    startX: number,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    const enemySpeedScale =
      level.endlessStage === undefined
        ? 1
        : 1 + Math.log2(level.endlessStage + 1) * 0.08;

    for (const [objectId, spec] of level.enemies.entries()) {
      const texture = spec.kind === "moth" ? "enemy-moth-a" : "enemy-wisp-a";
      const enemy = this.physics.add.sprite(
        startX + spec.x,
        spec.y,
        texture,
      ) as PatrollingEnemy;
      enemy.setDepth(11).setImmovable(true);
      (enemy.body as Phaser.Physics.Arcade.Body).allowGravity = false;
      enemy.setSize(
        spec.kind === "moth" ? 44 : 38,
        spec.kind === "moth" ? 30 : 40,
      );
      enemy.patrolOrigin = startX + spec.x;
      enemy.patrolRange = spec.patrol;
      enemy.patrolSpeed = spec.speed * enemySpeedScale;
      enemy.patrolDirection = -1;
      enemy.enemyKind = spec.kind;
      enemy.setData("scoreStage", level.endlessStage ?? 0);
      enemy.setData("scoreObjectId", objectId);
      enemy.floatOrigin = spec.y;
      enemy.floatOffset = Math.random() * Math.PI * 2;
      enemy.anims.play(spec.kind === "moth" ? "moth-fly" : "wisp-pulse");
      this.enemies.push(enemy);
      objects.push(enemy);
      this.physics.add.overlap(
        this.player,
        enemy,
        (_player, target) => this.hitEnemy(target as PatrollingEnemy),
        undefined,
        this,
      );
    }
  }

  private createRunes(
    level: LevelSpec,
    startX: number,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    for (const [objectId, spec] of level.runes.entries()) {
      const rune = this.runeGroup.create(
        startX + spec.x,
        spec.y,
        "voice-rune",
      ) as Phaser.Physics.Arcade.Sprite;
      objects.push(rune);
      rune.setData("scoreStage", level.endlessStage ?? 0);
      rune.setData("scoreObjectId", objectId);
      rune.setDepth(9).setScale(0.9).setCircle(18, 6, 6);
      this.tweens.add({
        targets: rune,
        y: spec.y - 12,
        angle: 12,
        duration: 1200 + (spec.x % 600),
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    }
  }

  private createCoins(
    level: LevelSpec,
    startX: number,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    let objectId = 0;
    for (const trail of level.coinTrails) {
      for (let index = 0; index < trail.count; index += 1) {
        const progress = trail.count <= 1 ? 0 : index / (trail.count - 1);
        const arcOffset = Math.sin(progress * Math.PI) * (trail.arc ?? 0);
        const coin = this.coinGroup.create(
          startX + trail.x + index * trail.spacing,
          trail.y - arcOffset,
          "echo-coin",
        ) as Phaser.Physics.Arcade.Sprite;
        objects.push(coin);
        coin.setData("scoreStage", level.endlessStage ?? 0);
        coin.setData("scoreObjectId", objectId);
        objectId += 1;
        coin.setDepth(10).setScale(0.78).setCircle(15, 7, 7);
        this.tweens.add({
          targets: coin,
          scaleX: 0.18,
          duration: 520 + ((index * 73) % 260),
          yoyo: true,
          repeat: -1,
          ease: "Sine.inOut",
        });
      }
    }
  }

  private createHearts(
    level: LevelSpec,
    startX: number,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    for (const [objectId, spec] of level.hearts.entries()) {
      const heart = this.heartGroup.create(
        startX + spec.x,
        spec.y,
        "echo-heart",
      ) as Phaser.Physics.Arcade.Sprite;
      objects.push(heart);
      heart.setData("scoreStage", level.endlessStage ?? 0);
      heart.setData("scoreObjectId", objectId);
      heart.setDepth(10).setScale(0.86).setCircle(18, 8, 8);
      this.tweens.add({
        targets: heart,
        y: spec.y - 14,
        scale: 0.98,
        duration: 980 + (spec.x % 420),
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    }
  }

  private appendEndlessSegment() {
    const level = localizeLevel(
      createEndlessLevel(this.nextStageToGenerate),
      this.language,
    );
    const segment = this.createSegmentContent(level, this.generatedEnd, false);
    this.streamSegments.push(segment);
    this.generatedEnd = segment.endX;
    this.nextStageToGenerate += 1;
    this.updateWorldBounds();
  }

  private updateWorldBounds() {
    const width = this.isEndless
      ? this.generatedEnd + VIEW_WIDTH * 2
      : this.level.worldWidth;
    this.physics.world.setBounds(0, 0, width, VIEW_HEIGHT + 120);
    this.cameras.main.setBounds(0, 0, width, VIEW_HEIGHT);
  }

  private updateEndlessStream() {
    while (this.player.x > this.generatedEnd - 2600) {
      this.appendEndlessSegment();
    }

    if (this.player.x >= this.currentSegmentEnd) {
      const completedStage = this.currentStage;
      const nextStage = completedStage + 1;
      let nextSegment = this.streamSegments.find(
        (segment) => segment.stage === nextStage,
      );
      if (!nextSegment) {
        this.appendEndlessSegment();
        nextSegment = this.streamSegments.find(
          (segment) => segment.stage === nextStage,
        );
      }

      if (nextSegment) {
        const previousLevel = this.activeLevel;
        this.currentStage = nextStage;
        this.currentSegmentStart = nextSegment.startX;
        this.currentSegmentEnd = nextSegment.endX;
        this.activeLevel = nextSegment.level;
        this.collected = 0;
        this.player.setMaxVelocity(this.activeLevel.speed + 40, 820);
        this.transitionAtmosphere(previousLevel, this.activeLevel);
        this.callbacks.onLevelComplete(completedStage);
        this.callbacks.onProgress(
          0,
          this.collected,
          this.activeLevel.runes.length,
        );
      }
    }

    while (
      this.streamSegments.length > 3 &&
      this.streamSegments[0].endX < this.player.x - VIEW_WIDTH * 1.5
    ) {
      const staleSegment = this.streamSegments.shift();
      if (!staleSegment) break;
      for (const object of staleSegment.objects) {
        if (object.scene) object.destroy();
      }
    }

    for (let index = this.enemies.length - 1; index >= 0; index -= 1) {
      if (!this.enemies[index].active) this.enemies.splice(index, 1);
    }
  }

  private transitionAtmosphere(previous: LevelSpec, next: LevelSpec) {
    const blend = { amount: 0 };
    const veil = this.add
      .rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, next.haze, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-55);

    this.tweens.add({
      targets: blend,
      amount: 1,
      duration: 1350,
      ease: "Sine.inOut",
      onUpdate: () => {
        this.drawSky(
          mixColor(previous.skyTop, next.skyTop, blend.amount),
          mixColor(previous.skyBottom, next.skyBottom, blend.amount),
        );
      },
      onComplete: () => {
        this.cameras.main.setBackgroundColor(next.skyTop);
      },
    });
    this.tweens.add({
      targets: veil,
      alpha: 0.16,
      duration: 620,
      yoyo: true,
      ease: "Sine.inOut",
      onComplete: () => veil.destroy(),
    });
  }

  private createSegmentMarker(
    level: LevelSpec,
    startX: number,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    const marker = this.add.graphics().setDepth(3);
    marker.lineStyle(2, level.haze, 0.3);
    marker.lineBetween(startX + 46, 340, startX + 46, 602);
    marker.fillStyle(level.haze, 0.1);
    marker.fillEllipse(startX + 46, 452, 94, 260);
    for (let index = 0; index < 5; index += 1) {
      marker.fillStyle(index % 2 === 0 ? level.haze : level.accent, 0.38);
      marker.fillCircle(
        startX + 46 + Math.sin(index * 1.8) * 24,
        374 + index * 48,
        3 + (index % 2),
      );
    }

    objects.push(marker);
  }

  private createGoal() {
    const x = this.level.worldWidth - 150;
    const g = this.add.graphics().setDepth(6);
    g.fillStyle(0x0a1321, 0.3);
    g.fillEllipse(x, 603, 188, 28);
    g.lineStyle(17, 0x653d39, 1);
    g.beginPath();
    g.moveTo(x - 52, 602);
    g.lineTo(x - 52, 458);
    g.lineTo(x + 52, 458);
    g.lineTo(x + 52, 602);
    g.strokePath();
    g.lineStyle(12, 0xb06c50, 1);
    g.lineBetween(x - 78, 466, x + 78, 466);
    g.lineBetween(x - 64, 442, x + 64, 442);
    g.fillStyle(this.level.accent, 0.2);
    g.fillCircle(x, 505, 42);
    g.fillStyle(0xffdf9b, 0.95);
    g.fillRoundedRect(x - 17, 485, 34, 42, 8);
    g.fillStyle(0xe66d52, 0.9);
    g.fillRoundedRect(x - 21, 478, 42, 9, 4);

    this.goalZone = this.add.rectangle(x, 525, 90, 150, 0xffffff, 0);
    this.physics.add.existing(this.goalZone, true);
  }

  private createTutorialNotes(
    level: LevelSpec,
    startX: number,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    for (const note of level.tutorials) {
      const eyebrow = this.add
        .text(startX + note.x, 392, note.eyebrow.toUpperCase(), {
          color: "#a8d6c9",
          fontFamily: '"Inter Variable", "PingFang SC", sans-serif',
          fontSize: "13px",
          fontStyle: "bold",
          letterSpacing: 4,
        })
        .setDepth(2)
        .setAlpha(0.8);
      const title = this.add
        .text(startX + note.x, 417, note.title, {
          color: "#fff0cf",
          fontFamily: '"Inter Variable", "Kaiti SC", "STKaiti", serif',
          fontSize: "27px",
          fontStyle: "bold",
        })
        .setDepth(2);
      const line = this.add.graphics().setDepth(2);
      line.lineStyle(2, level.accent, 0.42);
      line.lineBetween(startX + note.x, 458, startX + note.x + 92, 458);
      objects.push(eyebrow, title, line);
    }
  }

  private updatePlayerAccents(time: number, input: number, grounded: boolean) {
    this.playerShadow.setPosition(this.player.x, 596);
    const height = Phaser.Math.Clamp((596 - this.player.y) / 220, 0, 1);
    this.playerShadow.setScale(1 - height * 0.45, 1 - height * 0.35);
    this.playerShadow.setAlpha(0.34 - height * 0.18);
    this.updateSoundRings(time, input);

    if (grounded && Math.floor(time / 90) % 4 === 0) {
      const mote = this.add.circle(
        this.player.x - 20,
        this.player.y + 30,
        Phaser.Math.Between(2, 4),
        this.activeLevel.haze,
        0.35,
      );
      mote.setDepth(9);
      this.tweens.add({
        targets: mote,
        x: mote.x - Phaser.Math.Between(18, 36),
        y: mote.y - Phaser.Math.Between(5, 16),
        alpha: 0,
        scale: 0.2,
        duration: 420,
        onComplete: () => mote.destroy(),
      });
    }
  }

  private updateSoundRings(time: number, input: number) {
    this.soundRings.forEach((ring, index) => {
      const cycle = (time * 0.0022 + index / this.soundRings.length) % 1;
      const visible = input > 0.08 ? input * (1 - cycle) * 0.75 : 0;
      ring.setPosition(this.player.x - 4, this.player.y - 4);
      ring.setScale(0.7 + cycle * (2.1 + input * 1.3));
      ring.setStrokeStyle(2.3 - cycle, this.activeLevel.accent, visible);
    });
  }

  private updateEnemies(time: number) {
    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      const origin = enemy.patrolOrigin ?? enemy.x;
      const range = enemy.patrolRange ?? 0;
      let direction = enemy.patrolDirection ?? -1;
      if (enemy.x < origin - range / 2) direction = 1;
      if (enemy.x > origin + range / 2) direction = -1;
      enemy.patrolDirection = direction;
      enemy.setVelocityX((enemy.patrolSpeed ?? 60) * direction);
      enemy.setFlipX(direction > 0);
      enemy.setVelocityY(
        Math.sin(time * 0.004 + (enemy.floatOffset ?? 0)) * 12,
      );
    }
  }

  private updateProgress(time: number) {
    if (time - this.lastProgressAt < 90) return;
    this.lastProgressAt = time;
    const progress = this.getCurrentProgress();
    this.callbacks.onProgress(
      progress,
      this.collected,
      this.activeLevel.runes.length,
    );
  }

  private getCurrentProgress() {
    const startPadding = this.currentSegmentStart === 0 ? 160 : 0;
    return Phaser.Math.Clamp(
      (this.player.x - this.currentSegmentStart - startPadding) /
        (this.currentSegmentEnd - this.currentSegmentStart - 300),
      0,
      1,
    );
  }

  private getScoreEventMeta(
    target: Phaser.GameObjects.GameObject,
  ): ScoreEventMeta {
    return {
      stage: Number(target.getData("scoreStage") ?? this.currentStage),
      objectId: Number(target.getData("scoreObjectId") ?? 0),
    };
  }

  private collectRune(
    _player: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    target: Phaser.Types.Physics.Arcade.GameObjectWithBody,
  ) {
    const rune = target as Phaser.Physics.Arcade.Sprite;
    if (!rune.active) return;
    rune.disableBody(true, false);
    this.collected += 1;
    this.tweens.add({
      targets: rune,
      y: rune.y - 54,
      scale: 1.8,
      alpha: 0,
      angle: 90,
      duration: 340,
      ease: "Cubic.out",
      onComplete: () => rune.destroy(),
    });
    this.emitVoiceBurst(0.72, rune.x, rune.y);
    this.awardScore(250, "rune", rune.x, rune.y, this.getScoreEventMeta(rune));
    this.callbacks.onProgress(
      this.getCurrentProgress(),
      this.collected,
      this.activeLevel.runes.length,
    );
  }

  private collectCoin(
    _player: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    target: Phaser.Types.Physics.Arcade.GameObjectWithBody,
  ) {
    const coin = target as Phaser.Physics.Arcade.Sprite;
    if (!coin.active) return;
    coin.disableBody(true, false);
    this.awardScore(100, "coin", coin.x, coin.y, this.getScoreEventMeta(coin));
    this.tweens.add({
      targets: coin,
      y: coin.y - 38,
      scale: 1.45,
      alpha: 0,
      duration: 260,
      ease: "Cubic.out",
      onComplete: () => coin.destroy(),
    });
  }

  private collectHeart(
    _player: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    target: Phaser.Types.Physics.Arcade.GameObjectWithBody,
  ) {
    const heart = target as Phaser.Physics.Arcade.Sprite;
    if (!heart.active) return;
    heart.disableBody(true, false);
    const recovered = this.health < RUNNER_MAX_HEALTH;
    if (recovered) {
      this.health += 1;
      this.callbacks.onHealthChange(this.health, RUNNER_MAX_HEALTH);
    }
    this.awardScore(
      recovered ? 200 : 120,
      "heart",
      heart.x,
      heart.y,
      this.getScoreEventMeta(heart),
    );
    this.emitRecoveryBurst(heart.x, heart.y);
    this.player.setTint(0xb8f0d4);
    this.time.delayedCall(260, () => {
      if (!this.finished && this.time.now >= this.invulnerableUntil) {
        this.player.clearTint();
      }
    });
    this.tweens.add({
      targets: heart,
      y: heart.y - 50,
      scale: 1.7,
      alpha: 0,
      duration: 360,
      ease: "Back.easeIn",
      onComplete: () => heart.destroy(),
    });
  }

  private hitEnemy(enemy: PatrollingEnemy) {
    if (!enemy.active || this.finished) return;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (body.velocity.y > 120 && this.player.y < enemy.y - 15) {
      const enemyKind = enemy.enemyKind ?? "moth";
      enemy.disableBody(true, true);
      this.player.setVelocityY(-330);
      this.emitVoiceBurst(0.88, enemy.x, enemy.y);
      this.awardScore(
        enemyKind === "wisp" ? 500 : 350,
        enemyKind,
        enemy.x,
        enemy.y,
        this.getScoreEventMeta(enemy),
      );
      return;
    }
    this.takeDamage();
  }

  private canLandOnStump(
    playerObject: Phaser.Types.Physics.Arcade.GameObjectWithBody,
    topObject: Phaser.Types.Physics.Arcade.GameObjectWithBody,
  ) {
    const playerBody = playerObject.body as Phaser.Physics.Arcade.Body;
    const topBody = topObject.body as Phaser.Physics.Arcade.StaticBody;
    const previousBottom = playerBody.prev.y + playerBody.height;
    return playerBody.velocity.y >= 0 && previousBottom <= topBody.top + 14;
  }

  private takeDamage() {
    const now = this.time.now;
    if (this.finished || now < this.invulnerableUntil) return;

    this.health = Math.max(0, this.health - 1);
    this.callbacks.onHealthChange(this.health, RUNNER_MAX_HEALTH);

    if (this.health === 0) {
      this.failRun();
      return;
    }

    this.invulnerableUntil = now + DAMAGE_INVULNERABILITY_MS;
    this.stunUntil = now + 320;
    this.player.setVelocityY(-250);
    this.player.setTint(0xffdfb5);
    this.cameras.main.shake(150, 0.0045);
    this.cameras.main.flash(120, 240, 120, 95, false);
    this.emitDamageBurst();
    this.tweens.add({
      targets: this.player,
      alpha: 0.35,
      duration: 105,
      yoyo: true,
      repeat: 5,
      onComplete: () => {
        if (!this.finished) this.player.clearTint().setAlpha(1);
      },
    });
  }

  private emitLandingDust() {
    if (!this.player || this.player.y > 620) return;
    for (let index = 0; index < 6; index += 1) {
      const mote = this.add.circle(
        this.player.x + Phaser.Math.Between(-18, 18),
        590,
        Phaser.Math.Between(2, 5),
        this.activeLevel.haze,
        0.38,
      );
      mote.setDepth(9);
      this.tweens.add({
        targets: mote,
        x: mote.x + Phaser.Math.Between(-40, 40),
        y: mote.y - Phaser.Math.Between(18, 44),
        alpha: 0,
        scale: 0.2,
        duration: Phaser.Math.Between(320, 560),
        ease: "Quad.out",
        onComplete: () => mote.destroy(),
      });
    }
  }

  private emitVoiceBurst(level: number, x = this.player.x, y = this.player.y) {
    for (let index = 0; index < 2; index += 1) {
      const ring = this.add
        .circle(x, y, 18 + index * 8, 0x000000, 0)
        .setStrokeStyle(3, this.activeLevel.accent, 0.72)
        .setDepth(13);
      this.tweens.add({
        targets: ring,
        scale: 2.2 + level * 1.5,
        alpha: 0,
        duration: 420 + index * 130,
        ease: "Cubic.out",
        onComplete: () => ring.destroy(),
      });
    }
  }

  private emitRecoveryBurst(x: number, y: number) {
    for (let index = 0; index < 8; index += 1) {
      const leaf = this.add.ellipse(
        x + Phaser.Math.Between(-12, 12),
        y + Phaser.Math.Between(-8, 8),
        7,
        13,
        index % 2 === 0 ? 0xa8e6c7 : 0xffefba,
        0.86,
      );
      leaf.setDepth(15).setAngle(Phaser.Math.Between(-60, 60));
      this.tweens.add({
        targets: leaf,
        x: leaf.x + Phaser.Math.Between(-54, 54),
        y: leaf.y - Phaser.Math.Between(32, 78),
        alpha: 0,
        angle: leaf.angle + Phaser.Math.Between(80, 180),
        duration: Phaser.Math.Between(460, 760),
        ease: "Quad.out",
        onComplete: () => leaf.destroy(),
      });
    }
  }

  private awardScore(
    points: number,
    reason: ScoreReason,
    x: number,
    y: number,
    meta: ScoreEventMeta,
  ) {
    this.callbacks.onScore(points, reason, meta);
    const label = this.add
      .text(x, y - 28, `+${points}`, {
        color: reason === "heart" ? "#b8f0d4" : "#fff0cf",
        fontFamily: '"PingFang SC", sans-serif',
        fontSize: "17px",
        fontStyle: "bold",
        stroke: "#101729",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(18);
    this.tweens.add({
      targets: label,
      y: label.y - 46,
      alpha: 0,
      scale: 1.15,
      duration: 680,
      ease: "Cubic.out",
      onComplete: () => label.destroy(),
    });
  }

  private emitDamageBurst() {
    for (let index = 0; index < 9; index += 1) {
      const shard = this.add.circle(
        this.player.x + Phaser.Math.Between(-14, 14),
        this.player.y + Phaser.Math.Between(-20, 18),
        Phaser.Math.Between(2, 5),
        index % 2 === 0 ? 0xffe0ad : 0xf0785f,
        0.9,
      );
      shard.setDepth(15);
      this.tweens.add({
        targets: shard,
        x: shard.x + Phaser.Math.Between(-58, 58),
        y: shard.y + Phaser.Math.Between(-64, 34),
        alpha: 0,
        scale: 0.15,
        duration: Phaser.Math.Between(360, 620),
        ease: "Quad.out",
        onComplete: () => shard.destroy(),
      });
    }
  }

  private failRun() {
    if (this.finished) return;
    this.finished = true;
    if (this.health > 0) {
      this.health = 0;
      this.callbacks.onHealthChange(this.health, RUNNER_MAX_HEALTH);
    }
    this.player.setTint(0xf0785f);
    this.cameras.main.shake(240, 0.008);
    this.time.delayedCall(280, () => this.callbacks.onDeath());
  }

  private completeLevel() {
    if (this.finished) return;
    this.finished = true;
    this.player.setVelocityX(0);
    this.player.anims.stop();
    this.player.setTexture("runner-idle");
    this.cameras.main.flash(500, 255, 225, 168, false);
    this.time.delayedCall(420, () => this.callbacks.onLevelComplete());
  }
}

export const createVoiceRunnerGame = (
  parent: HTMLElement,
  level: LevelSpec,
  controls: RunnerControls,
  callbacks: RunnerCallbacks,
  options: RunnerOptions = {},
) => {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    width: VIEW_WIDTH,
    height: VIEW_HEIGHT,
    parent,
    backgroundColor: level.skyTop,
    transparent: false,
    render: {
      antialias: true,
      pixelArt: false,
      roundPixels: false,
      powerPreference: "high-performance",
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: VIEW_WIDTH,
      height: VIEW_HEIGHT,
    },
    physics: {
      default: "arcade",
      arcade: {
        gravity: { x: 0, y: 1120 },
        debug: false,
      },
    },
    fps: {
      target: 60,
      forceSetTimeOut: false,
      smoothStep: true,
    },
    scene: [new VoiceRunnerScene(level, controls, callbacks, options)],
  });

  return game;
};
