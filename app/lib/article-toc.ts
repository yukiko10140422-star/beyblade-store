/**
 * Table of contents from the article body (2026-12-25 SEO plan C).
 * Reads the <h2> headings on the server, gives each an id (kept if the body
 * already has one) and returns the list. The text is the heading's own text;
 * nothing is written that is not in the article.
 */
export interface TocEntry {
  id: string;
  text: string;
}

const H2 = /<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi;

function plain(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&#8217;/g, '’')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'section'
  );
}

export function withHeadingIds(html: string): {html: string; toc: TocEntry[]} {
  const toc: TocEntry[] = [];
  const used = new Set<string>();
  const out = html.replace(H2, (_m, attrs: string | undefined, inner: string) => {
    const a = attrs ?? '';
    const text = plain(inner);
    const existing = /\sid\s*=\s*"([^"]+)"/i.exec(a)?.[1];
    let id = existing ?? slug(text);
    if (!existing) {
      let n = 2;
      const base = id;
      while (used.has(id)) id = `${base}-${n++}`;
    }
    used.add(id);
    if (text) toc.push({id, text});
    return existing ? `<h2${a}>${inner}</h2>` : `<h2 id="${id}"${a}>${inner}</h2>`;
  });
  return {html: out, toc};
}
