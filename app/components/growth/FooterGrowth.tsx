/**
 * Footer band: email signup (no draw) + "Follow us on Shop" (+ WhatsApp
 * channel once growth-store has one). The signup form hides itself when the
 * server cannot write signups (no Admin token) — the Shop link stays.
 */
import {useEffect, useId, useRef, useState} from 'react';
import {useFetcher, useRouteLoaderData} from 'react-router';
import {writeGrowthStored} from '~/components/growth/GrowthMount';
import {
  REPLY_TIME,
  SHOP_FOLLOW_URL,
  consentText,
  whatsappChannelUrl,
  whatsappChatUrl,
  type GrowthFlags,
} from '~/lib/growth';
import {SocialIcon, SocialLinks} from '~/components/growth/SocialLinks';
import {GROWTH_STORE} from '~/lib/growth-store';
import {SITE} from '~/lib/site';
import type {NewsletterResponse} from '~/routes/api.newsletter';

export function FooterGrowth() {
  const root = useRouteLoaderData('root') as {growth?: GrowthFlags} | undefined;
  const growth = root?.growth;
  const channel = whatsappChannelUrl();
  const chat = whatsappChatUrl();
  return (
    <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-6 border-t border-vault-700 px-4 py-6 md:grid-cols-[1.4fr_1fr] md:px-10">
      {growth?.enabled ? (
        <FooterSignup consentTick={growth.consentTick} />
      ) : (
        <div />
      )}
      <div className="flex flex-col gap-2 text-sm">
        <h2 className="m-0 text-sm font-semibold text-chrome-200">Follow {SITE.shortName}</h2>
        <p className="m-0 text-chrome-300">
          Follow us in the Shop app or on social media for new arrivals.
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={SHOP_FOLLOW_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center rounded-[6px] bg-[#5A31F4] px-4 text-[14px] font-semibold text-white hover:bg-[#4524c4]"
          >
            Follow us on Shop
          </a>
          {channel && (
            <a
              href={channel}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center rounded-[6px] border border-vault-700 bg-white px-4 text-[14px] font-semibold text-chrome-200 hover:bg-vault-950"
            >
              Follow us on WhatsApp
            </a>
          )}
        </div>
        <SocialLinks className="mt-1" />
        {chat && (
          <p className="m-0 mt-2 text-chrome-300">
            Questions?{' '}
            <a
              href={chat}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-holo-600 hover:underline"
            >
              <SocialIcon network="whatsapp" className="h-4 w-4" />
              Chat with us on WhatsApp
            </a>
            <span className="block text-[12px] text-chrome-400">{REPLY_TIME}</span>
          </p>
        )}
        <p className="m-0 text-[12.5px] text-chrome-400">
          Wholesale:{' '}
          <a href="/contact#wholesale" className="font-semibold text-holo-600 hover:underline">
            bulk orders and the wholesale channel
          </a>
        </p>
      </div>
    </div>
  );
}

function FooterSignup({consentTick}: {consentTick: boolean}) {
  const fetcher = useFetcher<NewsletterResponse>();
  const id = useId();
  const [shownAt, setShownAt] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = fetcher.state !== 'idle';
  const res = fetcher.data;
  useEffect(() => setShownAt(Date.now()), []);
  useEffect(() => {
    if (res?.ok) {
      writeGrowthStored({joined: true});
      formRef.current?.reset();
    }
  }, [res]);
  return (
    <fetcher.Form ref={formRef} method="post" action="/api/newsletter" className="flex flex-col gap-2 text-sm">
      <h2 className="m-0 text-sm font-semibold text-chrome-200">
        Join {GROWTH_STORE.clubName}
      </h2>
      <p className="m-0 text-chrome-300">New drops, restocks and pre-order alerts by email.</p>
      <input type="hidden" name="intent" value="footer" />
      <input type="hidden" name="t" value={shownAt} />
      <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="flex gap-2">
        <label htmlFor={`${id}-email`} className="sr-only">
          Email
        </label>
        <input
          id={`${id}-email`}
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="h-11 min-w-0 flex-1 rounded-[6px] border border-[#8F897D] bg-white px-3 text-base text-chrome-200"
        />
        <button
          type="submit"
          disabled={busy}
          className="h-11 shrink-0 rounded-[6px] bg-holo-500 px-4 text-[14px] font-semibold text-white hover:bg-holo-600 disabled:opacity-60"
        >
          {busy ? 'Joining…' : 'Sign up'}
        </button>
      </div>
      {consentTick && (
        <label className="flex items-start gap-2 text-[13px] text-chrome-300">
          <input type="checkbox" name="consent" value="yes" required className="mt-[3px] h-4 w-4" />
          <span>Yes, send me marketing emails from {SITE.name}.</span>
        </label>
      )}
      <p className="m-0 text-[12px] text-chrome-400">
        {consentText(SITE.name)}{' '}
        <a href="/policies/privacy-policy" className="underline">
          Privacy policy
        </a>
      </p>
      {res && (
        <p role="status" className={`m-0 text-[13px] font-semibold ${res.ok ? 'text-holo-600' : 'text-[#B42318]'}`}>
          {res.message}
        </p>
      )}
    </fetcher.Form>
  );
}
