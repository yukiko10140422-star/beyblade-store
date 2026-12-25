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
