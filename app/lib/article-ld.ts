/**
 * Structured data for an article page (2026-12-25 SEO plan G / P1-5):
 * BlogPosting with description, author and publisher (the store, an
 * Organization — no person's name is made up) and a BreadcrumbList that
 * matches the crumbs on the page.
 * dateModified only when the article has a real updated date that the page
 * also shows ("Updated …", ARTICLE_UPDATED); never the published date again
 * (12-25 audit H3). image only when the article has its own picture (its
 * image or the first picture in the body), not the site's default banner.
 */
export function firstBodyImage(html: string | null | undefined): string | undefined {
  const src = /<img\b[^>]*\ssrc="(https:\/\/[^"]+)"/i.exec(html ?? '')?.[1];
  return src?.replace(/&amp;/g, '&');
}

export function articleJsonLd(a: {
  url: string;
  headline: string;
  description: string;
  publishedAt: string;
  updatedAt?: string | null;
  image?: string | null;
  siteName: string;
  siteUrl: string;
  blogTitle: string;
  blogUrl: string;
}) {
  const org = {'@type': 'Organization', name: a.siteName, url: a.siteUrl};
  return [
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: a.headline,
        ...(a.description ? {description: a.description} : {}),
        datePublished: a.publishedAt,
        ...(a.updatedAt ? {dateModified: a.updatedAt} : {}),
        mainEntityOfPage: a.url,
        url: a.url,
        ...(a.image ? {image: a.image} : {}),
        author: org,
        publisher: org,
      },
    },
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {'@type': 'ListItem', position: 1, name: 'Home', item: a.siteUrl},
          {'@type': 'ListItem', position: 2, name: a.blogTitle, item: a.blogUrl},
          {'@type': 'ListItem', position: 3, name: a.headline, item: a.url},
        ],
      },
    },
  ];
}

/**
 * Share picture of an article (og:image, owner 2026-12-26): its own image, or
 * the first picture or video poster in the body, as 1200x630. The CDN crops
 * pictures that are large enough and pads smaller ones to the same size.
 * null (no picture, or not on Shopify's CDN) keeps the site's default image.
 */
export function articleShareImage(
  imageUrl: string | null | undefined,
  html: string | null | undefined,
): string | null {
  const media = /<(img|video)\b[^>]*?\s(?:src|poster)="(https:\/\/[^"]+\.(?:jpe?g|png|webp)(?:\?[^"]*)?)"/i.exec(
    html ?? '',
  );
  const src = imageUrl ?? media?.[2]?.replace(/&amp;/g, '&');
  if (!src) return null;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return null;
  }
  if (url.hostname !== 'cdn.shopify.com' || /\.(?:svg|gif)$/i.test(url.pathname))
    return null;
  const isPoster = !imageUrl && media?.[1].toLowerCase() === 'video';
  const crop = {
    width: '1200',
    height: '630',
    crop: 'center',
    pad_color: isPoster ? '1b2230' : 'ffffff',
  };
  for (const [k, v] of Object.entries(crop)) url.searchParams.set(k, v);
  return url.toString();
}

/** og:image / twitter:image tags for articleShareImage. */
export function shareImageMeta(image: string) {
  return [
    {property: 'og:image', content: image},
    {property: 'og:image:width', content: '1200'},
    {property: 'og:image:height', content: '630'},
    {name: 'twitter:card', content: 'summary_large_image'},
    {name: 'twitter:image', content: image},
  ];
}
