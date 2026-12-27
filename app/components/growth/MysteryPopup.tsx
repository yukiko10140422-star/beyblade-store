/**
 * Mystery discount popup (lazy-loaded by GrowthMount).
 * Step 1: offer — two plain choices of equal weight; "Maybe later" is not
 * worded to shame the visitor (FTC dark-pattern guidance on confirmshaming).
 * Step 2: one email field + consent text (+ a tick box for EU / EEA / UK / CH).
 * Step 3: the box opens and shows the server's draw.
 */
import {useEffect, useId, useRef, useState} from 'react';
import {useFetcher} from 'react-router';
import {MysteryArt} from '~/components/growth/MysteryArt';
import {SocialLinks} from '~/components/growth/SocialLinks';
import {SHOP_FOLLOW_URL, consentText, whatsappChannelUrl} from '~/lib/growth';
import {GROWTH_STORE} from '~/lib/growth-store';
import {MYSTERY_CODE_RULES} from '~/lib/mystery-odds';
import {SITE} from '~/lib/site';
import type {NewsletterResponse} from '~/routes/api.newsletter';

type Step = 'offer' | 'email' | 'result';

/** The opening clip is 3 s; without it the drawn box shakes ~2 s. */
const MIN_OPENING_MS =
  GROWTH_STORE.art.motionWebm || GROWTH_STORE.art.motionMp4 ? 3000 : 2200;

