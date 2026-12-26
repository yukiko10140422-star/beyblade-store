/**
 * Help for a Spin search (owner 2026-12-26): Hasbro's names for the same Beys.
 * The spelling correction is in ~/lib/search-correct (same in every store).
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
