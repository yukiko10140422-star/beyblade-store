/**
 * Guide article body (Shopify contentHtml) → the parts of the article page.
 * Runs on the server (no DOM): the body is clean Shopify HTML, so plain
 * pattern work is enough.
 *
 *  - A leading <figure class="gd-media"> becomes the hero picture.
 *  - The first plain paragraph becomes the hero lead.
 *  - Every <h2> gets an id; the contents list uses data-toc or its text.
 *  - Tables get a wrapper that scrolls sideways on narrow screens.
 *  - Reading time from the words left in the body.
 */

export interface TocItem {
  id: string;
  label: string;
}

export interface ArticleParts {
  /** Inner HTML of the leading <figure class="gd-media">, or null. */
  mediaHtml: string | null;
  /** Inner HTML of the first plain paragraph, or null. */
  leadHtml: string | null;
  bodyHtml: string;
  toc: TocItem[];
  minutes: number;
}

/** Words per minute for "N min read". */
const WORDS_PER_MINUTE = 220;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n =
        e[1] === 'x' || e[1] === 'X'
          ? parseInt(e.slice(2), 16)
          : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export function textOf(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function attr(attrs: string, name: string): string | null {
  const m = attrs.match(
    new RegExp(
      `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
      'i',
    ),
  );
  if (!m) return null;
  return decodeEntities(m[1] ?? m[2] ?? m[3] ?? '');
}

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/** Leading <figure class="… gd-media …">…</figure> (figures do not nest here). */
const LEADING_MEDIA = /^\s*<figure\b([^>]*)>([\s\S]*?)<\/figure>/i;
/** Leading <p> with no attributes (a lead is a plain paragraph). */
const LEADING_PARAGRAPH = /^\s*<p>([\s\S]*?)<\/p>/i;
const H2 = /<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi;
const TABLE = /<table\b[\s\S]*?<\/table>/gi;

export function splitArticle(contentHtml: string): ArticleParts {
  let rest = contentHtml ?? '';

  let mediaHtml: string | null = null;
  const media = rest.match(LEADING_MEDIA);
  if (media && /(^|\s)gd-media(\s|$)/.test(attr(media[1], 'class') ?? '')) {
    mediaHtml = media[2].trim();
    rest = rest.slice(media[0].length);
  }

  let leadHtml: string | null = null;
  const lead = rest.match(LEADING_PARAGRAPH);
  if (lead && textOf(lead[1]) && !/<(img|video|iframe)\b/i.test(lead[1])) {
    leadHtml = lead[1].trim();
    rest = rest.slice(lead[0].length);
  }

  const toc: TocItem[] = [];
  const used = new Set<string>();
  // Ids already in the body are kept and never reused.
  for (const m of rest.matchAll(/\sid\s*=\s*"([^"]+)"/gi)) used.add(m[1]);

  let bodyHtml = rest.replace(H2, (whole, attrs: string, inner: string) => {
    const text = textOf(inner);
    if (!text) return whole;
    const label = attr(attrs, 'data-toc')?.trim() || text;
    let id = attr(attrs, 'id');
    if (!id) {
      const base = slugify(text) || `section-${toc.length + 1}`;
      id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      attrs = `${attrs} id="${escapeAttr(id)}"`;
    }
    toc.push({id, label});
    return `<h2${attrs}>${inner}</h2>`;
  });

  bodyHtml = bodyHtml.replace(
    TABLE,
    (table) => `<div class="gd-table">${table}</div>`,
  );

  const words = textOf([leadHtml ?? '', bodyHtml].join(' '))
    .split(' ')
    .filter(Boolean).length;

  return {
    mediaHtml,
    leadHtml,
    bodyHtml: bodyHtml.trim(),
    toc,
    minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
  };
}
