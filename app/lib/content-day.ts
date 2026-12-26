/** Dates for the sitemaps (2026-12-27). No imports, so `node --test` can load it. */

/**
 * The day an item's page last changed for a reader, as far as Shopify can prove
 * it: the later of the publication and the newest photo file (its "v" is the
 * upload time). Not `updatedAt`: on 2026-12-26 it moved on 326 Character items,
 * mostly by the stock and price sync, while 46 had a new photo or were new.
 * A rewritten title or description is not seen here, so the date can be too old,
 * never too new. undefined when there is no date.
 */
export function contentDay(p: {
  publishedAt?: string | null;
  images?: {nodes: ReadonlyArray<{url: string}>} | null;
}): string | undefined {
  const uploads = (p.images?.nodes ?? []).map(
    (i) => Number(/[?&]v=(\d{9,11})\b/.exec(i.url)?.[1] ?? 0) * 1000,
  );
  const at = Math.max(Date.parse(p.publishedAt ?? '') || 0, ...uploads);
  return at > 0 ? new Date(at).toISOString().slice(0, 10) : undefined;
}

/** The latest of some days ("2026-12-26"), or undefined. */
export function latestDay(
  days: ReadonlyArray<string | undefined>,
): string | undefined {
  return days.filter((d): d is string => !!d).sort().pop();
}
