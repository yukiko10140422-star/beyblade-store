/**
 * A product with one version has the option "Title: Default Title". It is not a
 * choice and never belongs in an address: ?Title=Default+Title is a second copy
 * of the page (Search Console, 2026-12-02 and 2026-12-27).
 * No imports, so `node --test` can load it.
 */
export function isOnlyVersion(o: {name: string; value: string}): boolean {
  return o.name === 'Title' && o.value === 'Default Title';
}

/** The same address without ?Title=Default+Title, or null when it has none. */
export function withoutOnlyVersion(address: string): string | null {
  const url = new URL(address);
  if (url.searchParams.get('Title') !== 'Default Title') return null;
  url.searchParams.delete('Title');
  return `${url.pathname}${url.search}`;
}
