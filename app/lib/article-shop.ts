import {formatLiveMoney} from '~/lib/article-live';

interface TopProduct {
  handle: string;
  title: string;
  priceRange: {minVariantPrice: {amount: string; currencyCode: string}};
  featuredImage?: {url: string; altText?: string | null} | null;
}

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const photo = (url: string) =>
  `${url}${url.includes('?') ? '&' : '?'}width=360&height=360&crop=center`;

/**
 * Three products right under the article's first answer (.bx-answer), as part
 * of the body HTML, so they are in the first response and nothing moves.
 * An article without that block is returned as it is.
 */
export function withTopProducts(
  html: string,
  heading: string,
  products: readonly TopProduct[],
): string {
  const list = products.filter((p) => p.featuredImage).slice(0, 3);
  const at = /<div class="bx-answer">[\s\S]*?<\/dl>\s*<\/div>/i.exec(html);
  if (!at || !list.length) return html;
  const end = at.index + at[0].length;
  const tiles = list
    .map((p) => {
      const price = p.priceRange.minVariantPrice;
      return `<a href="/products/${esc(p.handle)}"><img src="${esc(photo(p.featuredImage?.url ?? ''))}" alt="" width="360" height="360"><span>${esc(p.title)}</span><b>${esc(formatLiveMoney(Number(price.amount), price.currencyCode))}</b></a>`;
    })
    .join('');
  return `${html.slice(0, end)}<aside class="bx-shop" aria-label="${esc(heading)}"><p>${esc(heading)}</p><div>${tiles}</div></aside>${html.slice(end)}`;
}
