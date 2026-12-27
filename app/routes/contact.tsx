import type {Route} from './+types/contact';
import {Link, useLoaderData} from 'react-router';
import {FactTable, InfoPage} from '~/components/InfoPage';
import {ContactForm} from '~/components/growth/ContactForm';
import {adminCtx} from '~/lib/admin.server';
import {SocialIcon, SocialLinks} from '~/components/growth/SocialLinks';
import {
  REPLY_TIME,
  WHOLESALE,
  contactFormAllowed,
  socialDmLinks,
  whatsappChannelUrl,
  whatsappChatUrl,
  wholesaleChatUrl,
} from '~/lib/growth';
import {
  COMPANY,
  CONTACT_EMAIL,
  CONTACT_PHONE,
  LEGAL_NOTICE_PATH,
  REPRESENTATIVES,
  SITE,
} from '~/lib/site';

/**
 * Contact page (growth-1227, shared by the 4 stores). Form → /api/contact.
 * Company facts are the same as About. Reply time per the 2026-12-27 brief.
 * WhatsApp shows only once a real number / channel is set in growth-store.
 */
export const meta: Route.MetaFunction = () => [
  {title: `Contact us | ${SITE.name}`},
  {
    name: 'description',
    content: `Contact ${SITE.name}: send a message, e-mail ${CONTACT_EMAIL} or call ${CONTACT_PHONE.display}. ${REPLY_TIME}`,
  },
];

export async function loader({context, request}: Route.LoaderArgs) {
  // Form only with the Admin token AND the CONTACT_FORM switch (~/lib/growth).
  return {formEnabled: Boolean(adminCtx(context.env)) && contactFormAllowed(request.url)};
}

const COMPANY_REPS = REPRESENTATIVES.join(', ');
const link = 'text-holo-500 underline-offset-2 hover:underline';

export default function Contact() {
  const {formEnabled} = useLoaderData<typeof loader>();
  const chat = whatsappChatUrl();
  const channel = whatsappChannelUrl();
  const dms = socialDmLinks();
  const wholesaleChat = wholesaleChatUrl();
  return (
    <InfoPage title="Contact us" intro={`Questions about an order or a product? ${REPLY_TIME}`}>
      <section aria-labelledby="quick-help">
        <h2 id="quick-help">Quick help</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-[6px] border border-vault-700 bg-white p-4">
            <h3 className="m-0 mb-1 text-[15px] font-bold text-chrome-200">Where is my order?</h3>
            <p className="m-0 text-[14px]">
              Your shipping confirmation email has the tracking link. Signed in?{' '}
              <Link to="/account/orders" className={link}>See your orders</Link>.
            </p>
          </div>
          <div className="rounded-[6px] border border-vault-700 bg-white p-4">
            <h3 className="m-0 mb-1 text-[15px] font-bold text-chrome-200">Returns</h3>
            <p className="m-0 text-[14px]">
              Send us your order number and the reason for the return; we reply
              with the return address.{' '}
              <Link to="/returns" className={link}>Return policy</Link>
            </p>
          </div>
        </div>
      </section>

      {(dms.length > 0 || chat) && (
        <section aria-labelledby="message-us">
          <h2 id="message-us">Message us</h2>
          <div className="flex flex-wrap gap-2">
            {dms.map((d) => (
              <a
                key={d.href}
                href={d.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-[6px] border border-vault-700 bg-white px-4 text-[14px] font-semibold text-chrome-200 hover:border-holo-500"
              >
                <span className="text-holo-600"><SocialIcon network={d.network} /></span>
                {d.label}
              </a>
            ))}
            {chat && (
              <a
                href={chat}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-[6px] border border-vault-700 bg-white px-4 text-[14px] font-semibold text-chrome-200 hover:border-holo-500"
              >
                <span className="text-holo-600"><SocialIcon network="whatsapp" /></span>
                Chat with us on WhatsApp
              </a>
            )}
          </div>
          <p className="mt-2 text-[13px] text-chrome-400">{REPLY_TIME}</p>
        </section>
      )}

      {formEnabled && (
        <section aria-labelledby="send-message">
          <h2 id="send-message">Send us a message</h2>
          <p className="text-[14px]">
            Your order number is in your order confirmation email and starts
            with # (for example #1084). Adding it helps us answer faster.
          </p>
          <ContactForm />
        </section>
      )}

      <section id="wholesale" aria-labelledby="wholesale-h">
        <h2 id="wholesale-h">Wholesale / bulk orders</h2>
        <p className="text-[14px]">
          Buying for a shop or in bulk? Tell us what you are looking for and
          the quantities.
        </p>
        <div className="flex flex-wrap gap-2">
          {wholesaleChat && (
            <a href={wholesaleChat} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-[6px] border border-vault-700 bg-white px-4 text-[14px] font-semibold text-chrome-200 hover:border-holo-500">
              <span className="text-holo-600"><SocialIcon network="whatsapp" /></span>
              Chat with us on WhatsApp
            </a>
          )}
          <a href={WHOLESALE.channelUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-[6px] border border-vault-700 bg-white px-4 text-[14px] font-semibold text-chrome-200 hover:border-holo-500">
            <span className="text-holo-600"><SocialIcon network="whatsapp" /></span>
            Wholesale channel on WhatsApp
          </a>
          <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Wholesale inquiry')}`} className="inline-flex h-11 items-center gap-2 rounded-[6px] border border-vault-700 bg-white px-4 text-[14px] font-semibold text-chrome-200 hover:border-holo-500">
            {CONTACT_EMAIL}
          </a>
        </div>
      </section>

      <section aria-labelledby="other-ways">
        <h2 id="other-ways">Other ways to reach us</h2>
        <SocialLinks className="mb-3" />
        <FactTable
          rows={[
            ['Email', <a key="mail" href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a>],
            ['Phone', <a key="tel" href={CONTACT_PHONE.href} className={link}>{CONTACT_PHONE.display}</a>],
            ...(chat
              ? [['WhatsApp', <a key="wa" href={chat} target="_blank" rel="noopener noreferrer" className={link}>Chat with us on WhatsApp</a>] as const]
              : []),
            ...(channel
              ? [['WhatsApp channel', <a key="wac" href={channel} target="_blank" rel="noopener noreferrer" className={link}>Follow us on WhatsApp</a>] as const]
              : []),
            ['Reply time', REPLY_TIME],
            ['Operated by', COMPANY.displayName],
            ['Representative directors', COMPANY_REPS],
            ['Address', COMPANY.postalAddress],
            [
              'Corporate number',
              <a key="cn" href={COMPANY.corporateNumberUrl} target="_blank" rel="noopener noreferrer" className={link}>
                {COMPANY.corporateNumber} (National Tax Agency record)
              </a>,
            ],
            ['Legal notice', <a key="legal" href={LEGAL_NOTICE_PATH} className={link}>特定商取引法に基づく表記</a>],
          ]}
        />
      </section>
    </InfoPage>
  );
}
