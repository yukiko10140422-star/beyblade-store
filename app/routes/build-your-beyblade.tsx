import {useEffect, useRef, useState} from 'react';
import {data, Link, useFetcher, useLoaderData} from 'react-router';
import {Image} from '@shopify/hydrogen';
import type {Route} from './+types/build-your-beyblade';
import {useAside} from '~/components/Aside';
import {Breadcrumbs} from '~/components/Breadcrumbs';
import {detectedCountry} from '~/lib/buyer-country';
import {SITE_URL} from '~/lib/constants';
import {addLinesOrNewCart} from '~/lib/cart-add';
import {keepOwnLines} from '~/lib/own-lines';
import {
  PARTS_DISCOUNT,
  PARTS_DISCOUNT_LINE,
  freeStandardTo,
} from '~/lib/shipping';
import {PARTS_BUILDER, SITE, isOwnProduct, type PartKey} from '~/lib/site';
import {nextStep} from '~/lib/builder-steps';
import {
  neededParts,
  partFits,
  setProblem,
  settleParts,
  stepNote,
  type PartNames,
} from '~/lib/part-fit';
import {filterParts, partOptionUrl} from '~/lib/part-filter';
import {settleSet, type SetPart} from '~/lib/set-cart';

/**
 * Build your Beyblade X (owner decision 2026-12-09, ops journal #2617):
 * pick one Blade, one Ratchet and one Bit, choose how many sets, and the
 * three variants go into the cart together in ONE cartLinesAdd, each line
 * with the same `_set_id` attribute. The three products are read by handle
 * one at a time and must be Spin's own (isOwnProduct).
 */

