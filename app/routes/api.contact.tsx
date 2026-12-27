/** POST /api/contact — contact form. See ~/lib/contact.server. */
import type {Route} from './+types/api.contact';
import {data} from 'react-router';
import {adminCtx} from '~/lib/admin.server';
import {detectedCountry} from '~/lib/buyer-country';
import {saveContactMessage} from '~/lib/contact.server';
import {CONTACT_TOPICS} from '~/lib/contact-topics';
import {
  clientIp,
  looksLikeBot,
  parseEmail,
  rateLimited,
  sameOrigin,
} from '~/lib/form-guard.server';
import {REPLY_TIME, contactFormAllowed} from '~/lib/growth';
import {GROWTH_STORE} from '~/lib/growth-store';
import {CONTACT_EMAIL, SITE} from '~/lib/site';

export interface ContactResponse {
  ok: boolean;
  message: string;
  field?: string;
}

function reply(body: ContactResponse, status = 200) {
  return data(body, {status, headers: {'Cache-Control': 'no-store'}});
}

function text(form: FormData, key: string, max: number): string {
  const v = form.get(key);
  return typeof v === 'string' ? v.replaceAll(String.fromCharCode(0), '').trim().slice(0, max) : '';
}

const URLS_RE = /https?:\/\/|www\./gi;

export async function loader() {
  return reply({ok: false, message: 'Method not allowed'}, 405);
}

export async function action({request, context}: Route.ActionArgs) {
  if (request.method !== 'POST' || !sameOrigin(request)) {
    return reply({ok: false, message: 'Method not allowed'}, 405);
  }
  const fallback = `Please e-mail us at ${CONTACT_EMAIL} instead.`;
  const ctx = contactFormAllowed(request.url) ? adminCtx(context.env) : null;
  if (!ctx) return reply({ok: false, message: `The form is not available right now. ${fallback}`}, 503);
  const form = await request.formData();
  if (looksLikeBot(form, 4000)) return reply({ok: true, message: `Thanks — message received. ${REPLY_TIME}`});
  if (rateLimited(`ct:${clientIp(request)}`, 4, 30 * 60_000)) {
    return reply({ok: false, message: `Too many messages. Please wait, or ${fallback.toLowerCase()}`}, 429);
  }
  const name = text(form, 'name', 100);
  const email = parseEmail(form.get('email'));
  const orderNumber = text(form, 'order', 40);
  const topicRaw = text(form, 'topic', 80);
  const topic = (CONTACT_TOPICS as readonly string[]).includes(topicRaw) ? topicRaw : CONTACT_TOPICS[3];
  const message = text(form, 'message', 5000);
  if (!name) return reply({ok: false, field: 'name', message: 'Please enter your name.'}, 400);
  if (!email) return reply({ok: false, field: 'email', message: 'Please enter a valid email address.'}, 400);
  if (message.length < 10) return reply({ok: false, field: 'message', message: 'Please write a little more about how we can help.'}, 400);
  if (orderNumber && !/^[#A-Za-z0-9 \-]{2,40}$/.test(orderNumber)) {
    return reply({ok: false, field: 'order', message: 'Order numbers look like #1234 or 12-34567-89012.'}, 400);
  }
  // Link spam: more than 3 links in one message is not a customer question.
  if ((message.match(URLS_RE) ?? []).length > 3) {
    return reply({ok: false, field: 'message', message: `Please send fewer links, or ${fallback.toLowerCase()}`}, 400);
  }
  try {
    const ok = await saveContactMessage(ctx, {
      store: GROWTH_STORE.key,
      storeName: SITE.name,
      name,
      email,
      orderNumber,
      topic,
      message,
      page: text(form, 'page', 200),
      country: detectedCountry(request) ?? '',
    });
    if (!ok) return reply({ok: false, message: `We couldn't send that. ${fallback}`}, 502);
    return reply({ok: true, message: `Thanks, ${name.split(' ')[0]} — message received. ${REPLY_TIME}`});
  } catch (error) {
    console.error('Contact error:', error);
    return reply({ok: false, message: `We couldn't send that. ${fallback}`}, 502);
  }
}
