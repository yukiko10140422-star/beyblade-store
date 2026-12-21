/**
 * Country codes the Storefront API accepts in @inContext(country:).
 * Copied from the Storefront API CountryCode enum (2025-01, read 2026-12-21: 245 values).
 * A code outside this list makes the whole query fail, so every page of the
 * site returned 500 for visitors from US territories (PR, GU, VI, AS, MP) and
 * a few other regions (FM, MH, PW, AQ, IC) and for bad cookie values.
 *
 * No imports and only erasable TypeScript, so node --test can load this file.
 */
export const SHOPIFY_COUNTRY_CODES: ReadonlySet<string> = new Set([
  'AF', 'AX', 'AL', 'DZ', 'AD', 'AO', 'AI', 'AG', 'AR', 'AM', 'AW', 'AC', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY',
  'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'BN', 'BG', 'BF', 'BI', 'KH', 'CA', 'CV', 'BQ', 'KY',
  'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'HR', 'CU', 'CW', 'CY', 'CZ', 'CI', 'DK', 'DJ',
  'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM',
  'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'VA', 'HN', 'HK', 'HU', 'IS',
  'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'KP', 'XK', 'KW', 'KG', 'LA',
  'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MQ', 'MR', 'MU', 'YT', 'MX',
  'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'AN', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF',
  'MK', 'NO', 'OM', 'PK', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'QA', 'CM', 'RE', 'RO', 'RU', 'RW', 'BL',
  'SH', 'KN', 'LC', 'MF', 'PM', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA',
  'GS', 'KR', 'SS', 'ES', 'LK', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO',
  'TT', 'TA', 'TN', 'TR', 'TM', 'TC', 'TV', 'UG', 'UA', 'AE', 'GB', 'US', 'UM', 'UY', 'UZ', 'VU', 'VE', 'VN', 'VG', 'WF',
  'EH', 'YE', 'ZM', 'ZW', 'ZZ',
]);

/**
 * US territories and freely associated states. Shopify has no code for them
 * (they are part of US in Shopify), so they shop as US (USD prices).
 */
export const US_AREAS: ReadonlySet<string> = new Set(['PR', 'GU', 'VI', 'AS', 'MP', 'FM', 'MH', 'PW']);

/** A two-letter code that the Storefront API will accept. Unknown codes fall back to US. */
export function toShopifyCountry(code: string | null | undefined): string {
  const c = String(code ?? '').trim().toUpperCase();
  if (US_AREAS.has(c)) return 'US';
  return SHOPIFY_COUNTRY_CODES.has(c) ? c : 'US';
}
