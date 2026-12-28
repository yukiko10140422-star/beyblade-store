import {Suspense, useEffect, useRef} from 'react';
import {
  Await,
  Form,
  NavLink,
  useAsyncValue,
  useRouteLoaderData,
} from 'react-router';
import {CountryPicker} from '~/components/CountryPicker';
import {
  type CartViewPayload,
  useAnalytics,
  useOptimisticCart,
} from '@shopify/hydrogen';
import type {HeaderQuery, CartApiQueryFragment} from 'storefrontapi.generated';
import {useAside} from '~/components/Aside';
import {AnnouncementBar} from '~/components/AnnouncementBar';
import {CODE_URL, useCampaignActive} from '~/components/Campaign';
import {MenuIcon, SearchIcon, UserIcon, CartIcon} from '~/components/icons';
import {Wordmark} from '~/components/Wordmark';
import {PARTS_BUILDER} from '~/lib/site';
import {shelfGroups} from '~/lib/shelf-groups';
import {type ShelfCounts, visibleShelves} from '~/lib/shelf-counts';

interface HeaderProps {
  header: HeaderQuery;
  cart: Promise<CartApiQueryFragment | null>;
  isLoggedIn: Promise<boolean>;
  publicStoreDomain: string;
}

type Viewport = 'desktop' | 'mobile';

/**
 * Announcement bar (facts) + white header with a 1px rule: logo, shelves,
 * search, account, cart. No blur, no shadow.
 */
export function Header({
  header,
  isLoggedIn,
  cart,
  publicStoreDomain,
}: HeaderProps) {
  const {menu} = header;
  return (
    <>
      <AnnouncementBar />
      <header className="sticky top-0 z-50 bg-white border-b border-vault-700">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 md:h-[72px] md:gap-6 md:px-10 min-[1720px]:max-w-[1560px]">
          <HeaderMenuMobileToggle />
          <NavLink prefetch="intent" to="/" end className="shrink-0">
            <Wordmark />
          </NavLink>
          <HeaderMenu
            menu={menu}
            viewport="desktop"
            primaryDomainUrl={header.shop.primaryDomain.url}
            publicStoreDomain={publicStoreDomain}
          />
          <div className="flex-1" />
          <DesktopSearch />
          <HeaderCtas isLoggedIn={isLoggedIn} cart={cart} />
        </div>
      </header>
    </>
  );
}

/**
 * The search box, only where it fits next to the menu (it made the page scroll
 * sideways at 1536px, found 2026-12-26). Narrower screens have the icon.
 */
function DesktopSearch() {
  return (
    <Form
      method="get"
      action="/search"
      role="search"
      className="hidden h-10 w-56 shrink-0 items-center gap-2 rounded-[4px] border border-[#8F897D] bg-white px-3 focus-within:border-holo-500 focus-within:ring-2 focus-within:ring-holo-500/30 min-[1720px]:flex"
    >
      <SearchIcon className="h-4 w-4 text-chrome-400" />
      <input
        type="search"
        name="q"
        placeholder="Search e.g. BX-53"
        aria-label="Search"
        className="w-full border-0 bg-transparent p-0 text-sm text-chrome-200 outline-none placeholder:text-chrome-600"
      />
    </Form>
  );
}

const shelfNotes: Record<string, string> = {
  'beyblade-x': 'Explore the X series',
  'single-beys': 'Choose one Bey',
  'starters': 'Bey & launcher',
  'boosters': 'Expand your lineup',
  'random-boosters': 'Browse by volume',
  'beyblade-sets-bundles': 'Multi-Bey packs',
  'beyblade-x-blades': 'The contact layer',
  'beyblade-x-ratchets': 'Adjust the height',
  'beyblade-x-bits': 'Change movement',
  'parts-accessories': 'All components',
  'launchers-accessories': 'Launch equipment',
  'stadiums': 'Battle arenas',
  'rare-exclusive': 'Exclusives & prizes',
  'pre-order': 'Upcoming releases',
  'all-beyblades': 'Browse the catalog',
};

