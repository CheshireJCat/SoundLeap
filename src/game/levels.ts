export type ObstacleKind = "stone" | "stump" | "bramble";
export type EnemyKind = "moth" | "wisp";

export interface PlatformSpec {
  x: number;
  y: number;
  width: number;
}

export interface ObstacleSpec {
  x: number;
  y: number;
  kind: ObstacleKind;
}

export interface EnemySpec {
  x: number;
  y: number;
  patrol: number;
  speed: number;
  kind: EnemyKind;
}

export interface RuneSpec {
  x: number;
  y: number;
}

export interface CoinTrailSpec {
  x: number;
  y: number;
  count: number;
  spacing: number;
  arc?: number;
}

export interface HeartSpec {
  x: number;
  y: number;
}

export interface TutorialSpec {
  x: number;
  eyebrow: string;
  title: string;
}

export interface LevelSpec {
  id: number;
  themeId?: number;
  visualVariant?: number;
  endlessStage?: number;
  name: string;
  subtitle: string;
  worldWidth: number;
  speed: number;
  skyTop: number;
  skyBottom: number;
  haze: number;
  accent: number;
  platforms: PlatformSpec[];
  obstacles: ObstacleSpec[];
  enemies: EnemySpec[];
  runes: RuneSpec[];
  coinTrails: CoinTrailSpec[];
  hearts: HeartSpec[];
  tutorials: TutorialSpec[];
}

