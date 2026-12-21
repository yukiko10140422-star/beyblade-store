/**
 * Japan business days for the product-page delivery estimate.
 *
 * A day is closed (no dispatch) only when it is a Saturday or Sunday.
 * Packing works through Japanese public holidays and the year-end period, so
 * those days are not skipped (owner decision 2026-12-21, which reverses the
 * 2026-12-16 holiday / Dec 29 – Jan 3 skip).
 *
 * No imports and only erasable TypeScript, so `node --test` can load this file
 * directly (scripts/test/delivery-estimate.test.mjs).
 */

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Takes a Japan wall-clock date (JST shifted into the UTC fields). */
export function isJapanBusinessDay(jstWall: Date): boolean {
  const wd = jstWall.getUTCDay();
  return wd !== 0 && wd !== 6;
}

/**
 * Adds Japan business days to a Japan wall-clock date. An order placed on a
 * closed day is handled from the next business day.
 */
export function addJapanBusinessDays(jstWall: Date, days: number): Date {
  const d = new Date(jstWall);
  while (!isJapanBusinessDay(d)) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  let added = 0;
  while (added < days) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (isJapanBusinessDay(d)) added += 1;
  }
  return d;
}

const fmt = (d: Date) =>
  d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

/**
 * "around <date>" = today in Japan + handling (Japan business days, skipping
 * weekends only) + Japan Post standard days (calendar days, as Japan Post publishes them).
 */
export function arrivalAround(
  handlingDays: number | null,
  transit: number | null,
  now: Date = new Date(),
): string | null {
  if (handlingDays == null || transit == null) return null;
  const jstNow = new Date(now.getTime() + JST_OFFSET_MS);
  const dispatch = addJapanBusinessDays(jstNow, handlingDays);
  return `around ${fmt(new Date(dispatch.getTime() + transit * DAY_MS))}`;
}
