import clsx from 'clsx';

const WALLET_LABEL: Record<string, string> = {
  SHOPIFY_PAY: 'Shop Pay',
  APPLE_PAY: 'Apple Pay',
  GOOGLE_PAY: 'Google Pay',
  ANDROID_PAY: 'Google Pay',
  PAYPAL: 'PayPal',
  AMAZON_PAY: 'Amazon Pay',
};

/**
 * Offered at checkout but not in the Storefront payment settings: PayPal
 * (seen on the live checkout as an express button, 2026-12-26). Remove it
 * here if PayPal is turned off in Shopify.
 */
const CHECKOUT_ONLY = ['PayPal'];

const CARD_LABEL: Record<string, string> = {
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
  AMERICAN_EXPRESS: 'American Express',
  DISCOVER: 'Discover',
  JCB: 'JCB',
  DINERS_CLUB: 'Diners Club',
};

export interface PaymentSettingsLike {
  acceptedCardBrands?: readonly string[] | null;
  supportedDigitalWallets?: readonly string[] | null;
}

/**
 * Payment methods as plain text chips, read from the store's live Shopify
 * payment settings, plus CHECKOUT_ONLY. Brand logos are not used.
 */
export function PaymentMethods({
  settings,
  className,
}: {
  settings: PaymentSettingsLike | null | undefined;
  className?: string;
}) {
  const wallets = (settings?.supportedDigitalWallets ?? [])
    .map((w) => WALLET_LABEL[w])
    .filter((x): x is string => Boolean(x));
  const cards = (settings?.acceptedCardBrands ?? [])
    .map((c) => CARD_LABEL[c])
    .filter((x): x is string => Boolean(x));
  if (wallets.length + cards.length === 0) return null;
  const labels = [...new Set([...wallets, ...CHECKOUT_ONLY, ...cards])];
  return (
    <ul
      className={clsx('flex flex-wrap gap-1.5', className)}
      aria-label="Payment methods"
    >
      {labels.map((l) => (
        <li
          key={l}
          className="rounded-[3px] border border-vault-600 bg-white px-2 py-0.5 text-xs text-chrome-400"
        >
          {l}
        </li>
      ))}
    </ul>
  );
}
