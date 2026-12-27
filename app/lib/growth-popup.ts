/**
 * When the mystery popup may open (pure; tested in scripts/test/growth.test.mjs
 * of tokyo-vaults). Stored per domain in localStorage under GROWTH_STORAGE_KEY.
 */
export interface GrowthStored {
  /** last time the popup was shown (ms) */
  shownAt?: number;
  /** signed up from this browser (popup or footer) */
  joined?: boolean;
}

export function parseStored(raw: string | null): GrowthStored {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== 'object') return {};
    const o = v as Record<string, unknown>;
    return {
      shownAt: typeof o.shownAt === 'number' ? o.shownAt : undefined,
      joined: o.joined === true,
    };
  } catch {
    return {};
  }
}

export function mayOpen(args: {
  enabled: boolean;
  path: string;
  now: number;
  stored: GrowthStored;
  cartQuantity: number;
  snoozeDays: number;
  blockedPathPrefixes: readonly string[];
}): boolean {
  if (!args.enabled) return false;
  if (args.stored.joined) return false;
  if (args.cartQuantity > 0) return false;
  const path = args.path.toLowerCase();
  if (args.blockedPathPrefixes.some((p) => path === p || path.startsWith(`${p}/`))) {
    return false;
  }
  if (
    args.stored.shownAt &&
    args.now - args.stored.shownAt < args.snoozeDays * 86_400_000
  ) {
    return false;
  }
  return true;
}
