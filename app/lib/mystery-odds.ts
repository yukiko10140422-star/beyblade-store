/**
 * Mystery discount draw (server only — the browser never decides the result).
 * One place for the odds: weights are relative (they need not add to 100).
 * 2026-12-27 brief: 10% → 1 in 10; 8% + 5% → 3 in 10; 3% + 2% → 4 in 10;
 * 1% + no prize → 2 in 10. The split inside each pair is ours (below).
 */
export type MysteryPrize = 10 | 8 | 5 | 3 | 2 | 1 | 0;

export const MYSTERY_ODDS: ReadonlyArray<{percent: MysteryPrize; weight: number}> = [
  {percent: 10, weight: 10},
  {percent: 8, weight: 12},
  {percent: 5, weight: 18},
  {percent: 3, weight: 20},
  {percent: 2, weight: 20},
  {percent: 1, weight: 10},
  {percent: 0, weight: 10},
];

/** Rules of the one-time code. */
export const MYSTERY_CODE_RULES = {
  /** Order subtotal (shop currency, USD) needed for the code. */
  minSubtotal: '50.00',
  expiryDays: 7,
  /**
   * Smart collection the code applies to. Its rules leave out pre-orders,
   * items on sale and items tagged `no-mystery-discount` (thin margins; the
   * pricing owner tags them). Rules: tokyo-vaults/data/growth-1227/setup.mjs.
   */
  eligibleCollectionHandle: 'mystery-discount-eligible',
} as const;

/** `rnd` in [0, 1). Picks by weight. */
export function drawPrize(
  rnd: number,
  odds: ReadonlyArray<{percent: MysteryPrize; weight: number}> = MYSTERY_ODDS,
): MysteryPrize {
  const total = odds.reduce((s, o) => s + Math.max(0, o.weight), 0);
  if (!(total > 0)) return 0;
  let x = Math.min(Math.max(rnd, 0), 0.999999999) * total;
  for (const o of odds) {
    const w = Math.max(0, o.weight);
    if (x < w) return o.percent;
    x -= w;
  }
  return odds[odds.length - 1].percent;
}

/** Uniform [0, 1) from the platform's CSPRNG. */
export function secureRandom(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
}

/** Code text: <PREFIX>-<8 chars> from an alphabet without look-alikes. */
export function makeCode(prefix: string): string {
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  let s = '';
  for (const b of a) s += ALPHA[b % ALPHA.length];
  return `${prefix}-${s}`;
}
