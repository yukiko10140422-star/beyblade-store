/**
 * Help for a Spin search (owner 2026-12-26): Hasbro's names for the same Beys,
 * and a spelling correction when nothing is found.
 * No imports, so `node --test` can load it.
 *
 * HASBRO_NAMES: Hasbro name → Takara Tomy name. The pairs are the ones in the
 * shop's own article "Takara Tomy vs Hasbro" (journal #5554: retail names, one
 * by one). Add a pair here only after it is confirmed there.
 */
export const HASBRO_NAMES: Readonly<Record<string, string>> = {
  'sword dran': 'Dran Sword',
  'scythe incendio': 'Hells Scythe',
  'arrow wizard': 'Wizard Arrow',
  'helm knight': 'Knight Shield',
  'wand wizard': 'Wizard Rod',
  'keel shark': 'Shark Edge',
  'scale shark': 'Shark Scale',
  'soar phoenix': 'Phoenix Wing',
  'sterling wolf': 'Silver Wolf',
  'brace triceratops': 'Tricera Press',
  'mirage clock': 'Clock Mirage',
  'curse mummy': 'Mummy Curse',
  'strike dran': 'Dran Strike',
  'rocket griffon': 'Bullet Griffon',
  'glory valkerion': 'Glory Valkyrie',
  'nether incendio': 'Hells Nether',
};

const clean = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** "wand wizard 1-60" → {from: "Wand Wizard", to: "Wizard Rod", term: "Wizard Rod 1-60"}. */
export function hasbroSearch(
  term: string,
): {from: string; to: string; term: string} | null {
  const t = ` ${clean(term)} `;
  for (const [hasbro, takara] of Object.entries(HASBRO_NAMES)) {
    const at = t.indexOf(` ${hasbro} `);
    if (at < 0) continue;
    return {
      from: hasbro.replace(/\b[a-z]/g, (c) => c.toUpperCase()),
      to: takara,
      term: clean(
        `${t.slice(0, at)} ${takara} ${t.slice(at + hasbro.length + 2)}`,
      ).replace(clean(takara), takara),
    };
  }
  return null;
}

/** Edits between two words (a swap of neighbours is one), capped at `max` + 1. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d = Math.min(d, before[j - 2] + 1);
      }
      row.push(d);
    }
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

/** Words used in lists of part names, set codes left out. */
export function vocabulary(names: readonly string[]): string[] {
  const words = new Set<string>();
  for (const name of names) {
    for (const w of name.toLowerCase().split(/[^a-z]+/)) {
      if (w.length >= 4) words.add(w);
    }
  }
  return [...words].sort();
}

/**
 * The search with each unknown word replaced by the closest known one, or null
 * when nothing is close enough. One edit for words of 4–5 letters, two for
 * longer ones; words with digits (3-60, BX-35) are never changed.
 */
export function correctSearch(
  term: string,
  known: readonly string[],
): string | null {
  const set = new Set(known);
  let changed = false;
  const words = clean(term)
    .split(' ')
    .map((w) => {
      if (w.length < 4 || !/^[a-z]+$/.test(w) || set.has(w)) return w;
      const max = w.length <= 5 ? 1 : 2;
      let best: {word: string; d: number} | null = null;
      for (const k of known) {
        const d = editDistance(w, k, max);
        if (d <= max && (!best || d < best.d)) best = {word: k, d};
      }
      if (!best) return w;
      changed = true;
      return best.word;
    });
  return changed ? words.join(' ') : null;
}
