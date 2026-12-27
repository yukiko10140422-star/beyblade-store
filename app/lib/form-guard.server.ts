/**
 * Light abuse checks shared by the signup and contact forms.
 *  - honeypot field `company` (hidden from people, bots fill it)
 *  - `t`: when the form was shown (ms). Faster than 2.5 s → bot.
 *  - per-IP limit. NOTE: Oxygen keeps no state between isolates, so this only
 *    slows a burst that lands on one isolate; it is not a hard limit.
 *    The hard rule (one draw per email) is checked in Shopify.
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function parseEmail(value: FormDataEntryValue | null): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length < 6 || email.length > 254) return null;
  if (/[<>()[\]\\,;:"]/.test(email)) return null;
  return EMAIL_RE.test(email) ? email : null;
}

export function looksLikeBot(form: FormData, minMs = 2500): boolean {
  const honeypot = form.get('company');
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return true;
  const t = Number(form.get('t'));
  if (!Number.isFinite(t) || t <= 0) return true;
  const age = Date.now() - t;
  return age < minMs || age > 24 * 3600_000;
}

const hits = new Map<string, number[]>();

/** true = over the limit (max `limit` requests per `windowMs` per key). */
export function rateLimited(
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((x) => now - x < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (now - v[v.length - 1] > windowMs) hits.delete(k);
  }
  return list.length > limit;
}

export function clientIp(request: Request): string {
  return (
    request.headers.get('oxygen-buyer-ip') ??
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  );
}

/** Same-origin POSTs only (blocks forms posted from other sites). */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // some browsers omit it on same-origin POST
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
