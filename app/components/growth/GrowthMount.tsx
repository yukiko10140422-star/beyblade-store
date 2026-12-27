/**
 * Decides when the mystery-discount popup opens and loads it only then
 * (React.lazy — nothing of the popup is in the first page load).
 * Phones: ~10 s after load. Desktop: exit intent (pointer leaves through the
 * top) after a few seconds. Never on cart / checkout / account pages, never
 * with items in the cart, never after signing up, and at most once per
 * POPUP_TIMING.snoozeDays.
 */
import {Suspense, lazy, useCallback, useEffect, useRef, useState} from 'react';
import {useLocation, useRouteLoaderData} from 'react-router';
import {
  GROWTH_STORAGE_KEY,
  POPUP_TIMING,
  type GrowthFlags,
} from '~/lib/growth';
import {mayOpen, parseStored, type GrowthStored} from '~/lib/growth-popup';

const MysteryPopup = lazy(() => import('~/components/growth/MysteryPopup'));

export function readGrowthStored(): GrowthStored {
  try {
    return parseStored(window.localStorage.getItem(GROWTH_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function writeGrowthStored(patch: GrowthStored) {
  try {
    const next = {...readGrowthStored(), ...patch};
    window.localStorage.setItem(GROWTH_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: the popup may show again, nothing breaks */
  }
}

type RootData = {cart?: Promise<{totalQuantity?: number} | null> | null};

export function GrowthMount({growth}: {growth?: GrowthFlags | null}) {
  const location = useLocation();
  const root = useRouteLoaderData('root') as RootData | undefined;
  const [open, setOpen] = useState(false);
  const cartQty = useRef(0);
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  useEffect(() => {
    let live = true;
    Promise.resolve(root?.cart)
      .then((c) => {
        if (live) cartQty.current = c?.totalQuantity ?? 0;
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [root?.cart]);

  const tryOpen = useCallback(() => {
    if (
      !mayOpen({
        enabled: Boolean(growth?.mystery),
        path: pathRef.current,
        now: Date.now(),
        stored: readGrowthStored(),
        cartQuantity: cartQty.current,
        snoozeDays: POPUP_TIMING.snoozeDays,
        blockedPathPrefixes: POPUP_TIMING.blockedPathPrefixes,
      })
    ) {
      return false;
    }
    writeGrowthStored({shownAt: Date.now()});
    setOpen(true);
    return true;
  }, [growth?.mystery]);

  // Try-out: ?popup=1 forgets the 7-day / signed-up record and opens now.
  useEffect(() => {
    if (!growth?.mystery) return;
    if (new URLSearchParams(window.location.search).get('popup') !== '1') return;
    try {
      window.localStorage.removeItem(GROWTH_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    writeGrowthStored({shownAt: Date.now()});
    setOpen(true);
  }, [growth?.mystery]);

  useEffect(() => {
    if (!growth?.mystery || open) return;
    const desktop = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const started = Date.now();
    if (!desktop) {
      const timer = window.setTimeout(tryOpen, POPUP_TIMING.mobileDelayMs);
      return () => window.clearTimeout(timer);
    }
    const onOut = (e: MouseEvent) => {
      if (e.relatedTarget || e.clientY > 0) return;
      if (Date.now() - started < POPUP_TIMING.desktopMinMs) return;
      if (tryOpen()) document.removeEventListener('mouseout', onOut);
    };
    document.addEventListener('mouseout', onOut);
    return () => document.removeEventListener('mouseout', onOut);
  }, [growth?.mystery, open, tryOpen]);

  if (!open || !growth) return null;
  return (
    <Suspense fallback={null}>
      <MysteryPopup
        consentTick={growth.consentTick}
        ukMinimumGbp={growth.ukMinimumGbp}
        onClose={() => setOpen(false)}
        onJoined={() => writeGrowthStored({joined: true})}
      />
    </Suspense>
  );
}
