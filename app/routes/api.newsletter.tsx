/**
 * POST /api/newsletter — email signup (footer) and the mystery discount
 * draw (popup, intent=mystery). See ~/lib/newsletter.server and
 * ~/lib/mystery.server. Answers JSON; never echoes Admin errors.
 */
import type {Route} from './+types/api.newsletter';
import {data} from 'react-router';
import {adminCtx} from '~/lib/admin.server';
import {detectedCountry} from '~/lib/buyer-country';
import {
  clientIp,
  looksLikeBot,
  parseEmail,
  rateLimited,
  sameOrigin,
} from '~/lib/form-guard.server';
import {consentTickRequired, mysteryAllowed, mysteryDemo} from '~/lib/growth';
import {GROWTH_STORE} from '~/lib/growth-store';
import {runMysteryDraw} from '~/lib/mystery.server';
import {subscribeEmail} from '~/lib/newsletter.server';
import {SITE} from '~/lib/site';

export interface NewsletterResponse {
  ok: boolean;
  message: string;
  /** mystery only */
  result?: 'won' | 'none' | 'returning' | 'already';
  percent?: number;
  code?: string | null;
  expiresAt?: string | null;
}

const GENERIC_ERROR = 'Something went wrong. Please try again in a moment.';

function reply(body: NewsletterResponse, status = 200) {
  return data(body, {status, headers: {'Cache-Control': 'no-store'}});
}

export async function loader() {
  return reply({ok: false, message: 'Method not allowed'}, 405);
}

export async function action({request, context}: Route.ActionArgs) {
  if (request.method !== 'POST' || !sameOrigin(request)) {
    return reply({ok: false, message: 'Method not allowed'}, 405);
  }
  const ctx = adminCtx(context.env);
  if (!ctx) {
    console.error('Signup: PRIVATE_NEWSLETTER_ADMIN_TOKEN is not set');
    return reply({ok: false, message: 'Sign-up is not available right now.'}, 503);
  }
  const form = await request.formData();
  // Bots get a quiet "ok" so they learn nothing; nothing is written.
  if (looksLikeBot(form)) {
    return reply({ok: true, message: "Thanks — you're on the list."});
  }
  if (rateLimited(`nl:${clientIp(request)}`, 5, 10 * 60_000)) {
    return reply({ok: false, message: 'Too many tries. Please wait a few minutes.'}, 429);
  }
  const email = parseEmail(form.get('email'));
  if (!email) {
    return reply({ok: false, message: 'Please enter a valid email address.'}, 400);
  }
  if (rateLimited(`nl-email:${email}`, 3, 10 * 60_000)) {
    return reply({ok: false, message: 'Too many tries. Please wait a few minutes.'}, 429);
  }
  if (consentTickRequired(detectedCountry(request)) && form.get('consent') !== 'yes') {
    return reply({ok: false, message: 'Please tick the box to agree to marketing emails.'}, 400);
  }

  try {
    const signup = await subscribeEmail(ctx, email, GROWTH_STORE.key);
    if (!signup.ok || !signup.customer) return reply({ok: false, message: GENERIC_ERROR}, 502);

    // Draw only where MYSTERY_CODES allows it (~/lib/growth); else signup only.
    if (form.get('intent') !== 'mystery' || !mysteryAllowed(request.url)) {
      return reply({
        ok: true,
        message:
          signup.state === 'already'
            ? "You're already on the list — thanks!"
            : "You're on the list. Watch your inbox for new drops.",
      });
    }

    const out = await runMysteryDraw(ctx, signup.customer, {
      prefix: GROWTH_STORE.codePrefix,
      storeName: SITE.name,
      demo: mysteryDemo(request.url),
    });
    if (out.status === 'error') {
      return reply({
        ok: false,
        message: "You're signed up, but we couldn't open your box just now. Please try again in a moment.",
      }, 502);
    }
    const message =
      out.status === 'won'
        ? `You won ${out.percent}% off!`
        : out.status === 'already'
          ? out.code
            ? `You already opened your box — here is your ${out.percent}% code again.`
            : "You've already opened your box with this email. Thanks for being with us!"
          : 'Thanks for joining — watch your inbox for drops.';
    return reply({
      ok: true,
      message,
      result: out.status,
      percent: out.percent,
      code: out.code,
      expiresAt: out.expiresAt,
    });
  } catch (error) {
    console.error('Signup error:', error);
    return reply({ok: false, message: GENERIC_ERROR}, 502);
  }
}
