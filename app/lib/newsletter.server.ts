/**
 * Email signup → Shopify customer with email-marketing consent (Admin API).
 * The store uses new customer accounts, so the Storefront customerCreate
 * (legacy accounts, needs a password) cannot record consent for people who
 * already exist (lesson 2026-12-08). Flow:
 *  1. customerByIdentifier (exact email match, no search-index lag)
 *  2. none → customerCreate SUBSCRIBED / SINGLE_OPT_IN + tags
 *  3. exists, not subscribed → customerEmailMarketingConsentUpdate + tags
 *  4. exists, subscribed → tags only
 * Tags: `newsletter`, `signup:<store>`. The first store also goes to the
 * customer metafield vault.signup_store (kept if already set).
 */
import {adminGraphql, type AdminCtx, type UserError} from '~/lib/admin.server';

export const NEWSLETTER_TAG = 'newsletter';

export interface SignupCustomer {
  id: string;
  tags: string[];
  numberOfOrders: number;
  marketingState: string | null;
  signupStore: string | null;
  mysteryCode: string | null;
  mysteryPercent: number | null;
  mysteryExpiresAt: string | null;
}

export interface SignupResult {
  ok: boolean;
  /** subscribed now (new or re-subscribed) vs. was already subscribed */
  state: 'new' | 'resubscribed' | 'already' | 'error';
  customer: SignupCustomer | null;
}

interface RawCustomer {
  id: string;
  tags: string[];
  numberOfOrders: string | number;
  defaultEmailAddress: {marketingState: string} | null;
  signupStore: {value: string} | null;
  mysteryCode: {value: string} | null;
  mysteryPercent: {value: string} | null;
  mysteryExpiresAt: {value: string} | null;
}

function toCustomer(c: RawCustomer): SignupCustomer {
  return {
    id: c.id,
    tags: c.tags,
    numberOfOrders: Number(c.numberOfOrders) || 0,
    marketingState: c.defaultEmailAddress?.marketingState ?? null,
    signupStore: c.signupStore?.value ?? null,
    mysteryCode: c.mysteryCode?.value ?? null,
    mysteryPercent: c.mysteryPercent ? Number(c.mysteryPercent.value) : null,
    mysteryExpiresAt: c.mysteryExpiresAt?.value ?? null,
  };
}

const CUSTOMER_FIELDS = `
  id
  tags
  numberOfOrders
  defaultEmailAddress { marketingState }
  signupStore: metafield(namespace: "vault", key: "signup_store") { value }
  mysteryCode: metafield(namespace: "vault", key: "mystery_code") { value }
  mysteryPercent: metafield(namespace: "vault", key: "mystery_percent") { value }
  mysteryExpiresAt: metafield(namespace: "vault", key: "mystery_expires_at") { value }
`;

export async function findCustomer(
  ctx: AdminCtx,
  email: string,
): Promise<SignupCustomer | null> {
  const d = await adminGraphql<{customerByIdentifier: RawCustomer | null}>(
    ctx,
    `query SignupCustomer($email: String!) {
      customerByIdentifier(identifier: {emailAddress: $email}) { ${CUSTOMER_FIELDS} }
    }`,
    {email},
  );
  return d.customerByIdentifier ? toCustomer(d.customerByIdentifier) : null;
}

export async function addTags(
  ctx: AdminCtx,
  id: string,
  tags: string[],
): Promise<UserError[]> {
  if (!tags.length) return [];
  const d = await adminGraphql<{tagsAdd: {userErrors: UserError[]}}>(
    ctx,
    `mutation SignupTagsAdd($id: ID!, $tags: [String!]!) {
      tagsAdd(id: $id, tags: $tags) { userErrors { field message } }
    }`,
    {id, tags},
  );
  return d.tagsAdd.userErrors;
}

export async function setCustomerMetafields(
  ctx: AdminCtx,
  id: string,
  fields: Array<{key: string; type: string; value: string}>,
): Promise<UserError[]> {
  if (!fields.length) return [];
  const d = await adminGraphql<{metafieldsSet: {userErrors: UserError[]}}>(
    ctx,
    `mutation SignupMetafields($m: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $m) { userErrors { field message } }
    }`,
    {m: fields.map((f) => ({ownerId: id, namespace: 'vault', ...f}))},
  );
  return d.metafieldsSet.userErrors;
}

function logErrors(where: string, errors: UserError[]) {
  console.error(`Signup ${where} userErrors:`, JSON.stringify(errors));
}

/**
 * Records consent and the store tag. Does not touch mystery fields.
 */
export async function subscribeEmail(
  ctx: AdminCtx,
  email: string,
  store: string,
): Promise<SignupResult> {
  const storeTag = `signup:${store}`;
  let customer = await findCustomer(ctx, email);
  let state: SignupResult['state'];

  if (!customer) {
    const d = await adminGraphql<{
      customerCreate: {customer: RawCustomer | null; userErrors: UserError[]};
    }>(
      ctx,
      `mutation SignupCustomerCreate($input: CustomerInput!) {
        customerCreate(input: $input) { customer { ${CUSTOMER_FIELDS} } userErrors { field message } }
      }`,
      {
        input: {
          email,
          tags: [NEWSLETTER_TAG, storeTag],
          emailMarketingConsent: {
            marketingState: 'SUBSCRIBED',
            marketingOptInLevel: 'SINGLE_OPT_IN',
          },
          metafields: [
            {namespace: 'vault', key: 'signup_store', type: 'single_line_text_field', value: store},
          ],
        },
      },
    );
    const errors = d.customerCreate.userErrors;
    if (!errors.length && d.customerCreate.customer) {
      return {ok: true, state: 'new', customer: toCustomer(d.customerCreate.customer)};
    }
    // Created by a parallel request between lookup and create → update path.
    if (!errors.some((e) => /taken/i.test(e.message))) {
      logErrors('customerCreate', errors);
      return {ok: false, state: 'error', customer: null};
    }
    customer = await findCustomer(ctx, email);
    if (!customer) return {ok: false, state: 'error', customer: null};
  }

  const c: SignupCustomer = customer;
  if (c.marketingState === 'SUBSCRIBED') {
    state = 'already';
  } else {
    const d = await adminGraphql<{
      customerEmailMarketingConsentUpdate: {userErrors: UserError[]};
    }>(
      ctx,
      `mutation SignupConsentUpdate($input: CustomerEmailMarketingConsentUpdateInput!) {
        customerEmailMarketingConsentUpdate(input: $input) { userErrors { field message } }
      }`,
      {
        input: {
          customerId: c.id,
          emailMarketingConsent: {
            marketingState: 'SUBSCRIBED',
            marketingOptInLevel: 'SINGLE_OPT_IN',
          },
        },
      },
    );
    const errors = d.customerEmailMarketingConsentUpdate.userErrors;
    if (errors.length) {
      logErrors('consentUpdate', errors);
      return {ok: false, state: 'error', customer: null};
    }
    state = 'resubscribed';
  }

  const missing = [NEWSLETTER_TAG, storeTag].filter((t) => !c.tags.includes(t));
  const tagErrors = await addTags(ctx, c.id, missing);
  if (tagErrors.length) logErrors('tagsAdd', tagErrors);
  if (!c.signupStore) {
    const mfErrors = await setCustomerMetafields(ctx, c.id, [
      {key: 'signup_store', type: 'single_line_text_field', value: store},
    ]);
    if (mfErrors.length) logErrors('metafieldsSet', mfErrors);
  }
  return {
    ok: true,
    state,
    customer: {...c, tags: [...c.tags, ...missing]},
  };
}
