/**
 * Japan business days for the product-page delivery estimate.
 *
 * A day is closed (no dispatch) when it is a Saturday or Sunday, a Japanese
 * public holiday, or inside the shop's year-end break (Dec 29 – Jan 3).
 * Owner decision 2026-12-16 (ops journal, shopify).
 *
 * No imports and only erasable TypeScript, so `node --test` can load this file
 * directly (scripts/test/delivery-estimate.test.mjs).
 */

/**
 * Japanese public holidays, copied from the Cabinet Office list
 * https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv (read 2026-12-16).
 * Includes substitute holidays and the "national holiday" between two
 * holidays (2026-09-22). The list ends with 2027: add the next year when the
 * Cabinet Office publishes it (each February). After the list ends only
 * weekends and the year-end break are skipped.
 */
const JP_HOLIDAYS = new Set<string>([
  // 2026
  '2026-01-01',
  '2026-01-12',
  '2026-02-11',
  '2026-02-23',
  '2026-03-20',
  '2026-04-29',
  '2026-05-03',
  '2026-05-04',
  '2026-05-05',
  '2026-05-06',
  '2026-07-20',
  '2026-08-11',
  '2026-09-21',
  '2026-09-22',
  '2026-09-23',
  '2026-10-12',
  '2026-11-03',
  '2026-11-23',
  // 2027
  '2027-01-01',
  '2027-01-11',
  '2027-02-11',
  '2027-02-23',
  '2027-03-21',
  '2027-03-22',
  '2027-04-29',
  '2027-05-03',
  '2027-05-04',
  '2027-05-05',
  '2027-07-19',
  '2027-08-11',
  '2027-09-20',
  '2027-09-23',
  '2027-10-11',
  '2027-11-03',
  '2027-11-23',
]);

/** Last year the holiday list covers. */
export const JP_HOLIDAYS_LAST_YEAR = 2027;

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** The shop is closed Dec 29 – Jan 3 every year. */
function inYearEndBreak(d: Date): boolean {
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return (m === 12 && day >= 29) || (m === 1 && day <= 3);
}

/** Takes a Japan wall-clock date (JST shifted into the UTC fields). */
export function isJapanBusinessDay(jstWall: Date): boolean {
  const wd = jstWall.getUTCDay();
  if (wd === 0 || wd === 6) return false;
  if (inYearEndBreak(jstWall)) return false;
  return !JP_HOLIDAYS.has(isoDay(jstWall));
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
 * weekends, Japanese public holidays and Dec 29 – Jan 3) + Japan Post
 * standard days (calendar days, as Japan Post publishes them).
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
