/**
 * What a pre-order (tag `pre-order`) is for Google, and on which day it ships.
 * The product page's text, its structured data and the Merchant Center feed all
 * use this one answer, so they cannot name different days (owner 2026-12-27).
 *
 * Google (answer/6324448, /6324470): "preorder" is only for products that have
 * not been released yet; a released one that we send when it is here is
 * "backorder". Both need the day it can be shipped (an estimate is allowed).
 *
 * - `custom.expected_ship_date`: the Japanese RELEASE date (the old name stays).
 * - `custom.ships_by`: the latest day we expect to ship it. A day that has passed
 *   is not used. Without one no day is made up: a released item then has none,
 *   and the feed leaves it out.
 * No imports, so `node --test` can load it.
 */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** YYYY-MM-DD of `now` in Japan. */
export function japanDay(now: number): string {
  return new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
}

/** The day when it is a real one, else null. */
function realDay(value: string | null | undefined): string | null {
  const v = (value ?? '').trim();
  if (!DAY.test(v)) return null;
  const t = Date.parse(`${v}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v
    ? v
    : null;
}

export interface PreOrderState {
  availability: 'preorder' | 'backorder';
  /** YYYY-MM-DD, or null when no day can be named. */
  day: string | null;
}

/** `custom.ships_by` while it is still ahead (or today), else null. */
export function shipsByDay(
  shipsBy: string | null | undefined,
  today: string,
): string | null {
  const day = realDay(shipsBy);
  return day && day >= today ? day : null;
}

export function preOrderState({
  releaseDate,
  shipsBy,
  today,
}: {
  releaseDate: string | null | undefined;
  shipsBy: string | null | undefined;
  /** japanDay(…) on the server. */
  today: string;
}): PreOrderState {
  const release = realDay(releaseDate);
  const ships = shipsByDay(shipsBy, today);
  if (release && release <= today) {
    return {availability: 'backorder', day: ships};
  }
  return {availability: 'preorder', day: ships ?? release};
}

/**
 * The day as a time for the feed and structured data: its last minute in Japan,
 * which is the same date in the US (midnight in Japan is the day before there).
 */
export function dayAsTime(day: string): string {
  return `${day}T23:59+09:00`;
}

/** schema.org Offer fields. `state` null: not a pre-order. */
export function offerAvailability(
  available: boolean,
  state: PreOrderState | null,
): {availability: string; availabilityStarts?: string} {
  if (!available) return {availability: 'https://schema.org/OutOfStock'};
  if (!state) return {availability: 'https://schema.org/InStock'};
  return {
    availability:
      state.availability === 'preorder'
        ? 'https://schema.org/PreOrder'
        : 'https://schema.org/BackOrder',
    ...(state.day && {availabilityStarts: dayAsTime(state.day)}),
  };
}

/** og product:availability. */
export function ogAvailability(
  available: boolean,
  state: PreOrderState | null,
): string {
  if (!available) return 'out of stock';
  if (!state) return 'in stock';
  return state.availability === 'preorder' ? 'preorder' : 'available for order';
}
