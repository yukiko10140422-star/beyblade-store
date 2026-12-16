// 使い方: node create.mjs <key> [--apply]   (key = bx00-ce | ux00-md)。既定は下見。DRAFT で作り、どのチャネルにも載せない。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRODUCTS} from './plan.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const env = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
const TOKEN = env.split(/\r?\n/).find((l) => l.startsWith('SHOPIFY_ADMIN_TOKEN=')).slice(20).trim().replace(/^"|"$/g, '');
const API = 'https://tokyo-spin-vault.myshopify.com/admin/api/2025-04/graphql.json';
async function gql(query, variables = {}) {
  const r = await fetch(API, {method: 'POST', headers: {'X-Shopify-Access-Token': TOKEN, 'Content-Type': 'application/json'}, body: JSON.stringify({query, variables})});
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}
const key = process.argv[2];
const apply = process.argv.includes('--apply');
const p = PRODUCTS.find((x) => x.key === key);
if (!p) throw new Error('key が無い: ' + key);
const tags = ['store:tokyo-spin-vault', 'beyblade', 'beyblade-x', `series-${p.series.toLowerCase()}`, `model:${p.model.toLowerCase()}`, 'single-bey', 'limited', 'pre-order', 'preorder'];
const metafields = [
  {namespace: 'custom', key: 'expected_ship_date', type: 'date', value: '2026-12-23'},
  {namespace: 'beyblade', key: 'model_number', type: 'single_line_text_field', value: p.model},
  {namespace: 'beyblade', key: 'series', type: 'single_line_text_field', value: p.series},
  {namespace: 'beyblade', key: 'kind', type: 'single_line_text_field', value: 'single-bey'},
  {namespace: 'product', key: 'identifier_source', type: 'single_line_text_field', value: '無し'},
  {namespace: 'shipping', key: 'weight_source', type: 'single_line_text_field', value: '推定 (種類別の保守値・重め、loss-proof 2026-12-09): ベイ 1 個 → 0.3kg'},
];
const input = {
  handle: p.handle, title: p.title, descriptionHtml: p.bodyHtml, vendor: 'Takara Tomy', productType: 'Action Figures',
  status: 'DRAFT', tags, seo: {title: p.seoTitle, description: p.seoDescription},
  category: 'gid://shopify/TaxonomyCategory/tg-5-1-9', metafields,
};
const exists = await gql(`query($h:String!){ productByHandle(handle:$h){ id status } }`, {h: p.handle});
if (exists.productByHandle) { console.log('既にある:', JSON.stringify(exists.productByHandle)); process.exit(1); }
console.log(JSON.stringify(input, null, 1));
if (!apply) { console.log('下見 (--apply で作る)'); process.exit(0); }
const c = await gql(`mutation($p:ProductCreateInput!){ productCreate(product:$p){ product{ id handle variants(first:1){nodes{id}} } userErrors{field message} } }`, {p: input});
if (c.productCreate.userErrors.length) throw new Error(JSON.stringify(c.productCreate.userErrors));
const prod = c.productCreate.product;
const vid = prod.variants.nodes[0].id;
const v = await gql(`mutation($pid:ID!,$v:[ProductVariantsBulkInput!]!){ productVariantsBulkUpdate(productId:$pid, variants:$v){ userErrors{field message} } }`,
  {pid: prod.id, v: [{id: vid, inventoryPolicy: 'DENY', inventoryItem: {tracked: true, requiresShipping: true, measurement: {weight: {value: 300, unit: 'GRAMS'}}}}]});
if (v.productVariantsBulkUpdate.userErrors.length) console.log('variant の警告:', JSON.stringify(v.productVariantsBulkUpdate.userErrors));
const rec = {at: new Date().toISOString(), key, id: prod.id, handle: prod.handle, admin: `https://admin.shopify.com/store/tokyo-spin-vault/products/${prod.id.split('/').pop()}`};
fs.appendFileSync(path.join(HERE, 'created.jsonl'), JSON.stringify(rec) + '\n');
console.log('作った:', JSON.stringify(rec));
