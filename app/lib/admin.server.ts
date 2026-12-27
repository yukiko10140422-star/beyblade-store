/**
 * Minimal Admin GraphQL client for the signup / contact routes (server only;
 * the token never reaches the browser). Needs the Oxygen env var
 * PRIVATE_NEWSLETTER_ADMIN_TOKEN — routes answer 503 and write nothing
 * without it. No `#graphql` tag on these strings: codegen would check them
 * against the Storefront schema (lesson 2026-12-08).
 */
const ADMIN_API_VERSION = '2026-01';

export interface AdminCtx {
  shopDomain: string;
  token: string;
}

export interface UserError {
  field?: string[] | null;
  message: string;
}

export function adminCtx(env: unknown): AdminCtx | null {
  const e = env as {
    PRIVATE_NEWSLETTER_ADMIN_TOKEN?: string;
    PUBLIC_STORE_DOMAIN?: string;
  };
  if (!e.PRIVATE_NEWSLETTER_ADMIN_TOKEN || !e.PUBLIC_STORE_DOMAIN) return null;
  return {shopDomain: e.PUBLIC_STORE_DOMAIN, token: e.PRIVATE_NEWSLETTER_ADMIN_TOKEN};
}

export async function adminGraphql<T>(
  ctx: AdminCtx,
  query: string,
  variables: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(
    `https://${ctx.shopDomain}/admin/api/${ADMIN_API_VERSION}/graphql.json`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': ctx.token,
      },
      body: JSON.stringify({query, variables}),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!res.ok) throw new Error(`Admin API HTTP ${res.status}`);
  const json = (await res.json()) as {data?: T; errors?: unknown};
  if (json.errors || !json.data) {
    throw new Error(`Admin API errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}
