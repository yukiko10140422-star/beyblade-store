import {partMatches} from '~/lib/part-filter';

/**
 * The 119–131 choices of a part product, one entry per part with its colours
 * (owner-approved picker, 2026-12-25). An option value is "8-80 [UX-21]": the
 * part's name, then the set it comes from. The same part from another set is
 * another colour. Every choice keeps its own option value, so the photo, the
 * price, the stock and the cart line all come from one real variant.
 */
export interface PartChoice {
  /** The option value as in Shopify, e.g. "8-80 [UX-21]". */
  value: string;
  /** The set code, e.g. "UX-21" or "CX-18 #2/3". */
  set: string;
  available: boolean;
}

export interface PartGroup<T extends PartChoice = PartChoice> {
  name: string;
  /** In stock first. */
  choices: T[];
  inStock: number;
}

export function splitPartName(value: string): {name: string; set: string} {
  const m = /^(.*\S)\s*\[([^\]]+)\]\s*$/.exec(value);
  return m ? {name: m[1], set: m[2]} : {name: value.trim(), set: ''};
}

const stockFirst = <X,>(list: X[], inStock: (x: X) => boolean): X[] => [
  ...list.filter(inStock),
  ...list.filter((x) => !inStock(x)),
];

/** One group per part name, parts in stock first, Shopify's order otherwise. */
export function groupParts<T extends PartChoice>(choices: readonly T[]): PartGroup<T>[] {
  const byName = new Map<string, T[]>();
  for (const c of choices) {
    const {name} = splitPartName(c.value);
    byName.set(name, [...(byName.get(name) ?? []), c]);
  }
  const groups = [...byName].map(([name, list]) => ({
    name,
    choices: stockFirst(list, (c) => c.available),
    inStock: list.filter((c) => c.available).length,
  }));
  return stockFirst(groups, (g) => g.inStock > 0);
}

/** Groups with a colour that matches ("8-80", "bx35", "rush ux-21"). */
export function findGroups<T extends PartChoice>(
  groups: readonly PartGroup<T>[],
  query: string,
): PartGroup<T>[] {
  return groups.filter((g) => g.choices.some((c) => partMatches(c.value, query)));
}
