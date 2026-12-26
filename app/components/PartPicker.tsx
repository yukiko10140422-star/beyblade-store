import {useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router';
import {Image, Money, type MappedProductOptions} from '@shopify/hydrogen';
import clsx from 'clsx';
import {
  findGroups,
  groupParts,
  splitPartName,
  type PartChoice,
  type PartGroup,
} from '~/lib/part-groups';
import {partMatches} from '~/lib/part-filter';
import {PARTS_BUILDER} from '~/lib/site';

/**
 * Part pages (Blade / Ratchet / Bit): choose the part, then its colour, by
 * photo (owner-approved design, 2026-12-25). Choosing sets the option in the
 * URL like the plain option buttons did; the page's selected variant is the
 * only source of the big photo, the price, the stock and the cart line.
 */
type OptionValue = MappedProductOptions['optionValues'][number];
interface Choice extends PartChoice {
  query: string;
  variant: OptionValue['firstSelectableVariant'];
}

export function usePartGroups(options: MappedProductOptions[]): PartGroup<Choice>[] {
  const values = options[0]?.optionValues;
  return useMemo(
    () =>
      groupParts(
        (values ?? [])
          .filter((v) => v.exists)
          .map((v) => ({
            value: v.name,
            set: splitPartName(v.name).set,
            available: v.available,
            query: v.variantUriQuery,
            variant: v.firstSelectableVariant,
          })),
      ),
    [values],
  );
}

function usePick() {
  const navigate = useNavigate();
  return (choice: Choice) =>
    void navigate(`?${choice.query}`, {replace: true, preventScrollReset: true});
}

/** Blades / Ratchets / Bits. */
export function PartTabs({handle}: {handle: string}) {
  return (
    <nav aria-label="Part type" className="mb-[18px] flex gap-2">
      {PARTS_BUILDER.parts.map((p) => (
        <Link
          key={p.key}
          to={`/products/${p.handle}`}
          prefetch="intent"
          aria-current={p.handle === handle ? 'page' : undefined}
          className={clsx(
            'flex min-h-[44px] max-w-[160px] flex-1 items-center justify-center rounded-[4px] border text-[15px] font-semibold',
            p.handle === handle
              ? 'border-chrome-200 bg-chrome-200 text-white'
              : 'border-vault-700 bg-white text-chrome-200 hover:border-holo-500',
          )}
        >
          {p.label}s
        </Link>
      ))}
    </nav>
  );
}

function ChoicePhoto({
  choice,
  alt,
  sizes,
  className,
}: {
  choice: Choice;
  alt: string;
  sizes: string;
  className?: string;
}) {
  const image = choice.variant?.image;
  return image ? (
    <Image
      data={image}
      alt={alt}
      aspectRatio="1/1"
      sizes={sizes}
      loading="lazy"
      className={clsx('block w-full object-cover', className)}
    />
  ) : (
    <span className="block aspect-square w-full bg-vault-800" />
  );
}

/** The colours of the part that is open. */
export function PartColors({
  group,
  selected,
}: {
  group: PartGroup<Choice>;
  selected: string;
}) {
  const pick = usePick();
  const n = group.choices.length;
  return (
    <section aria-labelledby="part-colors">
      <h2
        id="part-colors"
        className="mb-2 mt-0 text-[15px] font-bold text-chrome-200"
      >
        {n > 1 ? 'Choose a color ' : 'Color '}
        <span className="font-normal text-chrome-400">
          {n > 1 ? `(${n} versions)` : '(one version)'}
        </span>
      </h2>
      <div className="flex flex-wrap gap-2.5">
        {group.choices.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={c.value === selected}
            onClick={() => pick(c)}
            data-part-color={c.value}
            className={clsx(
              'w-[92px] overflow-hidden rounded-[4px] border bg-white pb-1.5 text-center text-[12px] font-semibold leading-snug text-chrome-200',
              c.value === selected
                ? 'border-holo-500 ring-2 ring-holo-500'
                : 'border-vault-700 hover:border-holo-500',
            )}
          >
            <ChoicePhoto
              choice={c}
              alt=""
              sizes="92px"
              className={c.available ? undefined : 'opacity-35'}
            />
            <span className="block pt-1">{c.set || group.name}</span>
            <span className="block font-normal text-chrome-400">
              {c.available && c.variant ? (
                <Money as="span" data={c.variant.price} />
              ) : (
                'Sold out'
              )}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Every part, with a finder. Choosing one opens its first colour in stock. */
export function PartGrid({
  groups,
  current,
}: {
  groups: PartGroup<Choice>[];
  current: string;
}) {
  const pick = usePick();
  const [query, setQuery] = useState('');
  const shown = findGroups(groups, query);
  const open = (g: PartGroup<Choice>) => {
    // A search for a set opens that colour ("cx-20" → the CX-20 one).
    pick(g.choices.find((c) => partMatches(c.value, query)) ?? g.choices[0]);
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  };
  return (
    // data-option: where the bar at the bottom sends a shopper to choose.
    <section aria-label="All parts" data-option="part" className="mt-9 scroll-mt-20">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find by name or set number (e.g. BX-35)"
        aria-label="Find a part"
        className="mb-3 min-h-[46px] w-full rounded-[4px] border border-[#8F897D] bg-white px-3.5 text-base text-chrome-200 placeholder:text-chrome-600"
      />
      <p className="sr-only" role="status">
        {shown.length} parts
      </p>
      {shown.length === 0 && (
        <p className="m-0 text-sm text-chrome-400">No part matches.</p>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fill,minmax(140px,1fr))]">
        {shown.map((g) => (
          <button
            key={g.name}
            type="button"
            aria-pressed={g.name === current}
            onClick={() => open(g)}
            data-part-name={g.name}
            className={clsx(
              'flex flex-col overflow-hidden rounded-[4px] border bg-white text-left text-[14px] font-semibold leading-snug text-chrome-200',
              g.name === current
                ? 'border-holo-500 ring-2 ring-holo-500'
                : 'border-vault-700 hover:border-holo-500',
            )}
          >
            <ChoicePhoto
              choice={g.choices[0]}
              alt=""
              sizes="(min-width: 768px) 170px, 50vw"
              className={g.inStock ? undefined : 'opacity-35'}
            />
            <span className="block px-2 pb-2.5 pt-1.5">
              {g.name}
              <span className="block font-normal text-chrome-400">
                {g.inStock > 1
                  ? `${g.inStock} colors in stock`
                  : g.inStock === 1
                    ? '1 color in stock'
                    : 'Sold out'}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