const MAX_SETS = 10;
/** Parts shown per step before "Show all" (the list has up to 131). */
const FIRST_PARTS = 24;
const FORM_ID = 'builder-form';
/** Lines read back after an add (the Storefront limit for one page). */
const MAX_CART_LINES = 250;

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
  const names: PartNames = Object.fromEntries(
    parts.map((part) => [
      part.key,
      part.variants.find((x) => x.id === form.get(part.key))?.name ?? null,
    ]),
  );
  // Parts that cannot be put together are never added (~/lib/part-fit).
  const problem = setProblem(names);
  if (problem) {
    return data<ActionResult>({ok: false, message: problem}, {status: 409});
  }
  const needs = neededParts(names);
  const picked: SetPart[] = [];
  for (const part of parts) {
    const id = String(form.get(part.key) ?? '');
    const v = part.variants.find((x) => x.id === id);
    if (!v && !needs.includes(part.key)) continue;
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
    picked.push({id, name: v.name, label: part.label});
  }
  const setId = crypto.randomUUID();
  const attributes = [{key: PARTS_BUILDER.setAttribute, value: setId}];
  const lines = await keepOwnLines(
    storefront,
    picked.map((p) => ({
      merchandiseId: p.id,
      quantity: sets,
      attributes,
    })),
  );
  if (lines.length !== needs.length) {
    return data<ActionResult>(
      {ok: false, message: 'These parts cannot be added here.'},
      {status: 400},
    );
  }
  // ONE cartLinesAdd for the three parts. Its answer has no lines in it, so
  // the cart is read back: what is in the cart decides the message.
  const added = await addLinesOrNewCart(cart, lines);
  const cartId = added.cart?.id;
  const headers = cartId ? cart.setCartId(cartId) : new Headers();
  const now = cartId ? await cart.get({numCartLines: MAX_CART_LINES}) : null;
  if (!now) {
    return data<ActionResult>(
      {
        ok: false,
        message:
          'We could not confirm this set. Please check your cart before you try again.',
      },
      {status: 502, headers},
    );
  }
  const outcome = settleSet({
    lines: now.lines.nodes.map((l) => ({
      id: l.id,
      quantity: l.quantity,
      merchandiseId: l.merchandise.id,
      setId: l.attributes.find((a) => a.key === PARTS_BUILDER.setAttribute)
        ?.value,
    })),
    setId,
    parts: picked,
    sets,
  });
  // Shopify lowers a line to the stock it has (warning, not error), down to
  // 0. A set must stay whole: same number of each part, or nothing.
  if (outcome.update.length) await cart.updateLines(outcome.update);
  if (outcome.remove.length) await cart.removeLines(outcome.remove);
  return data<ActionResult>(
    outcome.ok
      ? {ok: true, sets: outcome.sets, message: outcome.message}
      : {ok: false, message: outcome.message},
    {status: outcome.ok ? 200 : 409, headers},
  );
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
  // One step at a time (owner 2026-12-26): choosing a part opens the next one.
  const [step, setStep] = useState(0);
  const [moved, setMoved] = useState(0);
  const stepsRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLElement>(null);
  // A choice that took an earlier part out of the set says so.
  const [notice, setNotice] = useState<string | null>(null);

  const namesOf = (ids: Partial<Record<PartKey, string>>): PartNames =>
    Object.fromEntries(
      parts.map((p) => [
        p.key,
        p.variants.find((v) => v.id === ids[p.key])?.name ?? null,
      ]),
    );
  const names = namesOf(picked);
  // Two parts when the Blade or the Bit has its own Ratchet.
  const needs = neededParts(names);
  const chosen = parts.map((p) => ({
    part: p,
    needed: needs.includes(p.key),
    variant: p.variants.find((v) => v.id === picked[p.key] && v.available),
  }));
  const complete = chosen.every((c) => c.variant || !c.needed);
  const currency = parts[0]?.variants[0]?.price.currencyCode ?? 'USD';
  const setPrice = chosen.reduce(
    (n, c) => n + (c.variant ? Number(c.variant.price.amount) : 0),
    0,
  );
  const busy = fetcher.state !== 'idle';
  const count = chosen.filter((c) => c.variant).length;
  const next = chosen.find((c) => !c.variant && c.needed)?.part ?? null;
  // Where the last action leads: a step, or the finished set.
  const [target, setTarget] = useState<'step' | 'set'>('step');

  const goTo = (i: number) => {
    setStep(i);
    setTarget('step');
    setMoved((n) => n + 1);
  };
  const pick = (i: number, id: string) => {
    const asked = {...picked, [parts[i].key]: id};
    const settled = settleParts(namesOf(asked), parts[i].key);
    const now = Object.fromEntries(
      Object.entries(asked).filter(
        ([key]) => !settled.drop.includes(key as PartKey),
      ),
    ) as typeof picked;
    setPicked(now);
    setNotice(settled.notice);
    const nowNeeds = neededParts(namesOf(now));
    const to = nextStep(
      parts.map((p) => Boolean(now[p.key]) || !nowNeeds.includes(p.key)),
      i,
    );
    if (to === null) {
      setTarget('set');
      setMoved((n) => n + 1);
    } else {
      goTo(to);
    }
  };

  // After a step change (never on the first render): bring the new step, or
  // the finished set, to the top and move the keyboard focus there.
  useEffect(() => {
    if (!moved) return;
    const el =
      target === 'set'
        ? setRef.current
        : stepsRef.current?.querySelector<HTMLElement>('section:not([hidden])');
    if (!el) return;
    el.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
    el.focus({preventScroll: true});
  }, [moved, target]);

  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data?.ok) open('cart');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-28 md:px-10 lg:pb-16">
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
        <div ref={stepsRef} className="lg:col-span-8">
          <ol
            aria-label="Steps"
            className="m-0 mb-5 grid list-none grid-cols-3 gap-2 p-0"
          >
            {chosen.map(({part, variant, needed}, i) => (
              <li key={part.key}>
                <button
                  type="button"
                  aria-current={i === step ? 'step' : undefined}
                  onClick={() => goTo(i)}
                  data-step={part.key}
                  className={
                    'flex h-full min-h-[56px] w-full flex-col justify-center rounded-[4px] border bg-white px-2.5 py-1.5 text-left ' +
                    (i === step
                      ? 'border-holo-500 ring-2 ring-holo-500'
                      : 'border-vault-700 hover:border-holo-500')
                  }
                >
                  <span className="text-[14px] font-semibold text-chrome-200">
                    {i + 1}. {part.label}
                  </span>
                  <span className="line-clamp-1 text-[13px] text-chrome-400">
                    {variant
                      ? variant.name
                      : needed
                        ? 'Not chosen'
                        : 'Built in'}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {notice && (
            <p
              role="status"
              data-fit-notice
              className="mb-4 mt-0 rounded-[4px] border border-[#8F897D] bg-white px-3 py-2 text-[15px] font-semibold text-chrome-200"
            >
              {notice}
            </p>
          )}
          {parts.map((part, i) => (
            <PartPicker
              key={part.key}
              step={i + 1}
              active={i === step}
              part={part}
              fits={(name) => partFits(part.key, name, names)}
              needed={needs.includes(part.key)}
              note={stepNote(part.key, names)}
              selectedId={picked[part.key]}
              onPick={(id) => pick(i, id)}
            />
          ))}
        </div>

        <aside
          ref={setRef}
          tabIndex={-1}
          aria-label="Your set"
          className="scroll-mt-20 outline-none md:scroll-mt-24 lg:col-span-4"
        >
          <div className="flex flex-col gap-4 rounded-[4px] border border-vault-700 bg-white p-4 lg:sticky lg:top-24">
            <h2 className="m-0 text-lg font-bold text-chrome-200">Your set</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {chosen.map(({part, variant, needed}) => (
                <li
                  key={part.key}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span>
                    <span className="text-chrome-400">{part.label}: </span>
                    <span className="font-semibold text-chrome-200">
                      {variant
                        ? variant.name
                        : needed
                          ? 'not chosen'
                          : 'built in, not needed'}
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
            {complete &&
              PARTS_DISCOUNT.live &&
              // The offer counts single parts: a two-part set alone has too few.
              needs.length * sets >= PARTS_DISCOUNT.minQuantity && (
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
            <fetcher.Form
              id={FORM_ID}
              method="post"
              action={PARTS_BUILDER.path}
            >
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
                    : needs.length === 2
                      ? 'Choose a Blade and a Bit'
                      : 'Choose a Blade, Ratchet and Bit'}
              </button>
            </fetcher.Form>
            {fetcher.data && !busy && (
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

      {/* Phones: where you are and the next action, always in reach. */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-vault-700 bg-white lg:hidden"
        role="region"
        aria-label="Your set so far"
        data-builder-bar
      >
        <div className="flex items-center gap-3 px-4 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5">
          <p className="m-0 min-w-0 flex-1 text-sm text-chrome-300">
            <b className="font-semibold text-chrome-200">
              {count}/{needs.length} chosen
            </b>
            <span className="block text-[13px]">
              {next
                ? `Next: ${next.label}`
                : `Total ${formatMoney(setPrice * sets, currency)}`}
            </span>
          </p>
          {next ? (
            // Not while that step is already open.
            parts[step] !== next && <button
              type="button"
              onClick={() => goTo(parts.indexOf(next))}
              className="h-11 shrink-0 rounded-[4px] border border-holo-500 bg-white px-4 text-[15px] font-semibold text-holo-500"
            >
              Choose a {next.label}
            </button>
          ) : (
            <button
              type="submit"
              form={FORM_ID}
              disabled={busy}
              className="h-11 shrink-0 rounded-[4px] bg-holo-500 px-4 text-[15px] font-semibold text-white disabled:opacity-50"
            >
              {busy
                ? 'Adding…'
                : `Add ${sets} set${sets > 1 ? 's' : ''} to cart`}
            </button>
          )}
        </div>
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
  active,
  part,
  fits,
  needed,
  note,
  selectedId,
  onPick,
}: {
  step: number;
  /** The other steps stay in the page (hidden), so a search is not lost. */
  active: boolean;
  part: Part;
  /** false: this part does not go with the parts already chosen. */
  fits: (name: string) => boolean;
  /** false: the Blade or the Bit already has this part. */
  needed: boolean;
  /** The limit in words, above the list. */
  note: string | null;
  selectedId?: string;
  onPick: (id: string) => void;
}) {
  const [filter, setFilter] = useState('');
  const [all, setAll] = useState(false);
  // "bx35" / "BX 35" find "[BX-35]"; in stock first (2026-12-23 parts item 2).
  const sorted = needed
    ? filterParts(part.variants, filter).filter((v) => fits(v.name))
    : [];
  // Every match while searching; otherwise the first ones until "Show all".
  const shown = all || filter.trim() ? sorted : sorted.slice(0, FIRST_PARTS);
  const picked = part.variants.find((v) => v.id === selectedId);
  const inStock = part.variants.filter(
    (v) => v.available && fits(v.name),
  ).length;
  return (
    <section
      aria-labelledby={`step-${part.key}`}
      data-part={part.key}
      hidden={!active}
      tabIndex={-1}
      className="scroll-mt-20 outline-none md:scroll-mt-24"
    >
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2
          id={`step-${part.key}`}
          className="m-0 text-lg font-bold text-chrome-200 md:text-[22px]"
        >
          Step {step}: Choose a {part.label}{' '}
          {needed && (
            <span className="text-sm font-normal text-chrome-400">
              ({inStock} in stock)
            </span>
          )}
        </h2>
        <div className={needed ? 'flex items-center gap-3 text-sm' : 'hidden'}>
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={`Find a ${part.label.toLowerCase()}`}
            aria-label={`Find a ${part.label.toLowerCase()}`}
            className="h-11 w-44 rounded-[4px] border border-[#8F897D] bg-white px-3 text-base"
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
      {note && (
        <p
          data-fit-note
          className="mb-3 mt-0 rounded-[4px] border border-vault-700 bg-white px-3 py-2 text-sm text-chrome-200"
        >
          {note}
        </p>
      )}
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 md:grid-cols-4">
        {shown.map((v) => {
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
      {shown.length < sorted.length && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-4 h-11 w-full rounded-[4px] border border-[#8F897D] bg-white text-[15px] font-semibold text-chrome-200 hover:border-holo-500"
        >
          Show all {sorted.length} {part.label}s
        </button>
      )}
      {needed && !sorted.length && (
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
