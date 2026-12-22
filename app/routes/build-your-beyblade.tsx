import {useEffect, useMemo, useState} from 'react';
import {data, Link, useFetcher, useLoaderData} from 'react-router';
import {Image} from '@shopify/hydrogen';
import type {Route} from './+types/build-your-beyblade';
import {useAside} from '~/components/Aside';
import {Breadcrumbs} from '~/components/Breadcrumbs';
import {detectedCountry} from '~/lib/buyer-country';
import {SITE_URL} from '~/lib/constants';
import {keepOwnLines} from '~/lib/own-lines';
import {
  PARTS_DISCOUNT,
  PARTS_DISCOUNT_LINE,
  freeStandardTo,
} from '~/lib/shipping';
import {PARTS_BUILDER, SITE, isOwnProduct, type PartKey} from '~/lib/site';
import {filterParts, partOptionUrl} from '~/lib/part-filter';

/**
 * Build your Beyblade X (owner decision 2026-12-09, ops journal #2617):
 * pick one Blade, one Ratchet and one Bit, choose how many sets, and the
 * three variants go into the cart together in ONE cartLinesAdd, each line
 * with the same `_set_id` attribute. The three products are read by handle
 * one at a time and must be Spin's own (isOwnProduct).
 */

const MAX_SETS = 10;

export const meta: Route.MetaFunction = () => {
  const title = `${PARTS_BUILDER.title}: pick a Blade, Ratchet and Bit | ${SITE.name}`;
  const description =
    'Build a Takara Tomy Beyblade X from single parts: pick one blade, one ratchet and one bit, new and unused, taken from retail sets. Ships from Japan.';
  const url = `${SITE_URL}${PARTS_BUILDER.path}`;
  return [
    {title},
    {name: 'description', content: description},
    {tagName: 'link', rel: 'canonical', href: url},
    {property: 'og:title', content: title},
    {property: 'og:description', content: description},
    {property: 'og:url', content: url},
    {property: 'og:type', content: 'website'},
  ];
};

type PartVariant = {
  id: string;
  name: string;
  available: boolean;
  price: {amount: string; currencyCode: string};
  image: {
    url: string;
    altText?: string | null;
    width?: number | null;
    height?: number | null;
  } | null;
};

type Part = {
  key: PartKey;
  label: string;
  handle: string;
  productId: string;
  variants: PartVariant[];
};

async function loadParts(
  storefront: Route.LoaderArgs['context']['storefront'],
): Promise<Part[]> {
  // One product at a time by handle (a handle OR-query matches loosely and
  // returned other stores' products, 2026-12-08).
  return Promise.all(
    PARTS_BUILDER.parts.map(async (def) => {
      const {product} = await storefront.query(PART_QUERY, {
        variables: {handle: def.handle},
        cache: storefront.CacheShort(),
      });
      if (!product || !isOwnProduct(product)) {
        throw new Response(`Part product not found: ${def.handle}`, {
          status: 404,
        });
      }
      // 250 per page is the Storefront limit. The pages are read in full
      // here; a part list that does not fit one page is an error, not a
      // silently shorter menu.
      if (product.variants.pageInfo.hasNextPage) {
        throw new Error(
          `${def.handle}: more than 250 variants — the builder must page`,
        );
      }
      return {
        key: def.key,
        label: def.label,
        handle: def.handle,
        productId: product.id,
        variants: product.variants.nodes.map((v) => ({
          id: v.id,
          name: v.selectedOptions[0]?.value ?? v.title,
          available: v.availableForSale,
          price: v.price,
          image: v.image ?? null,
        })),
      };
    }),
  );
}

export async function loader({context, request}: Route.LoaderArgs) {
  const parts = await loadParts(context.storefront);
  return {parts, buyerCountry: detectedCountry(request)};
}

type ActionResult =
  | {ok: true; sets: number; message: string}
  | {ok: false; message: string};

