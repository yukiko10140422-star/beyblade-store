/**
 * Which Beyblade X parts do not go together (owner 2026-12-26). Only limits
 * with a source are here; everything else is allowed.
 *
 * - Clock Mirage takes simple-type Ratchets only, and no Bit with a built-in
 *   Ratchet. Takara Tomy, https://beyblade.takaratomy.co.jp/beyblade-x/help/ratchet/
 *   (its picture names 3-85, 4-55, M-85 and 9-65, "and others", as fitting, and
 *   6-60, 5-70 and Tr as not fitting). 7-55: listed as a simple type by the
 *   Beyblade Wiki and used with Clock Mirage in tournament decks (Beywatch).
 *   M-65 is NOT in the list: no source found yet (2026-12-26). It is not
 *   offered with Clock Mirage, and we do not say that it does not fit.
 * - UX Expand Blades have the Ratchet built in: no separate Ratchet and no Bit
 *   with a built-in Ratchet.
 *   https://beyblade.takaratomy.co.jp/beyblade-x/help/noratchet/
 * - Tr and Op are Bits with a built-in Ratchet, so no separate Ratchet.
 *
 * No imports, so `node --test` can load it.
 */
export type FitKey = 'blade' | 'ratchet' | 'bit';
/** Option values, e.g. {blade: "Clock Mirage [UX-16 #2/3]"}. */
export type PartNames = Partial<Record<FitKey, string | null>>;

const SIMPLE_RATCHETS = ['3-85', '4-55', '7-55', '9-65', 'M-85'];

/** "Tr (Turbo) [CX-07]" → "tr"; "Clock Mirage [UX-16 #2/3]" → "clock mirage". */
const base = (name: string | null | undefined) =>
  (name ?? '').replace(/\s*[[(].*$/, '').trim().toLowerCase();
/** The name as shown, without the set code. */
const shown = (name: string | null | undefined) =>
  (name ?? '').replace(/\s*\[[^\]]*\]\s*$/, '').trim();

const isClockMirage = (blade?: string | null) => base(blade) === 'clock mirage';
const isExpandBlade = (blade?: string | null) =>
  ['bullet griffon', 'vanish lucifer'].includes(base(blade));
const isRatchetBit = (bit?: string | null) => ['tr', 'op'].includes(base(bit));
const isSimpleRatchet = (ratchet?: string | null) =>
  SIMPLE_RATCHETS.some((r) => r.toLowerCase() === base(ratchet));

/** The parts a set needs: no Ratchet when the Blade or the Bit has one. */
export function neededParts(p: PartNames): FitKey[] {
  return isExpandBlade(p.blade) || isRatchetBit(p.bit)
    ? ['blade', 'bit']
    : ['blade', 'ratchet', 'bit'];
}

/** Can this part be offered next to the parts already chosen? */
export function partFits(key: FitKey, name: string, p: PartNames): boolean {
  if (key === 'ratchet') return !isClockMirage(p.blade) || isSimpleRatchet(name);
  if (key === 'bit') {
    return (
      !isRatchetBit(name) || !(isClockMirage(p.blade) || isExpandBlade(p.blade))
    );
  }
  return true;
}

/** Said above the list of a step, when the chosen Blade limits it. */
export function stepNote(key: FitKey, p: PartNames): string | null {
  if (key === 'ratchet') {
    if (isExpandBlade(p.blade)) {
      return `${shown(p.blade)} has a built-in Ratchet, so you do not need one. Choose a Bit next.`;
    }
    if (isRatchetBit(p.bit)) {
      return `The ${base(p.bit) === 'tr' ? 'Tr' : 'Op'} Bit has a built-in Ratchet, so you do not need one.`;
    }
    if (isClockMirage(p.blade)) {
      return 'Clock Mirage takes simple-type Ratchets only (they have a round joint). Only those are shown.';
    }
  }
  if (key === 'bit' && (isClockMirage(p.blade) || isExpandBlade(p.blade))) {
    return `Bits with a built-in Ratchet (Tr and Op) do not fit ${shown(p.blade)}, so they are not shown.`;
  }
  return null;
}

/**
 * After a part is chosen: which earlier choices no longer go with it, and the
 * sentence that says so. The part just chosen always stays.
 */
export function settleParts(
  p: PartNames,
  changed: FitKey,
): {drop: FitKey[]; notice: string | null} {
  const drop: FitKey[] = [];
  const said: string[] = [];
  // A Bit with its own Ratchet, chosen after a Blade that cannot take it, is
  // never offered; the other way round the Bit goes.
  if (p.bit && !partFits('bit', p.bit, p) && changed !== 'bit') {
    drop.push('bit');
    said.push(
      `The ${shown(p.bit)} Bit does not fit ${shown(p.blade)}. Please choose another Bit.`,
    );
  }
  const left: PartNames = drop.includes('bit') ? {...p, bit: null} : p;
  if (left.ratchet) {
    if (!neededParts(left).includes('ratchet')) {
      drop.push('ratchet');
      said.push(
        `${isExpandBlade(left.blade) ? shown(left.blade) : `The ${shown(left.bit)} Bit`} has a built-in Ratchet, so we took ${shown(left.ratchet)} out of your set.`,
      );
    } else if (!partFits('ratchet', left.ratchet, left)) {
      drop.push('ratchet');
      said.push(
        `${shown(left.ratchet)} is not a simple-type Ratchet we can match with ${shown(left.blade)}. Please choose another Ratchet.`,
      );
    }
  }
  return {drop, notice: said.join(' ') || null};
}

/** Checked again on the server. null: the set goes together. */
export function setProblem(p: PartNames): string | null {
  const needs = neededParts(p);
  if (p.ratchet && !needs.includes('ratchet')) {
    return 'This set has a built-in Ratchet. Please choose it without a separate Ratchet.';
  }
  if (p.ratchet && !partFits('ratchet', p.ratchet, p)) {
    return 'Clock Mirage takes simple-type Ratchets only. Please choose another Ratchet.';
  }
  if (p.bit && !partFits('bit', p.bit, p)) {
    return `The ${shown(p.bit)} Bit does not fit ${shown(p.blade)}. Please choose another Bit.`;
  }
  return null;
}

/** One line on the page of the part itself; null when it has no limit. */
export function partPageNote(name: string | null | undefined): string | null {
  // Also product titles such as "Beyblade X Blade Clock Mirage UX-16".
  const t = (name ?? '').toLowerCase();
  if (/\bclock ?mirage\b/.test(t)) {
    return 'Clock Mirage takes simple-type Ratchets only, such as 3-85, 4-55, 9-65 and M-85. Bits with a built-in Ratchet (Tr and Op) do not fit.';
  }
  if (/\b(bullet ?griffon|vanish ?lucifer)\b/.test(t)) {
    return 'The Ratchet is built into this Blade. It takes a Bit only. A separate Ratchet, or a Tr or Op Bit, does not fit.';
  }
  if (/\b(tr \(turbo\)|op \(operate\)|bit tr\b|bit op\b)/.test(t) || isRatchetBit(name)) {
    return 'This Bit has a built-in Ratchet, so it goes straight onto the Blade. It does not fit Clock Mirage or UX Expand Blades such as Bullet Griffon.';
  }
  return null;
}
