/**
 * Spin and Character shelves page with Hydrogen's cursor (?cursor=&direction=),
 * not ?page=N. A ?page= URL showed page 1 under its own canonical, so ?page=2,
 * ?page=999 … were endless duplicates of the first page (2026-12-21 audit).
 * Send those to the same URL without ?page= (other query parameters kept).
 */
export function dropPageParam(request: Request): Response | null {
  const url = new URL(request.url);
  if (!url.searchParams.has('page')) return null;
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  url.searchParams.delete('page');
  return new Response(null, {
    status: 301,
    headers: {Location: `${url.pathname}${url.search}`, 'Cache-Control': 'public, max-age=3600'},
  });
}