export async function action({context, request}: Route.ActionArgs) {
  const {cart, storefront} = context;
  const form = await request.formData();
  const sets = Number(form.get('sets'));
  if (!Number.isInteger(sets) || sets < 1 || sets > MAX_SETS) {
    return data<ActionResult>(
      {ok: false, message: 'Choose 1 to 10 sets.'},
      {status: 400},
    );
  }
  // Each chosen variant must be an available variant of ITS part product.
  const parts = await loadParts(storefront);
  const chosen: string[] = [];
  for (const part of parts) {
    const id = String(form.get(part.key) ?? '');
    const v = part.variants.find((x) => x.id === id);
    if (!v) {
      return data<ActionResult>(
        {ok: false, message: `Choose a ${part.label}.`},
        {status: 400},
      );
    }
    if (!v.available) {
      return data<ActionResult>(
        {
          ok: false,
          message: `${v.name} is sold out. Choose another ${part.label}.`,
        },
        {status: 409},
      );
    }
    chosen.push(id);
  }
  const setId = crypto.randomUUID();
  const attributes = [{key: PARTS_BUILDER.setAttribute, value: setId}];
  const lines = await keepOwnLines(
    storefront,
    chosen.map((merchandiseId) => ({
      merchandiseId,
      quantity: sets,
      attributes,
    })),
  );
  if (lines.length !== 3) {
    return data<ActionResult>(
      {ok: false, message: 'These parts cannot be added here.'},
      {status: 400},
    );
  }
  // ONE cartLinesAdd for the three parts.
  const added = await cart.addLines(lines);
  let result = added;
  const setLines = (added.cart?.lines?.nodes ?? []).filter((l) =>
    l.attributes?.some(
      (a) => a.key === PARTS_BUILDER.setAttribute && a.value === setId,
    ),
  );
  // Shopify lowers a line to the stock it has (warning, not error). A set
  // must stay whole: same number of each part, or nothing.
  const qtyOf = (id: string) =>
    setLines
      .filter((l) => l.merchandise.id === id)
      .reduce((n, l) => n + l.quantity, 0);
  const got = chosen.map(qtyOf);
  const whole = Math.min(...got);
  let response: ActionResult;
  if (got.every((q) => q === sets)) {
    response = {
      ok: true,
      sets,
      message: `${sets} set${sets > 1 ? 's' : ''} added to your cart.`,
    };
  } else if (whole >= 1) {
    result = await cart.updateLines(
      setLines.map((l) => ({id: l.id, quantity: whole})),
    );
    response = {
      ok: true,
      sets: whole,
      message: `Only ${whole} set${whole > 1 ? 's' : ''} of these parts ${whole > 1 ? 'are' : 'is'} in stock. ${whole} added to your cart.`,
    };
  } else {
    if (setLines.length) {
      result = await cart.removeLines(setLines.map((l) => l.id));
    }
    response = {
      ok: false,
      message: 'One of these parts just sold out. Nothing was added.',
    };
  }
  const cartId = result.cart?.id ?? added.cart?.id;
  const headers = cartId ? cart.setCartId(cartId) : new Headers();
  return data<ActionResult>(response, {
    status: response.ok ? 200 : 409,
    headers,
  });
}

