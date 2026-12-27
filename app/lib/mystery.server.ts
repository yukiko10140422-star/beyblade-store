/**
 * The mystery discount draw (server only). One draw per email: a customer who
 * already has a `mystery:*` tag gets their earlier result back, never a new
 * draw. Write order matters for Shopify Flow ("Customer tags added"):
 * discount code → customer metafields → tag `mystery:<result>` LAST, so the
 * Flow email always finds vault.mystery_code filled in.
 *
 * Tags written: mystery:10 / 8 / 5 / 3 / 2 / 1 (a code), mystery:none (no
 * prize), mystery:returning (has ordered before — no code, rules say first
 * order only).
 */
import {adminGraphql, type AdminCtx, type UserError} from '~/lib/admin.server';
import {
  addTags,
  setCustomerMetafields,
  type SignupCustomer,
} from '~/lib/newsletter.server';
import {
  MYSTERY_CODE_RULES,
  drawPrize,
  makeCode,
  secureRandom,
  type MysteryPrize,
} from '~/lib/mystery-odds';

export interface MysteryOutcome {
  status: 'won' | 'none' | 'returning' | 'already' | 'error';
  percent: number;
  code: string | null;
  expiresAt: string | null;
}

export function existingOutcome(
  c: SignupCustomer,
  demo = false,
): MysteryOutcome | null {
  const tag = c.tags.find((t) => t.startsWith(demo ? 'mystery-demo:' : 'mystery:'));
  if (!tag) return null;
  const expired =
    !c.mysteryExpiresAt || Date.parse(c.mysteryExpiresAt) < Date.now();
  const hasCode = Boolean(c.mysteryCode) && !expired;
  return {
    status: 'already',
    percent: hasCode ? (c.mysteryPercent ?? 0) : 0,
    code: hasCode ? c.mysteryCode : null,
    expiresAt: hasCode ? c.mysteryExpiresAt : null,
  };
}

let eligibleCollectionId: string | null = null;

async function eligibleCollection(ctx: AdminCtx): Promise<string | null> {
  if (eligibleCollectionId) return eligibleCollectionId;
  const d = await adminGraphql<{collectionByHandle: {id: string} | null}>(
    ctx,
    `query MysteryCollection($h: String!) { collectionByHandle(handle: $h) { id } }`,
    {h: MYSTERY_CODE_RULES.eligibleCollectionHandle},
  );
  eligibleCollectionId = d.collectionByHandle?.id ?? null;
  return eligibleCollectionId;
}

async function createCode(
  ctx: AdminCtx,
  customerId: string,
  percent: MysteryPrize,
  prefix: string,
  storeName: string,
): Promise<{code: string; expiresAt: string} | null> {
  const collectionId = await eligibleCollection(ctx);
  // Without the eligible collection the code would hit pre-orders and sale
  // items too — refuse rather than over-discount.
  if (!collectionId) {
    console.error('Mystery: eligible collection not found');
    return null;
  }
  const startsAt = new Date();
  const expiresAt = new Date(
    startsAt.getTime() + MYSTERY_CODE_RULES.expiryDays * 86_400_000,
  ).toISOString();
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = makeCode(prefix);
    const d = await adminGraphql<{
      discountCodeBasicCreate: {
        codeDiscountNode: {id: string} | null;
        userErrors: UserError[];
      };
    }>(
      ctx,
      `mutation MysteryCode($b: DiscountCodeBasicInput!) {
        discountCodeBasicCreate(basicCodeDiscount: $b) {
          codeDiscountNode { id }
          userErrors { field message }
        }
      }`,
      {
        b: {
          title: `Mystery ${percent}% signup (${storeName}) ${code}`,
          code,
          startsAt: startsAt.toISOString(),
          endsAt: expiresAt,
          context: {customers: {add: [customerId]}},
          customerGets: {
            value: {percentage: percent / 100},
            items: {collections: {add: [collectionId]}},
          },
          minimumRequirement: {
            subtotal: {greaterThanOrEqualToSubtotal: MYSTERY_CODE_RULES.minSubtotal},
          },
          usageLimit: 1,
          appliesOncePerCustomer: true,
          combinesWith: {
            orderDiscounts: false,
            productDiscounts: false,
            shippingDiscounts: false,
          },
        },
      },
    );
    const r = d.discountCodeBasicCreate;
    if (r.codeDiscountNode) return {code, expiresAt};
    // A clash on the random code → try another; anything else → stop.
    if (!r.userErrors.some((e) => /code/i.test((e.field ?? []).join('.')) && /taken|unique|exists/i.test(e.message))) {
      console.error('Mystery discountCodeBasicCreate:', JSON.stringify(r.userErrors));
      return null;
    }
  }
  return null;
}

export async function runMysteryDraw(
  ctx: AdminCtx,
  customer: SignupCustomer,
  opts: {prefix: string; storeName: string; demo?: boolean},
): Promise<MysteryOutcome> {
  const earlier = existingOutcome(customer, opts.demo);
  if (earlier) return earlier;

  if (opts.demo) {
    // Preview trial: same odds, no discount in Shopify, no Flow tag.
    const p = drawPrize(secureRandom());
    await addTags(ctx, customer.id, [`mystery-demo:${p === 0 ? 'none' : p}`]);
    return p === 0
      ? {status: 'none', percent: 0, code: null, expiresAt: null}
      : {
          status: 'won',
          percent: p,
          code: makeCode('DEMO'),
          expiresAt: new Date(Date.now() + MYSTERY_CODE_RULES.expiryDays * 86_400_000).toISOString(),
        };
  }

  if (customer.numberOfOrders > 0) {
    await addTags(ctx, customer.id, ['mystery:returning']);
    return {status: 'returning', percent: 0, code: null, expiresAt: null};
  }

  const percent = drawPrize(secureRandom());
  if (percent === 0) {
    await setCustomerMetafields(ctx, customer.id, [
      {key: 'mystery_percent', type: 'number_integer', value: '0'},
    ]);
    await addTags(ctx, customer.id, ['mystery:none']);
    return {status: 'none', percent: 0, code: null, expiresAt: null};
  }

  const made = await createCode(ctx, customer.id, percent, opts.prefix, opts.storeName);
  if (!made) return {status: 'error', percent: 0, code: null, expiresAt: null};

  const mfErrors = await setCustomerMetafields(ctx, customer.id, [
    {key: 'mystery_code', type: 'single_line_text_field', value: made.code},
    {key: 'mystery_percent', type: 'number_integer', value: String(percent)},
    {key: 'mystery_expires_at', type: 'date_time', value: made.expiresAt},
  ]);
  if (mfErrors.length) console.error('Mystery metafieldsSet:', JSON.stringify(mfErrors));
  const tagErrors = await addTags(ctx, customer.id, [`mystery:${percent}`]);
  if (tagErrors.length) console.error('Mystery tagsAdd:', JSON.stringify(tagErrors));
  return {status: 'won', percent, code: made.code, expiresAt: made.expiresAt};
}
