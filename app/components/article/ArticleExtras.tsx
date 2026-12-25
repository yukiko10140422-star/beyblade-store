import {Link} from 'react-router';
import type {ProductItemFragment} from 'storefrontapi.generated';
import {ProductCard} from '~/components/ProductCard';
import type {TocEntry} from '~/lib/article-toc';
import {trackGuideClick, trackLinkInside} from '~/lib/guide-track';
import type {GuideLink} from '~/lib/article-guides';

/**
 * Article page blocks (2026-12-25 SEO plan A–D): contents, products from the
 * store's own catalogue (queried through site.ts), a shelf call to action and
 * related guides. Every block hides itself when it has nothing to show.
 */

export function ArticleToc({toc, article}: {toc: TocEntry[]; article: string}) {
  if (toc.length < 3) return null;
  return (
    <nav
      aria-label="Contents"
      className="mt-6 rounded-[4px] border border-vault-700 bg-white px-4 py-3"
      onClickCapture={(e) => trackLinkInside(e, 'article_toc', article)}
    >
      <p className="m-0 text-[13px] font-semibold text-chrome-200">Contents</p>
      <ol className="mb-0 mt-2 list-decimal space-y-1 pl-5 text-sm">
        {toc.map((t) => (
          <li key={t.id}>
            <a href={`#${t.id}`} className="text-holo-500 underline-offset-2 hover:underline">
              {t.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function ArticleProducts({
  products,
  heading,
  article,
}: {
  products: ProductItemFragment[];
  heading: string;
  article: string;
}) {
  if (products.length === 0) return null;
  return (
    <section aria-label={heading} className="mt-12">
      <h2 className="mb-4 mt-0 text-xl font-bold text-chrome-200">{heading}</h2>
      <div
        className="grid grid-cols-2 gap-4 md:grid-cols-4"
        onClickCapture={(e) => trackLinkInside(e, 'article_product', article)}
      >
        {products.map((p) => (
          <ProductCard key={p.id} product={p} loading="lazy" />
        ))}
      </div>
    </section>
  );
}

export function ArticleCta({links, article}: {links: GuideLink[]; article: string}) {
  if (links.length === 0) return null;
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      {links.map((l, i) => (
        <Link
          key={l.href}
          to={l.href}
          prefetch="intent"
          onClick={() => trackGuideClick({link_type: 'article_cta', article, target: l.href})}
          className={
            i === 0
              ? 'inline-flex min-h-[44px] items-center rounded-[4px] bg-holo-500 px-5 text-sm font-semibold text-white hover:opacity-90'
              : 'inline-flex min-h-[44px] items-center rounded-[4px] border border-vault-700 bg-white px-5 text-sm font-semibold text-chrome-200 hover:border-holo-500'
          }
        >
          {l.label}
        </Link>
      ))}
    </div>
  );
}

export function RelatedArticles({
  items,
  article,
}: {
  items: Array<{href: string; title: string}>;
  article: string;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-label="Related guides" className="mt-12 border-t border-vault-700 pt-8">
      <h2 className="mb-4 mt-0 text-xl font-bold text-chrome-200">Related guides</h2>
      <ul
        className="m-0 grid list-none gap-3 p-0 md:grid-cols-3"
        onClickCapture={(e) => trackLinkInside(e, 'article_related', article)}
      >
        {items.map((r) => (
          <li key={r.href}>
            <Link
              to={r.href}
              prefetch="intent"
              className="block h-full rounded-[4px] border border-vault-700 bg-white p-4 text-sm font-semibold leading-snug text-chrome-200 hover:border-holo-500"
            >
              {r.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One line from a shelf or product page to its guide (P1-4). */
export function GuideLinkLine({
  guide,
  from,
  className = '',
}: {
  /** `line`: a sentence that ends in the link, instead of "Guide: <title>". */
  guide: {
    href: string;
    title: string;
    handle: string;
    line?: {before: string; link: string};
  } | null;
  from: 'guide_from_product' | 'guide_from_shelf';
  className?: string;
}) {
  if (!guide) return null;
  return (
    <p className={`m-0 text-sm text-chrome-400 ${className}`}>
      {guide.line ? guide.line.before : 'Guide:'}{' '}
      <Link
        to={guide.href}
        prefetch="intent"
        onClick={() => trackGuideClick({link_type: from, article: guide.handle, target: guide.href})}
        className="font-semibold text-holo-500 underline-offset-2 hover:underline"
      >
        {guide.line?.link ?? guide.title}
      </Link>
      {guide.line ? '.' : null}
    </p>
  );
}
