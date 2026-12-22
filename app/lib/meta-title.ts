/**
 * Product page <title> (2026-12-23, owner-approved item A1, ops journal #4789).
 *
 * Before: the SEO field (or the product title cut at ~60 chars) was used as is,
 * so words that tell the buyer what the item is were lost: the model code
 * (CX-00), the condition (Used / MP / PSA 10), "Pre-order" and the series name
 * (Pokémon). Now:
 *   1. Start from the SEO field, or the product title (h1) when it is empty.
 *   2. Words of the h1 that must stay (KEEP_PATTERNS) and are missing are put
 *      back: a model code next to the word it stands beside in the h1, the
 *      condition / Pre-order / series name at the end.
 *   3. Shorten to about 60 characters with the store name: first drop
 *      low-value words (LOW_VALUE), then, only above 72, words from the end.
 *      A word that must stay is never dropped, and no "…" is added.
 * No word is invented: every word comes from the SEO field or the h1.
 * No imports, so `node --test` can load this file directly
 * (tokyo-vaults/scripts/test/meta-title.test.mjs). Same file in all 4 stores.
 */

const TARGET = 60;
const HARD_MAX = 72;

/** Patterns for words of the h1 that must stay in the title. */
const KEEP_PATTERNS: readonly RegExp[] = [
  /\((?:Pre-?order|Used|New|PSA|BGS|CGC|ARS)[^)]*\)/gi,
  /\bPre-?order\b/gi,
  /\bUsed\b/g,
  /\b(?:PSA|BGS|CGC|ARS) ?\d+(?:\.\d)?\b/g,
  /\b(?:MP|NM|LP|HP|DMG)\b/g,
  /\b[A-Z]{1,4}\d?-[A-Z]?\d{1,4}[A-Z]{0,2}\b/g,
  /\bNo\. ?\d+\b/g,
  /\bLV\. ?\d+\b/g,
  /\b\d{1,3}\/[A-Z0-9-]{1,8}\b/g,
  /\b(?:Pok[eé]mon|Sanrio|Zelda|One Piece|ONE PIECE|hololive|Hololive|Kirby|Chiikawa|Demon Slayer|Jujutsu Kaisen|My Hero Academia|Harry Potter|Battle Cats|Beyblade|Undertale|Deltarune|Mario|Gundam|Dragon Ball|Disney|Yu-Gi-Oh!?)\b/g,
];

/** Placed at the end when put back (they qualify the whole title). */
const TAIL_RE =
  /^\(|^Pre-?order$|^Used$|^(?:PSA|BGS|CGC|ARS) ?\d|^(?:MP|NM|LP|HP|DMG)$/i;

/** Words that may be dropped first (they do not identify the item). */
const LOW_VALUE = new Set(
  [
    'takara',
    'tomy',
    'japanese',
    'japan',
    'official',
    'limited',
    'metal',
    'coat',
    'edition',
    'collectible',
    'anime',
    'new',
    'characters',
    'bandai',
    'fangamer',
    'ponos',
  ].map((w) => w.toLowerCase()),
);

const fold = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function keepTokens(text: string): string[] {
  const out: string[] = [];
  for (const re of KEEP_PATTERNS) {
    for (const m of text.matchAll(new RegExp(re.source, re.flags))) {
      if (!out.some((t) => fold(t) === fold(m[0]))) out.push(m[0]);
    }
  }
  // Drop a token that is part of a longer kept token ("Pre-order" in "(Pre-order)").
  return out.filter(
    (t) =>
      !out.some(
        (o) => o !== t && o.length > t.length && fold(o).includes(fold(t)),
      ),
  );
}

function hasToken(text: string, token: string): boolean {
  return fold(text).includes(fold(token));
}

/** Put a missing token back into `base`, next to its neighbour in the h1. */
function putBack(base: string, token: string, h1: string): string {
  if (TAIL_RE.test(token)) return `${base} ${token}`;
  const words = base.split(' ');
  const at = h1.indexOf(token);
  const after = h1
    .slice(at + token.length)
    .trim()
    .split(/\s+/)[0];
  const before = h1.slice(0, at).trim().split(/\s+/).pop();
  const ia = after ? words.findIndex((w) => fold(w) === fold(after)) : -1;
  if (ia >= 0)
    return [...words.slice(0, ia), token, ...words.slice(ia)].join(' ');
  const ib = before ? words.findIndex((w) => fold(w) === fold(before)) : -1;
  if (ib >= 0)
    return [...words.slice(0, ib + 1), token, ...words.slice(ib + 1)].join(' ');
  return `${base} ${token}`;
}

function isKept(word: string, keep: readonly string[]): boolean {
  return keep.some((k) => fold(k).split(/\s+/).includes(fold(word)));
}

/**
 * @param productTitle the product title (shown as h1)
 * @param seoTitle the SEO title field (empty → the product title)
 * @param shortName the short store name ("Character Vault")
 */
export function buildMetaTitle(
  productTitle: string,
  seoTitle: string | null | undefined,
  shortName: string,
): string {
  const suffix = ` | ${shortName}`;
  const h1 = (productTitle ?? '').replace(/\s+/g, ' ').trim();
  let title = (seoTitle?.trim() || h1).replace(/\s+/g, ' ');
  if (!title) return shortName;

  const keep = keepTokens(h1);
  for (const t of keep) if (!hasToken(title, t)) title = putBack(title, t, h1);
  const keepAll = keepTokens(title);

  const total = () => title.length + suffix.length;
  // 1. drop low-value words (right to left) while above the target
  let words = title.split(' ');
  for (let i = words.length - 1; i >= 0 && total() > TARGET; i--) {
    if (LOW_VALUE.has(fold(words[i])) && !isKept(words[i], keepAll)) {
      words = [...words.slice(0, i), ...words.slice(i + 1)];
      title = words.join(' ');
    }
  }
  // 2. above the hard maximum, drop words from the end (never the first 3 or a kept word)
  for (let i = words.length - 1; i >= 3 && total() > HARD_MAX; i--) {
    if (!isKept(words[i], keepAll) && words[i] !== '&' && words[i] !== 'x') {
      words = [...words.slice(0, i), ...words.slice(i + 1)];
      title = words.join(' ');
    }
  }
  // no dangling joiner at the end
  title = title
    .replace(/(?:\s+(?:&|x|with|and|for|,))+$/i, '')
    .replace(/,$/, '');
  return title + suffix;
}
