import {
  IconBolt, IconBook2, IconBrain, IconBriefcase, IconChartPie, IconChess, IconCode, IconDots, IconEye, IconFileText, IconFlask, IconLanguage,
  IconMathFunction, IconMoodSmile, IconPalette, IconReceipt, IconRepeat, IconRobot, IconShieldCheck, IconThumbUp, type Icon,
} from "@tabler/icons-react";

const ICONS: Record<string, Icon> = {
  coding: IconCode, agentic: IconRobot, professional: IconBriefcase, science: IconFlask, math: IconMathFunction, reasoning: IconBrain, games: IconChess,
  knowledge: IconBook2, vision: IconEye, "long-context": IconFileText, creative: IconPalette, behavior: IconMoodSmile, safety: IconShieldCheck,
  multilingual: IconLanguage, preference: IconThumbUp, composite: IconChartPie, speed: IconBolt, cost: IconReceipt, reliability: IconRepeat, other: IconDots,
};

/** The same category icons as Priors. */
export function CategoryIcon({ id, size = 18 }: { id: string; size?: number }) {
  const I = ICONS[id] ?? IconDots;
  return <I size={size} stroke={1.5} aria-hidden="true" />;
}
