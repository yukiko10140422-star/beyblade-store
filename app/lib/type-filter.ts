/**
 * The Attack / Defense / Stamina / Balance buttons on a shelf (hotfix
 * 2026-12-26). They work from the product metafield `beyblade.type`, which
 * most products do not have yet, so a button could only empty the shelf. The
 * buttons appear by themselves once enough of a shelf has a type.
 * No imports, so `node --test` can load it.
 */
const TYPES = ['Attack', 'Defense', 'Stamina', 'Balance'] as const;
export type ShelfType = (typeof TYPES)[number];

/** Share of the shelf that must have a type before the buttons are shown. */
export const MIN_TYPED_SHARE = 0.5;

/** "attack" → "Attack"; anything else is no type. */
export function readType(value: string | null | undefined): ShelfType | null {
  const v = (value ?? '').trim().toLowerCase();
  return TYPES.find((t) => t.toLowerCase() === v) ?? null;
}

/**
 * Types to offer on a shelf, from the type values of all its products: none
 * while too few have a type, and never a type with no product or a single
 * type for the whole shelf.
 */
export function shelfTypes(
  values: ReadonlyArray<string | null | undefined>,
): ShelfType[] {
  const typed = values.map(readType).filter((t) => t !== null);
  if (!values.length || typed.length / values.length < MIN_TYPED_SHARE) {
    return [];
  }
  const present = TYPES.filter((t) => typed.includes(t));
  return present.length > 1 ? present : [];
}
