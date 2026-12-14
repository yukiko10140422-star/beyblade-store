/**
 * 商品の vendor から、外 (JSON-LD・og:product:brand・商品フィード) に出すブランド名を作る。
 * 2026-12-15 seo-agentic の点検 #1・#2・#7 (業務台帳 #3368)。4 店とも同じ中身 (各店の app/lib/brand.ts)。
 *
 * - ブランドが無い印 (空・Unbranded など) と店の名前は出さない。
 *   Shopify は vendor を空にできず、ブランドの無い商品を作ると店の名前 (Tokyo Spin Vault) が入る。
 *   店の名前は製造元ではないので brand として出さない (FM10: 典拠の無い主張をしない)。
 * - 同じ会社の表記ゆれ (大文字・アクセント・ハイフン) は 1 つの表記にそろえる。
 *   会社を変える置き換えはしない (表記の違いだけ)。
 */
const NO_BRAND = new Set([
  '',
  'unbranded',
  'no brand',
  'none',
  'n/a',
  'does not apply',
  'unknown',
]);

const STORE_NAMES = new Set([
  'tokyo spin vault',
  'tokyo card vault',
  'tokyo character vault',
  'tokyo game vault',
]);

/** 比べるための鍵: 小文字・アクセントを外す・英数字だけ */
export function brandKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** 鍵 → そろえる表記 (12-15 の Shopify の vendor の一覧で表記ゆれがあった物だけ) */
const CANONICAL: Record<string, string> = {
  banpresto: 'Banpresto',
  cospa: 'Cospa',
  kadokawa: 'Kadokawa',
  kotobukiya: 'Kotobukiya',
  hololiveproduction: 'hololive production',
  pokemon: 'Pokémon',
  pokemoncenter: 'Pokémon Center',
  thepokemoncompany: 'The Pokémon Company',
  sanei: 'San-ei',
  saneiboeki: 'San-ei Boeki',
  sega: 'SEGA',
  segafave: 'SEGA FAVE',
  sunstar: 'Sun-Star',
  takaratomy: 'Takara Tomy',
  takaratommy: 'Takara Tomy',
  takaratomyarts: 'Takara Tomy Arts',
  toho: 'Toho',
  tsukumo: 'Tsukumo',
  grayparkerservice: 'Gray Parker Service',
};

/** 出してよいブランド名。出さない時は undefined。 */
export function brandName(vendor: string | null | undefined): string | undefined {
  const trimmed = (vendor ?? '').trim().replace(/\s+/g, ' ');
  const lower = trimmed.toLowerCase();
  if (NO_BRAND.has(lower) || STORE_NAMES.has(lower)) return undefined;
  return CANONICAL[brandKey(trimmed)] ?? trimmed;
}
