/**
 * Pre-order wording (owner 2026-12-26). The release date comes from the
 * product (`custom.expected_ship_date`), the shipping time only from the
 * sentence in the product's own description ("Pre-orders ship …") and the day
 * in `custom.ships_by` (~/lib/pre-order-state, also used by the structured data
 * and the feed; it wins over the sentence). Nothing is worked out from the dispatch days: those count from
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

/**
 * A shipping sentence written for one product by the owner, kept word for word
 * (2026-12-27, Meteor Dragoon Orange): "Pre-order: ships early January 2027
 * from Japan with tracking. We will email you if the date changes." It wins
 * over the sentence made from `custom.ships_by` until that day has passed.
 */
const OWN_SHIPS =
  /\bPre-order: ships [^.<>]{3,120}\.(?:\s*We will email you if the date changes\.)?/i;

export function ownShipsSentence(description: string | null | undefined): string | null {
  const text = (description ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const m = OWN_SHIPS.exec(text);
  return m ? m[0].trim() : null;
}

/** Said when no day can be named. */
const SHIPS_WHEN_HERE = 'Pre-orders ship after the item arrives at our shop.';

/**
 * The shipping sentence from `custom.ships_by`: the day, or, once that day has
 * passed, no day at all. null when the field is empty (then the description's
 * own sentence is used).
 */
export function shipsText(
  shipsBy: string | null | undefined,
  today: string,
  description?: string | null,
): string | null {
  if (!shipsBy?.trim()) return null;
  const day = shipsByDay(shipsBy, today);
  if (!day) return SHIPS_WHEN_HERE;
  const own = ownShipsSentence(description);
  if (own) return own;
  const long = new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return `Pre-orders ship by ${long}.`;
}

/**
 * The description with its "Pre-orders ship …" sentences saying the same as the
 * box above the button, also after the day has passed (owner 2026-12-27).
 */
export function freshDescription(
  html: string,
  shipsBy: string | null | undefined,
  today: string,
): string {
  const text = shipsText(shipsBy, today, html);
  if (!text) return html;
  return html
    .replace(/\bPre-orders ship [^.<>]{3,90}\./gi, () => text)
    .replace(new RegExp(OWN_SHIPS.source, 'gi'), () => text);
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
  const ships =
    shipsText(shipsBy, today, description) ??
    ownShipsSentence(description) ??
    shipsSentence(description);
  if (isReleased(releaseDate, today)) {
    return {
      heading: 'Released in Japan',
      ships: ships ?? SHIPS_WHEN_HERE,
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
