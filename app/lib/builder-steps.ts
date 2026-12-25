/**
 * Which step to open after a part is chosen (Build Your Beyblade, one step at
 * a time, 2026-12-26): the next step without a part, first after the current
 * one, then from the start. null when every part is chosen.
 * No imports, so `node --test` can load it.
 */
export function nextStep(
  chosen: readonly boolean[],
  current: number,
): number | null {
  for (let k = 1; k <= chosen.length; k++) {
    const i = (current + k) % chosen.length;
    if (!chosen[i]) return i;
  }
  return null;
}
