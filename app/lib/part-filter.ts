/**
 * Finding one Beyblade X part among the 119–131 choices of a part product
 * (Blade / Ratchet / Bit), owner-approved 2026-12-23 (Spin parts item 2).
 * Used by the product page's option filter and the builder's filter, so both
 * read "bx35", "BX 35" and "bx-35" the same as "[BX-35]" (same rule as
 * site.ts scopedSearchQuery). No imports, so `node --test` can load it.
 */

/** Lower case, model numbers as "bx-35", brackets and extra spaces dropped. */
export function normalizePartText(text: string): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/[[\]()]/g, ' ')
    .replace(/\b(bx|ux|cx)\s*-?\s*(\d{1,3})\b/g, '$1-$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when every word of the query appears in the part name. */
export function partMatches(name: string, query: string): boolean {
  const q = normalizePartText(query);
  if (!q) return true;
  const n = normalizePartText(name);
  return q.split(' ').every((w) => n.includes(w));
}

/** Filter by the query and put the parts in stock first (order kept otherwise). */
export function filterParts<T extends {name: string; available: boolean}>(
  parts: readonly T[],
  query: string,
): T[] {
  const list = parts.filter((p) => partMatches(p.name, query));
  return [...list.filter((p) => p.available), ...list.filter((p) => !p.available)];
}

/**
 * The product page URL with one option chosen (what Hydrogen reads:
 * ?<option name>=<value>), e.g. /products/beyblade-x-ratchet-parts?Ratchet=3-60+%5BUX-15%5D
 */
export function partOptionUrl(handle: string, optionName: string, value: string): string {
  return `/products/${handle}?${new URLSearchParams({[optionName]: value}).toString()}`;
}

/**
 * The best option value for a search term (search results carry ?q=): the
 * values that match, in stock first; null when none or when the term is only
 * the part type ("ratchet").
 */
export function bestPartForTerm<T extends {name: string; available: boolean}>(
  parts: readonly T[],
  term: string,
  partType: string,
): T | null {
  const words = normalizePartText(term)
    .split(' ')
    .filter((w) => w && w !== partType.toLowerCase() && w !== 'beyblade' && w !== 'x' && w !== 'part' && w !== 'parts');
  if (!words.length) return null;
  return filterParts(parts, words.join(' '))[0] ?? null;
}
