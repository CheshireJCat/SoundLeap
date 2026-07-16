import { LEVELS, type LevelSpec } from "./levels";

const ENDLESS_PALETTES = [
  { skyTop: 0x0b1731, skyBottom: 0x3f6670, haze: 0x8bd8c6, accent: 0xffc16d },
  { skyTop: 0x1a102d, skyBottom: 0x6b4055, haze: 0xe6a6bd, accent: 0xff9a6b },
  { skyTop: 0x071d2a, skyBottom: 0x285b58, haze: 0x8fe1cf, accent: 0xf5d477 },
  { skyTop: 0x17102c, skyBottom: 0x4e4373, haze: 0xc9b4ef, accent: 0xff8e7a },
  { skyTop: 0x07162a, skyBottom: 0x70513d, haze: 0xf0c690, accent: 0x8fe2d2 },
] as const;

export const ENDLESS_SPEED_GROWTH = 0.12;

export const createEndlessLevel = (stage: number): LevelSpec => {
  const safeStage = Math.max(0, Math.floor(stage));
  const baseLevel = LEVELS[safeStage % LEVELS.length];
  const cycle = Math.floor(safeStage / LEVELS.length);
  const palette = ENDLESS_PALETTES[safeStage % ENDLESS_PALETTES.length];
  const speedMultiplier = 1 + Math.log2(safeStage + 1) * ENDLESS_SPEED_GROWTH;

  return {
    ...baseLevel,
    id: 1000 + safeStage,
    themeId: baseLevel.id,
    visualVariant: safeStage % 5,
    endlessStage: safeStage,
    name: `${baseLevel.name} · 回响 ${safeStage + 1}`,
    subtitle: `第 ${cycle + 1} 轮 · 速度 ${Math.round(speedMultiplier * 100)}%`,
    speed: Math.round(baseLevel.speed * speedMultiplier),
    skyTop: palette.skyTop,
    skyBottom: palette.skyBottom,
    haze: palette.haze,
    accent: palette.accent,
  };
};

export const getEndlessCycle = (stage: number) =>
  Math.floor(Math.max(0, stage) / LEVELS.length) + 1;

export const getStageClearBonus = (stage: number) =>
  1000 + Math.max(0, stage) * 250;