export function HeaderMenu({
  viewport,
}: {
  menu: HeaderProps['header']['menu'];
  primaryDomainUrl: HeaderProps['header']['shop']['primaryDomain']['url'];
  viewport: Viewport;
  publicStoreDomain: HeaderProps['publicStoreDomain'];
}) {
  const {close} = useAside();
  const isMobile = viewport === 'mobile';
  // Only shelves that have Spin products (counts from the root loader).
  const root = useRouteLoaderData('root') as
    | {shelfCounts?: ShelfCounts | null; partsReady?: boolean}
    | undefined;
  const onSale = useCampaignActive();
  const groups = shelfGroups(visibleShelves(root?.shelfCounts));
  const nav = useRef<HTMLElement>(null);
  const dismiss = () => {
    nav.current?.querySelectorAll('details[open]').forEach((el) => el.removeAttribute('open'));
  };
  useEffect(() => {
    const outside = (e: Event) => {
      if (e.target instanceof Node && !nav.current?.contains(e.target)) dismiss();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const summary = nav.current?.querySelector<HTMLElement>('details[open] summary');
      if (summary) {
        summary.focus();
        dismiss();
      }
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, []);
  const leave = () => {
    dismiss();
    if (isMobile) close();
  };
  return (
    <nav
      ref={nav}
      aria-label="Categories"
      className={isMobile ? 'spin-drawer' : 'hidden xl:flex spin-browse'}
    >
      {isMobile && <NavLink onClick={leave} to="/">Home</NavLink>}
      {onSale && <NavLink onClick={leave} className="text-danger-500" to={CODE_URL}>Offers</NavLink>}
      {root?.partsReady && (
        <NavLink onClick={leave} className="spin-builder" to={PARTS_BUILDER.path}>
          {isMobile && <span className="spin-art" data-art="builder" aria-hidden="true" />}
          {PARTS_BUILDER.navTitle}
        </NavLink>
      )}
      {groups.map(({label, items}) => {
        const links = items.map(({handle, name}) => (
          <NavLink
            key={handle}
            to={'/collections/' + handle}
            prefetch="intent"
            onClick={leave}
            end
          >
            <span className="spin-art" data-art={handle} aria-hidden="true" />
            <span>{name}{!isMobile && <small aria-hidden="true">{shelfNotes[handle]}</small>}</span>
          </NavLink>
        ));
        return isMobile ? (
          <section key={label}>
            <h3>{label}</h3>
            <div>{links}</div>
          </section>
        ) : (
          <details key={label} name="spin-category" onToggle={(e) => {
            if (e.currentTarget.open) {
              const current = e.currentTarget;
              nav.current?.querySelectorAll('details[open]').forEach((el) => {
                if (el !== current) el.removeAttribute('open');
              });
            }
          }}>
            <summary>{label}</summary>
            <div>{links}</div>
          </details>
        );
      })}
      {isMobile && <NavLink onClick={leave} to="/account">Account</NavLink>}
    </nav>
  );
}

function HeaderCtas({
  isLoggedIn,
  cart,
}: Pick<HeaderProps, 'isLoggedIn' | 'cart'>) {
  return (
    <div className="-mr-2.5 flex items-center gap-1 md:gap-2">
      <HeaderCountry />
      <SearchToggle />
      <NavLink
        prefetch="intent"
        to="/account"
        aria-label="Account"
        className="hidden h-11 w-11 items-center justify-center text-chrome-200 hover:text-holo-500 md:flex"
      >
        <Suspense fallback={<UserIcon />}>
          <Await resolve={isLoggedIn} errorElement={<UserIcon />}>
            {() => <UserIcon />}
          </Await>
        </Suspense>
      </NavLink>
      <CartToggle cart={cart} />
    </div>
  );
}

/** Ship-to country, top right on every page (owner request 2026-11-26). */
function HeaderCountry() {
  const root = useRouteLoaderData<{buyerCountry?: string | null}>('root');
  return (
    <CountryPicker variant="header" initialCountry={root?.buyerCountry ?? null} />
  );
}

function HeaderMenuMobileToggle() {
  const {open} = useAside();
  return (
    <button
      type="button"
      className="-ml-2.5 flex h-11 w-11 items-center justify-center text-chrome-200 xl:hidden"
      onClick={() => open('mobile')}
      aria-label="Menu"
    >
      <MenuIcon />
    </button>
  );
}

function SearchToggle() {
  const {open} = useAside();
  return (
    <button
      type="button"
      className="flex h-11 w-11 items-center justify-center text-chrome-200 hover:text-holo-500 min-[1720px]:hidden"
      onClick={() => open('search')}
      aria-label="Search"
    >
      <SearchIcon />
    </button>
  );
}

function CartBadge({count}: {count: number}) {
  const {open} = useAside();
  const {publish, shop, cart, prevCart} = useAnalytics();

  return (
    <button
      type="button"
      className="relative flex h-11 w-11 items-center justify-center text-chrome-200 hover:text-holo-500"
      onClick={() => {
        open('cart');
        publish('cart_viewed', {
          cart,
          prevCart,
          shop,
          url: window.location.href || '',
        } as CartViewPayload);
      }}
      aria-label={`Cart, ${count} item${count === 1 ? '' : 's'}`}
    >
      <CartIcon />
      {count > 0 && (
        <span className="absolute right-0.5 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-holo-500 px-1 text-[11px] font-semibold text-white">
          {count}
        </span>
      )}
    </button>
  );
}

function CartToggle({cart}: Pick<HeaderProps, 'cart'>) {
  return (
    <Suspense fallback={<CartBadge count={0} />}>
      <Await resolve={cart}>
        <CartBanner />
      </Await>
    </Suspense>
  );
}

function CartBanner() {
  const originalCart = useAsyncValue() as CartApiQueryFragment | null;
  const cart = useOptimisticCart(originalCart);
  return <CartBadge count={cart?.totalQuantity ?? 0} />;
}

// Map Japanese menu titles from Shopify Admin to English
const MENU_TITLE_MAP: Record<string, string> = {
  ホーム: 'Home',
  カタログ: 'Collections',
  お問い合わせ: 'Contact',
  検索: 'Search',
};

export function localizeMenuTitle(title: string): string {
  return MENU_TITLE_MAP[title] || title;
}
