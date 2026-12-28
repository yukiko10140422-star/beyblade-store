import {arrivalAround} from './japan-business-days';

export type TransitRange = readonly [number, number];

// US shipments recorded 30–75 days before the 2026-12-28 report.
// 569 delivered EMS parcels (p20–p80 rounded outwards). Not a guarantee.
// Japan Post Kanagawa calculator, 2026-12-29: HK, all 17 KR and 8 AU areas.
const EMS_WINDOWS: Record<string, TransitRange> = {
  US: [6, 14], HK: [3, 3], KR: [3, 5], AU: [7, 8],
};

export function transitRange(
  country: string | null | undefined,
  ems: boolean,
  days: number | null,
): TransitRange | null {
  const cc = (country ?? '').toUpperCase();
  if (ems && EMS_WINDOWS[cc]) return EMS_WINDOWS[cc];
  if (!ems && cc === 'US') return [18, 18];
  return days == null ? null : [days, days];
}

export function daySpan([low, high]: TransitRange): string {
  return low === high ? String(low) : low + '–' + high;
}

/** Keep the existing Japan business calendar. Transit uses calendar days. */
export function etaText(
  handling: number | null,
  window: TransitRange | null,
  now = new Date(),
): string | null {
  if (!window) return null;
  if (handling == null) return 'About ' + daySpan(window) + ' days after dispatch';
  const [a, b] = window;
  const first = arrivalAround(handling, a, now);
  const last = arrivalAround(handling, b, now);
  if (!first || !last) return null;
  if (a === b) return first;
  const start = first.replace(/^around /, '');
  const end = last.replace(/^around /, '');
  return start + ' – ' + (start.slice(0, 3) === end.slice(0, 3) ? end.slice(4) : end);
}
