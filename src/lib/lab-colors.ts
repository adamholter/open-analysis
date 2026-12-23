/**
 * A lab's mark color as a CSS variable. `src/app/lab-colors.css` (written by scripts/build-public-data.ts) holds the light and dark value of each.
 * `tone` counts the lab's other models already in the picture, so two models of one lab stay apart.
 */
export const labColor = (labId: string, tone = 0) => {
  const color = `var(--lab-${labId}, var(--lab-other))`;
  return tone ? `color-mix(in oklab, ${color} ${tone === 1 ? 55 : 32}%, var(--bg))` : color;
};
