/**
 * Pre-order wording (owner 2026-12-26). The release date comes from the
 * product (`custom.expected_ship_date`), the shipping time only from the
 * sentence in the product's own description ("Pre-orders ship …") and the day
 * in `custom.ships_by` (~/lib/pre-order-state, also used by the structured data
 * and the feed). Nothing is worked out from the dispatch days: those count from
 * today.
 */
import {shipsByDay} from './pre-order-state';

export {japanDay} from './pre-order-state';

/** Asked to the owner 2026-12-26: kept as is. The one place to change them. */
export const PREORDER_BUTTON = 'Pre-order now';
export const PREORDER_LABEL = 'Pre-order';

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "Dec 23, 2026"; null for anything that is not a date. */
export function releaseDay(value: string | null | undefined): string | null {
  const m = DAY.exec((value ?? '').trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      });
}

/** Out in Japan on that day or before. `today`: japanDay on the server. */
export function isReleased(
  value: string | null | undefined,
  today: string,
): boolean {
  const v = (value ?? '').trim();
  return DAY.test(v) && v <= today;
}

/**
 * The shipping sentence of the description, made short, or null:
 *  "Pre-orders ship from our shop in early January 2027." →
 *  "Pre-orders ship in early January 2027."
 */
export function shipsSentence(
  description: string | null | undefined,
): string | null {
  const text = (description ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const m = /\bPre-orders ship ([^.<>]{3,90})\./i.exec(text);
  if (!m) return null;
  return `Pre-orders ship ${m[1].replace(/^from our shop /i, '').trim()}.`;
}

/** Tile line under the price. */
export function preOrderCardLine(
  value: string | null | undefined,
  today: string,
): string {
  const day = releaseDay(value);
  if (!day) return PREORDER_LABEL;
  return isReleased(value, today)
    ? `${PREORDER_LABEL} · Released in Japan ${day}`
    : `${PREORDER_LABEL} · Japan release ${day}`;
}

/** The box above the button: a heading and what happens next. */
export function preOrderText({
  releaseDate,
  description,
  shipsBy,
  today,
}: {
  releaseDate: string | null | undefined;
  description: string | null | undefined;
  /** `custom.ships_by`. */
  shipsBy?: string | null;
  today: string;
}): {heading: string; ships: string} {
  const said = shipsSentence(description);
  const by = releaseDay(shipsByDay(shipsBy, today));
  // "Pre-orders ship in early January 2027 (by Jan 10, 2027)."
  const ships = by
    ? said
      ? `${said.replace(/\.$/, '')} (by ${by}).`
      : `Pre-orders ship by ${by}.`
    : said;
  if (isReleased(releaseDate, today)) {
    return {
      heading: 'Released in Japan',
      ships: ships ?? 'Pre-orders ship after the item arrives at our shop.',
    };
  }
  return {
    heading: releaseDay(releaseDate) ? 'Japan release date' : PREORDER_LABEL,
    ships: ships ?? 'Pre-orders ship after the Japanese release.',
  };
}

/**
 * Text of the pre-order shelf. The one in Shopify says that the items come
 * "before they release in Japan" and ship "after the Japanese release date",
 * which stops being true on the release day of any of them.
 */
export const PREORDER_SHELF_TEXT =
  'Beyblade X pre-orders from Japan. Each product page shows the Japanese release date and when the item ships.';
const STALE = /before they release|after the Japanese release|scheduled/i;

export function shelfText(
  handle: string,
  text: string | null | undefined,
): string {
  return handle === 'pre-order' && (!text || STALE.test(text))
    ? PREORDER_SHELF_TEXT
    : (text ?? '');
}
