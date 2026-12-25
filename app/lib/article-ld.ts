/**
 * Structured data for an article page (2026-12-25 SEO plan G / P1-5):
 * BlogPosting with description, author and publisher (the store, an
 * Organization — no person's name is made up) and a BreadcrumbList that
 * matches the crumbs on the page.
 * dateModified: the Storefront API has no updated date for articles, so it is
 * the date in ARTICLE_UPDATED when the text was replaced, else the published
 * date — the same date the page shows.
 */
export function articleJsonLd(a: {
  url: string;
  headline: string;
  description: string;
  publishedAt: string;
  updatedAt?: string | null;
  image: string;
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
        dateModified: a.updatedAt ?? a.publishedAt,
        mainEntityOfPage: a.url,
        url: a.url,
        image: a.image,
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
