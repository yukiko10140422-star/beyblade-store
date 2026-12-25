/**
 * Guide article body (Shopify contentHtml) → the parts of the article page.
 * Runs on the server (no DOM): the body is clean Shopify HTML, so plain
 * pattern work is enough.
 *
 *  - A leading <figure class="gd-media"> becomes the hero picture.
 *  - The first plain paragraph becomes the hero lead.
 *  - Every <h2> gets an id; the contents list uses data-toc or its text.
 *  - Tables get a wrapper that scrolls sideways on narrow screens (bar charts
 *    already sit in one, .bx-chart).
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
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  middot: '·',
  times: '×',
  copy: '©',
  reg: '®',
  trade: '™',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n =
        e[1] === 'x' || e[1] === 'X'
          ? parseInt(e.slice(2), 16)
          : parseInt(e.slice(1), 10);
      // fromCodePoint throws outside 0..0x10FFFF: keep the text as written.
      return Number.isInteger(n) && n >= 0 && n <= 0x10ffff
        ? String.fromCodePoint(n)
        : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Attributes of a tag, with quoted values that may contain ">". */
const ATTRS = `((?:"[^"]*"|'[^']*'|[^'">])*)`;
const ANY_TAG = new RegExp(`<\\/?[a-z!][^\\s/>]*${ATTRS}>`, 'gi');

export function textOf(html: string): string {
  return decodeEntities(html.replace(ANY_TAG, ' ')).replace(/\s+/g, ' ').trim();
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/** Attribute value by name, reading the attributes one by one (never inside a value). */
function attr(attrs: string, name: string): string | null {
  const one =
    /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const m of attrs.matchAll(one)) {
    if (m[1].toLowerCase() === name) {
      return decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
    }
  }
  return null;
}

/** Ids the page itself uses outside the article body. */
const PAGE_IDS = ['main-content'];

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

/** Set codes and part names (UX-22, 3-85MO, T9-65HT): never broken at the hyphen. */
const MODEL = /\b[A-Z0-9]{1,3}-\d{2,3}[A-Za-z]{0,3}\b/g;

/** Text cut into plain and model pieces, for headings. */
export function modelPieces(text: string): Array<{text: string; model: boolean}> {
  const out: Array<{text: string; model: boolean}> = [];
  let at = 0;
  for (const m of text.matchAll(MODEL)) {
    if (m.index > at) out.push({text: text.slice(at, m.index), model: false});
    out.push({text: m[0], model: true});
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({text: text.slice(at), model: false});
  return out;
}

const HEADING = new RegExp(`(<h[23]\\b${ATTRS}>)([\\s\\S]*?)(<\\/h[23]>)`, 'gi');

/** Same for h2 / h3 in the body: only the text, never inside a tag. */
function keepModelsWhole(html: string): string {
  return html.replace(
    HEADING,
    (_, open: string, _attrs: string, inner: string, close: string) =>
      open +
      inner
        .split(/(<[^>]*>)/)
        .map((part) =>
          part.startsWith('<')
            ? part
            : part.replace(MODEL, '<span class="gd-nb">$&</span>'),
        )
        .join('') +
      close,
  );
}

/** Leading <figure class="… gd-media …">…</figure> (figures do not nest here). */
const LEADING_MEDIA = new RegExp(
  `^\\s*<figure\\b${ATTRS}>([\\s\\S]*?)<\\/figure>`,
  'i',
);
/** Leading <p> with no attributes (a lead is a plain paragraph). */
const LEADING_PARAGRAPH = /^\s*<p>([\s\S]*?)<\/p>/i;
const H2 = new RegExp(`<h2\\b${ATTRS}>([\\s\\S]*?)<\\/h2>`, 'gi');
const TAG_ATTRS = new RegExp(`<[a-z][^\\s/>]*${ATTRS}>`, 'gi');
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
  // Ids already in the body (and the page's own) are kept and never reused.
  const used = new Set<string>(PAGE_IDS);
  for (const m of rest.matchAll(TAG_ATTRS)) {
    const id = attr(m[1], 'id');
    if (id) used.add(id);
  }
  const listed = new Set<string>();

  let bodyHtml = rest.replace(H2, (whole, attrs: string, inner: string) => {
    const text = textOf(inner);
    if (!text) return whole;
    const label = attr(attrs, 'data-toc')?.trim() || text;
    let id = attr(attrs, 'id');
    if (id) {
      // A repeated id cannot be a second contents entry.
      if (listed.has(id)) return whole;
    } else {
      const base = slugify(text) || `section-${toc.length + 1}`;
      id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      attrs = `${attrs} id="${escapeAttr(id)}"`;
    }
    listed.add(id);
    toc.push({id, label});
    return `<h2${attrs}>${inner}</h2>`;
  });

  bodyHtml = bodyHtml.replace(
    TABLE,
    (table) =>
      /^<table\b[^>]*\bbx-bars\b/i.test(table)
        ? table
        : `<div class="gd-table">${table}</div>`,
  );

  const words = textOf([leadHtml ?? '', bodyHtml].join(' '))
    .split(' ')
    .filter(Boolean).length;

  return {
    mediaHtml,
    leadHtml,
    bodyHtml: keepModelsWhole(bodyHtml).trim(),
    toc,
    minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
  };
}
