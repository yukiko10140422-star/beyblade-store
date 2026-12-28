/**
 * Small labels on the corner of a product photo in lists (owner 2026-12-26):
 * things a shopper should know before opening the page, from the product's
 * own tags and title. No imports, so `node --test` can load it.
 */
export function cardLabels(p: {
  title: string;
  tags?: readonly string[] | null;
}): string[] {
  const tags = (p.tags ?? []).map((t) => t.trim().toLowerCase());
  return [
    tags.includes('pre-order') ? 'Pre-order' : null,
    tags.includes('random-assortment') ? 'Random' : null,
    /\bblade only\b/i.test(p.title) ? 'Blade only' : null,
    /\bchoose (?:one|your) bey/i.test(p.title) ? 'Choose one' : null,
    /\bstadium only\b/i.test(p.title) ? 'Stadium only' : null,
    /\bused\b/i.test(p.title) ? 'Used' : null,
    /\bno[ -]box\b/i.test(p.title) ? 'No Box' : null,
  ].filter((x) => x !== null);
}

/** Several prices behind one card: the lowest is a "From" price. */
export function hasPriceRange(range: {
  minVariantPrice: {amount: string};
  maxVariantPrice?: {amount: string} | null;
}): boolean {
  return (
    Number(range.maxVariantPrice?.amount ?? 0) >
    Number(range.minVariantPrice.amount)
  );
}
