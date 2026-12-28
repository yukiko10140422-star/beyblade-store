import {Await, useFetcher} from 'react-router';
import {CartForm} from '@shopify/hydrogen';
import {Suspense, useRef, createContext, useContext, useEffect, useState, type ReactNode} from 'react';

const Guide = createContext<ReactNode>(null);
export function SgGuide() {
  return <>{useContext(Guide)}</>;
}

function CartCountry({from, to}: {from?: string | null; to: string}) {
  const fetcher = useFetcher();
  const attempted = useRef('');
  useEffect(() => {
    if (!from || from === to || (from !== 'SG' && to !== 'SG') || fetcher.state !== 'idle') return;
    const key = from + '-' + to;
    if (attempted.current === key) return;
    attempted.current = key;
    void fetcher.submit({
      [CartForm.INPUT_NAME]: JSON.stringify({
        action: CartForm.ACTIONS.BuyerIdentityUpdate, inputs: {buyerIdentity: {countryCode: to}},
      }),
    }, {method: 'post', action: '/cart'});
  }, [from, to, fetcher]);
  return null;
}

const Simplified = createContext(false);
export const useChineseShopping = () => useContext(Simplified);

/** Localized shopping help. The catalogue and the Google source stay English. */
export function SgShopping({country, cart, children}: {
  country?: string | null;
  children: ReactNode;
  cart: Promise<{buyerIdentity?: {countryCode?: string | null} | null} | null>;
}) {
  const [chinese, setChinese] = useState(false);
  const singapore = country === 'SG';
  useEffect(() => {
    if (!singapore) return;
    const saved = document.cookie.match(/(?:^|;\s*)vaultHelp=(zh|en)(?:;|$)/)?.[1];
    const language = (navigator.languages || [navigator.language]).find(
      (name) => /^(en|zh)(-|$)/i.test(name),
    );
    setChinese(saved ? saved === 'zh' : /^zh(-|$)/i.test(language ?? ''));
  }, [singapore]);
  function change(zh: boolean) {
    document.cookie = 'vaultHelp=' + (zh ? 'zh' : 'en') +
      '; Path=/; Secure; SameSite=Lax; Max-Age=31536000';
    setChinese(zh);
  }
  const help = singapore ? (
      <aside aria-label="Singapore shopping guide" lang={chinese ? 'zh-Hans' : 'en'}
        className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 border-b border-current/15 px-4 py-3 text-sm">
        <div>
          <strong>{chinese ? '送往新加坡 · 新元 (SGD)' : 'Singapore · SGD'}</strong>
          <span className="ml-2">{chinese ? '日本发货，标准配送免费，可追踪。' : 'Free tracked standard shipping from Japan.'}</span>
        </div>
        <div className="flex items-center gap-3">
          <span>{chinese ? '购物指南' : 'Shopping guide'}</span>
          <button type="button" lang="en" onClick={() => change(false)}
            aria-pressed={!chinese} className={!chinese ? 'font-bold underline underline-offset-4' : ''}>English</button>
          <button type="button" lang="zh-Hans" onClick={() => change(true)}
            aria-pressed={chinese} className={chinese ? 'font-bold underline underline-offset-4' : ''}>简体中文</button>
        </div>
        {chinese && (
          <p className="m-0 w-full leading-relaxed">
            备货时间请查看商品页，预购商品从发货后起算。
            发货后，标准航空小包约需9天，EMS约需2天。清关可能延长配送时间。
            同一订单含至少3件商品且折后商品金额达到150美元（不含税费和运费），选择免费标准配送后，符合条件的订单将在发货时免费升级至EMS。
            结账前请确认商品数量、收货国家及运费。商品详情和结账页面使用英文。
          </p>
        )}
      </aside>
  ) : null;
  return (
    <Simplified.Provider value={singapore && chinese}>
      {country && (
        <Suspense fallback={null}>
          <Await resolve={cart} errorElement={null}>
            {(active) => active ? <CartCountry from={active.buyerIdentity?.countryCode} to={country} /> : null}
          </Await>
        </Suspense>
      )}
      <Guide.Provider value={help}>{children}</Guide.Provider>
    </Simplified.Provider>
  );
}