function formatMoney(amount: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currencyCode}`;
  }
}

export default function BuildYourBeyblade() {
  const {parts, buyerCountry} = useLoaderData<typeof loader>();
  const fetcher = useFetcher<ActionResult>();
  const {open} = useAside();
  const [picked, setPicked] = useState<Partial<Record<PartKey, string>>>({});
  const [sets, setSets] = useState(1);

  const chosen = parts.map((p) => ({
    part: p,
    variant: p.variants.find((v) => v.id === picked[p.key] && v.available),
  }));
  const complete = chosen.every((c) => c.variant);
  const currency = parts[0]?.variants[0]?.price.currencyCode ?? 'USD';
  const setPrice = chosen.reduce(
    (n, c) => n + (c.variant ? Number(c.variant.price.amount) : 0),
    0,
  );
  const busy = fetcher.state !== 'idle';

  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data?.ok) open('cart');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-16 md:px-10">
      <Breadcrumbs
        className="pb-4 pt-[18px] md:pb-5"
        items={[{label: 'Home', href: '/'}, {label: PARTS_BUILDER.title}]}
      />
      <h1 className="m-0 text-[25px] font-bold leading-tight text-chrome-200 md:text-[34px]">
        {PARTS_BUILDER.title}
      </h1>
      <p className="mt-2 max-w-[44em] text-[14px] md:text-[16px]">
        Pick one Blade, one Ratchet and one Bit. Each part is a Takara Tomy
        Beyblade X part (Japanese release), new and unused, taken out of a
        retail set, with no box. The code in brackets, like [CX-20], is the set
        the part comes from.
      </p>
      <ShippingNote country={buyerCountry} />

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-10 lg:col-span-8">
          {parts.map((part, i) => (
            <PartPicker
              key={part.key}
              step={i + 1}
              part={part}
              selectedId={picked[part.key]}
              onPick={(id) => setPicked((prev) => ({...prev, [part.key]: id}))}
            />
          ))}
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-4 flex flex-col gap-4 rounded-[4px] border border-vault-700 bg-white p-4">
            <h2 className="m-0 text-lg font-bold text-chrome-200">Your set</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {chosen.map(({part, variant}) => (
                <li
                  key={part.key}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span>
                    <span className="text-chrome-400">{part.label}: </span>
                    <span className="font-semibold text-chrome-200">
                      {variant ? variant.name : 'not chosen'}
                    </span>
                  </span>
                  {variant && (
                    <span className="shrink-0">
                      {formatMoney(
                        Number(variant.price.amount),
                        variant.price.currencyCode,
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="text-chrome-400">Sets</span>
              <select
                name="sets-select"
                value={sets}
                onChange={(e) => setSets(Number(e.target.value))}
                className="rounded-[4px] border border-vault-700 bg-white px-2 py-1"
              >
                {Array.from({length: MAX_SETS}, (_, n) => n + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-baseline justify-between border-t border-vault-700 pt-3">
              <span className="text-sm text-chrome-400">Total</span>
              <span
                className="text-xl font-bold text-chrome-200"
                data-builder-total
              >
                {complete ? formatMoney(setPrice * sets, currency) : '-'}
              </span>
            </div>
            {complete && PARTS_DISCOUNT.live && (
              <p className="m-0 text-right text-sm font-semibold text-holo-500">
                About{' '}
                {formatMoney(
                  (setPrice * sets * (100 - PARTS_DISCOUNT.percent)) / 100,
                  currency,
                )}{' '}
                with the {PARTS_DISCOUNT.percent}% set discount (applied in the
                cart)
              </p>
            )}
            <fetcher.Form method="post" action={PARTS_BUILDER.path}>
              {chosen.map(({part, variant}) => (
                <input
                  key={part.key}
                  type="hidden"
                  name={part.key}
                  value={variant?.id ?? ''}
                />
              ))}
              <input type="hidden" name="sets" value={sets} />
              <button
                type="submit"
                disabled={!complete || busy}
                className="flex h-[46px] w-full items-center justify-center rounded-[4px] bg-holo-500 px-[22px] text-[15px] font-semibold text-white hover:bg-holo-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy
                  ? 'Adding…'
                  : complete
                    ? `Add ${sets} set${sets > 1 ? 's' : ''} to cart`
                    : 'Choose a Blade, Ratchet and Bit'}
              </button>
            </fetcher.Form>
            {fetcher.data && (
              <p
                role="status"
                className={
                  fetcher.data.ok
                    ? 'm-0 text-sm text-chrome-200'
                    : 'm-0 text-sm font-semibold text-red-700'
                }
              >
                {fetcher.data.message}
              </p>
            )}
            <p className="m-0 text-xs text-chrome-400">
              Not included: launcher, stadium.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

/**
 * Offer lines: "Free shipping" only where checkout is free at every weight
 * (FREE_STANDARD_COUNTRIES, country known); the multi-buy discount while the
 * Shopify automatic discount is live (PARTS_DISCOUNT.live).
 */
function ShippingNote({country}: {country: string | null}) {
  const freeTo = freeStandardTo(country);
  return (
    <div
      className="mt-3 flex flex-col gap-1 rounded-[4px] border border-vault-700 bg-white px-3 py-2 text-sm font-semibold text-chrome-200"
      data-parts-offer
    >
      {freeTo ? (
        <span>Free shipping to {freeTo}</span>
      ) : (
        <span className="font-normal text-chrome-400">
          Shipping for your country is shown at checkout.
        </span>
      )}
      {PARTS_DISCOUNT.live && (
        <span className="text-holo-500">{PARTS_DISCOUNT_LINE}</span>
      )}
    </div>
  );
}

function PartPicker({
  step,
  part,
  selectedId,
  onPick,
}: {
  step: number;
  part: Part;
  selectedId?: string;
  onPick: (id: string) => void;
}) {
  const [filter, setFilter] = useState('');
  // "bx35" / "BX 35" find "[BX-35]"; in stock first (2026-12-23 parts item 2).
  const sorted = useMemo(
    () => filterParts(part.variants, filter),
    [part.variants, filter],
  );
  const picked = part.variants.find((v) => v.id === selectedId);
  const inStock = part.variants.filter((v) => v.available).length;
  return (
    <section aria-labelledby={`step-${part.key}`} data-part={part.key}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2
          id={`step-${part.key}`}
          className="m-0 text-lg font-bold text-chrome-200 md:text-[22px]"
        >
          Step {step}: Choose a {part.label}{' '}
          <span className="text-sm font-normal text-chrome-400">
            ({inStock} in stock)
          </span>
        </h2>
        <div className="flex items-center gap-3 text-sm">
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={`Find a ${part.label.toLowerCase()}`}
            aria-label={`Find a ${part.label.toLowerCase()}`}
            className="w-44 rounded-[4px] border border-vault-700 bg-white px-2 py-1"
          />
          {/* Opens the product page with the picked part chosen (2026-12-23 parts item 1). */}
          <Link
            to={
              picked
                ? partOptionUrl(part.handle, part.label, picked.name)
                : `/products/${part.handle}`
            }
            className="text-holo-500 hover:underline"
          >
            Product page
          </Link>
        </div>
      </div>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 md:grid-cols-4">
        {sorted.map((v) => {
          const selected = v.id === selectedId;
          return (
            <li key={v.id}>
              <button
                type="button"
                disabled={!v.available}
                aria-pressed={selected}
                onClick={() => onPick(v.id)}
                data-variant={v.id}
                className={
                  'flex h-full w-full flex-col gap-1 rounded-[4px] border bg-white p-2 text-left text-[13px] ' +
                  (selected
                    ? 'border-holo-500 ring-2 ring-holo-500'
                    : 'border-vault-700 hover:border-holo-500') +
                  (v.available ? '' : ' cursor-not-allowed opacity-50')
                }
              >
                {v.image ? (
                  <Image
                    data={v.image}
                    alt={v.image.altText ?? v.name}
                    aspectRatio="1/1"
                    sizes="(min-width: 768px) 180px, 45vw"
                    loading="lazy"
                    className="w-full object-contain"
                  />
                ) : (
                  <span className="block aspect-square w-full bg-vault-900" />
                )}
                <span className="font-semibold text-chrome-200">{v.name}</span>
                <span>
                  {v.available
                    ? formatMoney(Number(v.price.amount), v.price.currencyCode)
                    : 'Sold out'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {!sorted.length && (
        <p className="text-sm text-chrome-400">
          No {part.label.toLowerCase()} matches.
        </p>
      )}
    </section>
  );
}

const PART_QUERY = `#graphql
  query BuilderPart(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      id
      handle
      tags
      variants(first: 250) {
        pageInfo {
          hasNextPage
        }
        nodes {
          id
          title
          availableForSale
          selectedOptions {
            name
            value
          }
          price {
            amount
            currencyCode
          }
          image {
            url
            altText
            width
            height
          }
        }
      }
    }
  }
` as const;
