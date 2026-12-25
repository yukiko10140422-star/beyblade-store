/**
 * Click events for the guide links (articles ↔ products, 2026-12-25 SEO plan).
 * Pushes to window.dataLayer only: GTM reads it when a container is loaded
 * (after consent); on a store without GTM nothing is sent anywhere.
 * Event name: `guide_click`, with link_type / article / target.
 */
export type GuideLinkType =
  | 'article_product'
  | 'article_cta'
  | 'article_related'
  | 'article_toc'
  | 'guide_from_product'
  | 'guide_from_shelf';

export function trackGuideClick(detail: {
  link_type: GuideLinkType;
  article: string;
  target: string;
}): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({event: 'guide_click', ...detail});
}

/** onClickCapture helper: tracks the <a> that was clicked inside a block. */
export function trackLinkInside(
  e: {target: EventTarget | null},
  linkType: GuideLinkType,
  article: string,
): void {
  const el = e.target instanceof Element ? e.target.closest('a') : null;
  const href = el?.getAttribute('href');
  if (href) trackGuideClick({link_type: linkType, article, target: href});
}
