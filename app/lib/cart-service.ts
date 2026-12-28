import {EXPRESS_PROMO_LIVE, EXPRESS_UPGRADE, expressUpgradeFor, type MoneyLike} from './shipping';

type VariantLine = {
  quantity: number;
  merchandise: {
    requiresShipping?: boolean;
    weight?: number | null;
    weightUnit?: string;
    product: {id?: string; tags?: readonly string[] | null};
  };
};
const grams: Record<string, number> = {GRAMS: 1, KILOGRAMS: 1000, OUNCES: 28.349523125, POUNDS: 453.59237};

export function cartService(
  cc: string | null | undefined, lines: readonly VariantLine[], total?: MoneyLike | null,
) {
  const physical = lines.filter(l => l.quantity > 0 && l.merchandise.requiresShipping !== false);
  const quantity = physical.reduce((n, line) => n + line.quantity, 0);
  const tags = physical.flatMap(l => l.merchandise.product.tags ?? []).map(t => t.toLowerCase().trim());
  const expressOnly = (cc === 'US' || cc === 'CA') && tags.includes('ship-express-only');
  const dhlOnly = tags.includes('ship-dhl-only');
  const restricted = tags.some(t => /lithium|battery/.test(t));
  const weight = physical.reduce((n, {merchandise: v, quantity: q}) =>
    n + (v.weight ?? 0) * (grams[v.weightUnit ?? ''] ?? 0) * q, 0);
  const heavy = weight > 2000;
  const inRegion = EXPRESS_PROMO_LIVE && expressUpgradeFor(cc);
  const show = inRegion && !expressOnly && !dhlOnly && !restricted && !heavy && quantity > 0;
  const amount = Number(total?.amount);
  const meets = show && quantity >= EXPRESS_UPGRADE.minItems &&
    total?.currencyCode === EXPRESS_UPGRADE.currency && Number.isFinite(amount) &&
    Math.round(amount * 100) >= EXPRESS_UPGRADE.subtotalThreshold * 100;
  return {quantity, show, meets, expressOnly, dhlOnly, heavy, restricted};
}
