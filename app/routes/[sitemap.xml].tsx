import type {Route} from './+types/[sitemap.xml]';
import {
  loadSitemapProductHandles,
  sitemapFileCount,
} from '~/lib/sitemap-products';

/**
 * Sitemap index pointing at the scoped sitemaps only (see
 * sitemap.$type.$page[.xml].tsx). getSitemapIndex() would list the whole
 * shared Shopify store.
 *
 * Products have one file per SITEMAP_FILE_SIZE URLs (2026-12-11). The count
 * comes from the same cached read as the files. When it cannot be read the
 * index still lists file 1 (that file then answers 503 by itself).
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const origin = new URL(request.url).origin;
  let productFiles = 1;
  try {
    productFiles = sitemapFileCount(
      (await loadSitemapProductHandles(context.storefront)).length,
    );
  } catch (error) {
    console.error(error);
  }
  const productLocs = Array.from(
    {length: productFiles},
    (_, i) =>
      `  <sitemap><loc>${origin}/sitemap/products/${i + 1}.xml</loc></sitemap>`,
  ).join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${productLocs}
  <sitemap><loc>${origin}/sitemap/collections/1.xml</loc></sitemap>
  <sitemap><loc>${origin}/sitemap/pages/1.xml</loc></sitemap>
  <sitemap><loc>${origin}/sitemap/blogs/1.xml</loc></sitemap>
</sitemapindex>`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': `max-age=${60 * 60 * 24}`,
    },
  });
}