export default function MysteryPopup({
  consentTick,
  ukMinimumGbp,
  onClose,
  onJoined,
}: {
  consentTick: boolean;
  ukMinimumGbp: number | null;
  onClose: () => void;
  onJoined: () => void;
}) {
  const [step, setStep] = useState<Step>('offer');
  const [openedAt, setOpenedAt] = useState(0);
  const [reveal, setReveal] = useState(false);
  const fetcher = useFetcher<NewsletterResponse>();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const startedAt = useRef(Date.now());
  const busy = fetcher.state !== 'idle';
  const res = fetcher.data;

  // Esc closes; focus moves into the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    // First real choice (not the close button) gets focus.
    dialogRef.current?.querySelector<HTMLElement>('input, button:not([aria-label="Close"])')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('input, button:not([aria-label="Close"])')?.focus();
  }, [step]);

  // Keep the box shaking at least MIN_OPENING_MS, then reveal.
  useEffect(() => {
    if (!res || busy) return;
    if (res.ok) onJoined();
    if (!res.ok) return;
    setStep('result');
    const wait = Math.max(0, MIN_OPENING_MS - (Date.now() - openedAt));
    const t = window.setTimeout(() => setReveal(true), wait);
    return () => window.clearTimeout(t);
  }, [res, busy, openedAt, onJoined]);

  const opening = step === 'result' && !reveal;
  const won = Boolean(res?.ok && res.code);

  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-[12px] bg-white px-5 pb-6 pt-5 text-chrome-300 shadow-xl sm:max-w-[420px] sm:rounded-[12px] sm:px-7"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-[22px] leading-none text-chrome-400 hover:bg-vault-950 hover:text-chrome-200"
        >
          ×
        </button>
        <p className="m-0 text-center text-[12px] font-semibold uppercase tracking-[0.12em] text-holo-600">
          {GROWTH_STORE.clubName}
        </p>
        <MysteryArt
          state={step === 'result' ? (reveal ? 'open' : 'opening') : busy ? 'opening' : 'closed'}
          percent={reveal ? (res?.percent ?? 0) : null}
        />

        {step === 'offer' && (
          <div className="text-center">
            <h2 id={titleId} className="m-0 text-[22px] font-bold text-chrome-200">
              Want a mystery discount?
            </h2>
            <p className="mb-5 mt-2 text-[14px]">
              Join {GROWTH_STORE.clubName} for new drops and restocks, and open
              a box for a one-time discount of up to 10%.
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setStep('email')}
                className="h-12 rounded-[6px] bg-holo-500 px-4 text-[15px] font-semibold text-white hover:bg-holo-600"
              >
                Yes, I&apos;d like a discount
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-12 rounded-[6px] border border-vault-700 bg-white px-4 text-[15px] font-semibold text-chrome-200 hover:bg-vault-950"
              >
                Maybe later
              </button>
            </div>
          </div>
        )}

        {step === 'email' && (
          <fetcher.Form
            method="post"
            action="/api/newsletter"
            className="text-left"
            onSubmit={() => setOpenedAt(Date.now())}
          >
            <h2 id={titleId} className="m-0 text-center text-[20px] font-bold text-chrome-200">
              Where should we send your drops?
            </h2>
            <input type="hidden" name="intent" value="mystery" />
            <input type="hidden" name="t" value={startedAt.current} />
            <div aria-hidden="true" className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
              <label>
                Company
                <input type="text" name="company" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <label className="mb-1 mt-4 block text-[13px] font-semibold text-chrome-200" htmlFor={`${titleId}-email`}>
              Email
            </label>
            <input
              id={`${titleId}-email`}
              type="email"
              name="email"
              required
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              className="h-12 w-full rounded-[6px] border border-[#8F897D] bg-white px-3 text-base text-chrome-200"
            />
            {consentTick && (
              <label className="mt-3 flex items-start gap-2 text-[13px]">
                <input type="checkbox" name="consent" value="yes" required className="mt-[3px] h-4 w-4" />
                <span>Yes, send me marketing emails from {SITE.name}.</span>
              </label>
            )}
            <p className="mb-0 mt-3 text-[12px] text-chrome-400">
              {consentText(SITE.name)}{' '}
              <a href="/policies/privacy-policy" className="underline" target="_blank" rel="noopener">
                Privacy policy
              </a>
            </p>
            {res && !res.ok && (
              <p role="alert" className="mb-0 mt-3 text-[13px] font-semibold text-[#B42318]">
                {res.message}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="mt-4 h-12 w-full rounded-[6px] bg-holo-500 px-4 text-[15px] font-semibold text-white hover:bg-holo-600 disabled:opacity-60"
            >
              {busy ? 'Opening…' : 'Open my box'}
            </button>
          </fetcher.Form>
        )}

        {step === 'result' && res?.ok && (
          <div className="text-center" aria-live="polite">
            {opening ? (
              <h2 id={titleId} className="m-0 text-[20px] font-bold text-chrome-200">
                Opening your box…
              </h2>
            ) : won ? (
              <WonResult res={res} titleId={titleId} ukMinimumGbp={ukMinimumGbp} />
            ) : (
              <>
                <h2 id={titleId} className="m-0 text-[20px] font-bold text-chrome-200">
                  {res.result === 'already' ? "You're already in" : 'Thanks for joining — watch your inbox for drops'}
                </h2>
                {res.result === 'already' && <p className="mb-0 mt-2 text-[14px]">{res.message}</p>}
              </>
            )}
            {!opening && (
              <div className="mt-5 flex flex-col gap-2">
                <a
                  href={SHOP_FOLLOW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-12 items-center justify-center rounded-[6px] bg-[#5A31F4] px-4 text-[15px] font-semibold text-white hover:bg-[#4524c4]"
                >
                  Follow us on Shop
                </a>
                {whatsappChannelUrl() && (
                  <a
                    href={whatsappChannelUrl() ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 items-center justify-center rounded-[6px] border border-vault-700 bg-white px-4 text-[14px] font-semibold text-chrome-200 hover:bg-vault-950"
                  >
                    Follow us on WhatsApp
                  </a>
                )}
                <SocialLinks className="justify-center" />
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 rounded-[6px] text-[14px] font-semibold text-chrome-300 hover:bg-vault-950"
                >
                  Keep shopping
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function WonResult({
  res,
  titleId,
  ukMinimumGbp,
}: {
  res: NewsletterResponse;
  titleId: string;
  ukMinimumGbp: number | null;
}) {
  const [copied, setCopied] = useState(false);
  const until = res.expiresAt
    ? new Date(res.expiresAt).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})
    : null;
  return (
    <>
      <h2 id={titleId} className="m-0 text-[26px] font-bold text-chrome-200">
        {res.percent}% off
      </h2>
      <p className="mb-3 mt-1 text-[14px]">{res.message}</p>
      <div className="flex items-stretch overflow-hidden rounded-[6px] border-2 border-dashed border-holo-500">
        <code className="flex flex-1 items-center justify-center px-3 py-3 font-mono text-[18px] font-bold tracking-[0.08em] text-chrome-200">
          {res.code}
        </code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(res.code ?? '').then(() => setCopied(true));
          }}
          className="min-w-[84px] bg-holo-500 px-3 text-[14px] font-semibold text-white hover:bg-holo-600"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="mb-0 mt-3 text-[12px] text-chrome-400">
        One use{until ? `, until ${until}` : ''}. Orders of US${Number(MYSTERY_CODE_RULES.minSubtotal)}+.{' '}
        {res.code?.startsWith('DEMO-')
          ? 'Preview demo: this code is not real and does not work at checkout.'
          : 'Works only with the email you entered.'} Not for pre-orders or sale
        items, and not combined with other discounts. Shipping is not
        discounted.
        {ukMinimumGbp != null &&
          ` UK orders need £${ukMinimumGbp}+ after the discount for shipping to show at checkout.`}
      </p>
    </>
  );
}