export const LEVELS: LevelSpec[] = [
  {
    id: 1,
    name: "听风原野",
    subtitle: "让第一声风，托住你的脚步",
    worldWidth: 5600,
    speed: 220,
    skyTop: 0x111831,
    skyBottom: 0x4a5d70,
    haze: 0xa8d6c9,
    accent: 0xf3b66d,
    platforms: [
      { x: 0, y: 602, width: 1180 },
      { x: 1310, y: 602, width: 920 },
      { x: 2380, y: 602, width: 690 },
      { x: 3200, y: 602, width: 1220 },
      { x: 4560, y: 602, width: 1040 },
    ],
    obstacles: [
      { x: 810, y: 602, kind: "stone" },
      { x: 1830, y: 602, kind: "stump" },
      { x: 2790, y: 602, kind: "bramble" },
      { x: 3840, y: 602, kind: "stone" },
      { x: 4930, y: 602, kind: "stump" },
    ],
    enemies: [
      { x: 3520, y: 548, patrol: 250, speed: 62, kind: "moth" },
      { x: 4740, y: 548, patrol: 170, speed: 70, kind: "wisp" },
    ],
    runes: [
      { x: 560, y: 500 },
      { x: 1375, y: 470 },
      { x: 2000, y: 490 },
      { x: 2445, y: 460 },
      { x: 3310, y: 475 },
      { x: 4150, y: 470 },
      { x: 4640, y: 460 },
      { x: 5350, y: 490 },
    ],
    coinTrails: [
      { x: 390, y: 510, count: 5, spacing: 66, arc: 46 },
      { x: 1390, y: 478, count: 5, spacing: 72, arc: 34 },
      { x: 2425, y: 466, count: 4, spacing: 74, arc: 42 },
      { x: 3300, y: 490, count: 6, spacing: 78, arc: 52 },
      { x: 4630, y: 468, count: 6, spacing: 75, arc: 38 },
    ],
    hearts: [{ x: 4140, y: 472 }],
    tutorials: [
      { x: 280, eyebrow: "第一声", title: "轻声 · 小跳" },
      { x: 1250, eyebrow: "跨过短沟", title: "响一些 · 跳更高" },
      { x: 1650, eyebrow: "只有正面危险", title: "木桩顶部可以落脚" },
      { x: 2310, eyebrow: "控制节奏", title: "安静 · 等待落地" },
      { x: 3400, eyebrow: "林中来客", title: "越过巡游的雾灵" },
    ],
  },
  {
    id: 2,
    name: "雾林回声",
    subtitle: "回声会骗人，节奏不会",
    worldWidth: 6400,
    speed: 250,
    skyTop: 0x10172a,
    skyBottom: 0x374d58,
    haze: 0x91c9b0,
    accent: 0xe49a63,
    platforms: [
      { x: 0, y: 602, width: 830 },
      { x: 980, y: 602, width: 590 },
      { x: 1730, y: 602, width: 910 },
      { x: 2810, y: 602, width: 540 },
      { x: 3510, y: 602, width: 710 },
      { x: 4400, y: 602, width: 470 },
      { x: 5050, y: 602, width: 1350 },
    ],
    obstacles: [
      { x: 590, y: 602, kind: "bramble" },
      { x: 1190, y: 602, kind: "stone" },
      { x: 2040, y: 602, kind: "stump" },
      { x: 2440, y: 602, kind: "bramble" },
      { x: 3070, y: 602, kind: "stone" },
      { x: 3820, y: 602, kind: "stump" },
      { x: 4570, y: 602, kind: "bramble" },
      { x: 5350, y: 602, kind: "stone" },
      { x: 5860, y: 602, kind: "bramble" },
    ],
    enemies: [
      { x: 1160, y: 545, patrol: 230, speed: 82, kind: "wisp" },
      { x: 1930, y: 530, patrol: 300, speed: 88, kind: "moth" },
      { x: 3650, y: 545, patrol: 320, speed: 94, kind: "wisp" },
      { x: 5220, y: 530, patrol: 360, speed: 105, kind: "moth" },
      { x: 5940, y: 545, patrol: 210, speed: 110, kind: "wisp" },
    ],
    runes: [
      { x: 420, y: 470 },
      { x: 1030, y: 445 },
      { x: 1810, y: 470 },
      { x: 2530, y: 445 },
      { x: 2860, y: 450 },
      { x: 4050, y: 465 },
      { x: 4440, y: 435 },
      { x: 5130, y: 460 },
      { x: 6250, y: 470 },
    ],
    coinTrails: [
      { x: 260, y: 475, count: 5, spacing: 68, arc: 42 },
      { x: 1030, y: 458, count: 5, spacing: 64, arc: 56 },
      { x: 1830, y: 480, count: 6, spacing: 72, arc: 38 },
      { x: 3560, y: 462, count: 6, spacing: 80, arc: 52 },
      { x: 5090, y: 454, count: 7, spacing: 78, arc: 46 },
    ],
    hearts: [{ x: 4050, y: 450 }],
    tutorials: [],
  },
  {
    id: 3,
    name: "星坠峡谷",
    subtitle: "在碎裂的夜空下，一口气奔向黎明",
    worldWidth: 7060,
    speed: 285,
    skyTop: 0x0c1124,
    skyBottom: 0x443947,
    haze: 0xc4a9c8,
    accent: 0xf0785f,
    platforms: [
      { x: 0, y: 602, width: 670 },
      { x: 890, y: 602, width: 470 },
      { x: 1520, y: 602, width: 370 },
      { x: 2060, y: 602, width: 650 },
      { x: 2910, y: 602, width: 300 },
      { x: 3370, y: 602, width: 420 },
      { x: 3980, y: 602, width: 280 },
      { x: 4450, y: 602, width: 680 },
      { x: 5330, y: 602, width: 310 },
      { x: 5820, y: 602, width: 1240 },
    ],
    obstacles: [
      { x: 430, y: 602, kind: "stone" },
      { x: 1080, y: 602, kind: "bramble" },
      { x: 1690, y: 602, kind: "stump" },
      { x: 2380, y: 602, kind: "bramble" },
      { x: 3040, y: 602, kind: "stone" },
      { x: 3580, y: 602, kind: "bramble" },
      { x: 4670, y: 602, kind: "stump" },
      { x: 4970, y: 602, kind: "stone" },
      { x: 6020, y: 602, kind: "bramble" },
      { x: 6460, y: 602, kind: "stone" },
    ],
    enemies: [
      { x: 980, y: 525, patrol: 280, speed: 118, kind: "moth" },
      { x: 2220, y: 545, patrol: 320, speed: 126, kind: "wisp" },
      { x: 3470, y: 525, patrol: 260, speed: 132, kind: "moth" },
      { x: 4570, y: 545, patrol: 400, speed: 140, kind: "wisp" },
      { x: 5940, y: 525, patrol: 430, speed: 148, kind: "moth" },
      { x: 6570, y: 545, patrol: 280, speed: 154, kind: "wisp" },
    ],
    runes: [
      { x: 300, y: 460 },
      { x: 930, y: 430 },
      { x: 1570, y: 435 },
      { x: 2130, y: 440 },
      { x: 2960, y: 420 },
      { x: 3420, y: 430 },
      { x: 4030, y: 415 },
      { x: 4520, y: 435 },
      { x: 5380, y: 420 },
      { x: 5880, y: 445 },
      { x: 6880, y: 460 },
    ],
    coinTrails: [
      { x: 220, y: 468, count: 5, spacing: 70, arc: 52 },
      { x: 930, y: 438, count: 5, spacing: 62, arc: 68 },
      { x: 2110, y: 448, count: 6, spacing: 78, arc: 46 },
      { x: 3390, y: 430, count: 5, spacing: 70, arc: 62 },
      { x: 4510, y: 442, count: 7, spacing: 76, arc: 54 },
      { x: 5860, y: 454, count: 7, spacing: 82, arc: 48 },
    ],
    hearts: [{ x: 4520, y: 420 }],
    tutorials: [],
  },
];
