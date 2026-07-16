import { LEVELS, type LevelSpec, type TutorialSpec } from "@/game/levels";
import type { Language } from "./config";

interface LevelCopy {
  name: string;
  subtitle: string;
  tutorials: Array<Pick<TutorialSpec, "eyebrow" | "title">>;
}

const levelCopy: Record<Language, LevelCopy[]> = {
  "zh-CN": [
    {
      name: "听风原野",
      subtitle: "让第一声风，托住你的脚步",
      tutorials: [
        { eyebrow: "第一声", title: "轻声 · 小跳" },
        { eyebrow: "跨过短沟", title: "响一些 · 跳更高" },
        { eyebrow: "只有正面危险", title: "木桩顶部可以落脚" },
        { eyebrow: "控制节奏", title: "安静 · 等待落地" },
        { eyebrow: "林中来客", title: "越过巡游的雾灵" },
      ],
    },
    {
      name: "雾林回声",
      subtitle: "回声会骗人，节奏不会",
      tutorials: [],
    },
    {
      name: "星坠峡谷",
      subtitle: "在碎裂的夜空下，一口气奔向黎明",
      tutorials: [],
    },
  ],
  en: [
    {
      name: "Windlisten Meadow",
      subtitle: "Let the first breath of wind carry your steps",
      tutorials: [
        { eyebrow: "FIRST BREATH", title: "Soft voice · Small leap" },
        { eyebrow: "CROSS THE GAP", title: "Sound louder · Leap higher" },
        { eyebrow: "DANGER FACES FORWARD", title: "Land safely on stumps" },
        { eyebrow: "CONTROL THE RHYTHM", title: "Go quiet · Wait to land" },
        { eyebrow: "A FOREST VISITOR", title: "Leap over roaming wisps" },
      ],
    },
    {
      name: "Echoing Mistwood",
      subtitle: "Echoes may deceive you. Rhythm never will.",
      tutorials: [],
    },
    {
      name: "Starfall Gorge",
      subtitle: "Run toward dawn beneath a shattered night",
      tutorials: [],
    },
  ],
};

export const localizeLevel = (
  level: LevelSpec,
  language: Language,
): LevelSpec => {
  const themeId = level.themeId ?? level.id;
  const copy = levelCopy[language][themeId - 1];
  const baseLevel = LEVELS[themeId - 1];
  if (!copy || !baseLevel) return level;

  const tutorials = level.tutorials.map((tutorial, index) => ({
    ...tutorial,
    ...(copy.tutorials[index] ?? {}),
  }));

  if (level.endlessStage === undefined) {
    return {
      ...level,
      name: copy.name,
      subtitle: copy.subtitle,
      tutorials,
    };
  }

  const stage = level.endlessStage;
  const cycle = Math.floor(stage / LEVELS.length) + 1;
  const speed = Math.round((level.speed / baseLevel.speed) * 100);
  return {
    ...level,
    name:
      language === "zh-CN"
        ? `${copy.name} · 回响 ${stage + 1}`
        : `${copy.name} · Echo ${stage + 1}`,
    subtitle:
      language === "zh-CN"
        ? `第 ${cycle} 轮 · 速度 ${speed}%`
        : `Cycle ${cycle} · Speed ${speed}%`,
    tutorials,
  };
};
