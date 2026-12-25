/**
 * What really went into the cart for one Build Your Beyblade set (hotfix
 * 2026-12-26). `lines` is the cart read back after the add: the add mutation
 * itself returns no lines, and Shopify answers "not enough stock" with a line
 * of a lower quantity, down to 0 (the $0.00 rows).
 * No imports, so `node --test` can load it.
 */
export interface SetCartLine {
  id: string;
  quantity: number;
  merchandiseId: string;
  setId?: string | null;
}

export interface SetPart {
  id: string;
  /** "Wizard Rod [UX-03]" */
  name: string;
  /** "Blade" */
  label: string;
}

export interface SetOutcome {
  ok: boolean;
  /** Whole sets in the cart for this press. */
  sets: number;
  message: string;
  /** Lines to change so that the set stays whole. */
  update: Array<{id: string; quantity: number}>;
  /** This press's lines when no whole set fits, and every empty line. */
  remove: string[];
}

export function settleSet({
  lines,
  setId,
  parts,
  sets,
}: {
  lines: readonly SetCartLine[];
  setId: string;
  parts: readonly SetPart[];
  sets: number;
}): SetOutcome {
  const mine = lines.filter((l) => l.setId === setId);
  const empty = lines.filter((l) => l.quantity < 1).map((l) => l.id);
  const got = parts.map((p) =>
    mine
      .filter((l) => l.merchandiseId === p.id)
      .reduce((n, l) => n + l.quantity, 0),
  );
  const whole = Math.min(...got);
  if (whole >= sets) {
    return {
      ok: true,
      sets,
      message: `${sets} set${sets > 1 ? 's' : ''} added to your cart.`,
      update: [],
      remove: empty,
    };
  }
  if (whole >= 1) {
    return {
      ok: true,
      sets: whole,
      message: `Only ${whole} set${whole > 1 ? 's' : ''} of these parts ${whole > 1 ? 'are' : 'is'} in stock. ${whole} added to your cart.`,
      update: mine
        .filter((l) => l.quantity > whole)
        .map((l) => ({id: l.id, quantity: whole})),
      remove: empty,
    };
  }
  const why = parts
    .filter((_, i) => got[i] < 1)
    .map((p) =>
      lines.some(
        (l) =>
          l.merchandiseId === p.id && l.setId !== setId && l.quantity > 0,
      )
        ? `Your cart already has every ${p.name} we have in stock.`
        : `${p.name} is sold out. Choose another ${p.label}.`,
    );
  return {
    ok: false,
    sets: 0,
    message: [...why, 'Nothing was added.'].join(' '),
    update: [],
    remove: [...new Set([...mine.map((l) => l.id), ...empty])],
  };
}
