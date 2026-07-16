export interface CampaignProgress {
  unlockedLevel: number;
  completedLevels: number[];
}

export const PROGRESS_STORAGE_KEY = "voice-runner-progress-v1";

export const createDefaultProgress = (): CampaignProgress => ({
  unlockedLevel: 1,
  completedLevels: [],
});

export const parseCampaignProgress = (
  rawValue: string | null,
  levelCount: number,
): CampaignProgress => {
  if (!rawValue) return createDefaultProgress();

  try {
    const parsed = JSON.parse(rawValue) as Partial<CampaignProgress>;
    const unlockedLevel = Math.min(
      levelCount,
      Math.max(1, Math.floor(Number(parsed.unlockedLevel) || 1)),
    );
    const completedLevels = Array.isArray(parsed.completedLevels)
      ? [
          ...new Set(
            parsed.completedLevels.filter(
              (levelId): levelId is number =>
                Number.isInteger(levelId) &&
                levelId >= 1 &&
                levelId <= levelCount,
            ),
          ),
        ].sort((a, b) => a - b)
      : [];

    return { unlockedLevel, completedLevels };
  } catch {
    return createDefaultProgress();
  }
};

export const completeCampaignLevel = (
  current: CampaignProgress,
  completedLevel: number,
  levelCount: number,
): CampaignProgress => ({
  unlockedLevel: Math.min(
    levelCount,
    Math.max(current.unlockedLevel, completedLevel + 1),
  ),
  completedLevels: [...new Set([...current.completedLevels, completedLevel])]
    .filter((levelId) => levelId >= 1 && levelId <= levelCount)
    .sort((a, b) => a - b),
});
