/**
 * Contact form → POST /api/contact (saved in Shopify, forwarded to the shop
 * inbox by Flow). Hidden when the server cannot write (no Admin token): the
 * page then shows e-mail and phone only.
 */
import {useEffect, useId, useRef, useState} from 'react';
import {useFetcher, useLocation} from 'react-router';
import {CONTACT_TOPICS} from '~/lib/contact-topics';
import type {ContactResponse} from '~/routes/api.contact';

export function ContactForm({defaultTopic}: {defaultTopic?: string}) {
  const fetcher = useFetcher<ContactResponse>();
  const id = useId();
  const location = useLocation();
  const [shownAt, setShownAt] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = fetcher.state !== 'idle';
  const res = fetcher.data;
  useEffect(() => setShownAt(Date.now()), []);
  useEffect(() => {
    if (res?.ok) formRef.current?.reset();
  }, [res]);
  const field =
    'h-11 w-full rounded-[6px] border border-[#8F897D] bg-white px-3 text-base text-chrome-200';
  const label = 'mb-1 block text-[13px] font-semibold text-chrome-200';
  const bad = (f: string) => (res && !res.ok && res.field === f ? true : undefined);
  return (
    <fetcher.Form ref={formRef} method="post" action="/api/contact" className="relative flex flex-col gap-4">
      <input type="hidden" name="t" value={shownAt} />
      <input type="hidden" name="page" value={location.pathname} />
      <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className={label}>Name</label>
          <input id={`${id}-name`} name="name" required maxLength={100} autoComplete="name" aria-invalid={bad('name')} className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-email`} className={label}>Email</label>
          <input id={`${id}-email`} name="email" type="email" required maxLength={254} autoComplete="email" aria-invalid={bad('email')} className={field} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-order`} className={label}>
            Order number <span className="font-normal text-chrome-400">(optional)</span>
          </label>
          <input id={`${id}-order`} name="order" maxLength={40} placeholder="#1084" aria-invalid={bad('order')} className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-topic`} className={label}>Topic</label>
          <select id={`${id}-topic`} name="topic" defaultValue={defaultTopic ?? CONTACT_TOPICS[0]} className={field}>
            {CONTACT_TOPICS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-message`} className={label}>Message</label>
        <textarea
          id={`${id}-message`}
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={6}
          aria-invalid={bad('message')}
          className="w-full rounded-[6px] border border-[#8F897D] bg-white px-3 py-2 text-base text-chrome-200"
        />
      </div>
      {res && (
        <p role={res.ok ? 'status' : 'alert'} className={`m-0 text-[14px] font-semibold ${res.ok ? 'text-holo-600' : 'text-[#B42318]'}`}>
          {res.message}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="h-12 w-full rounded-[6px] bg-holo-500 px-6 text-[15px] font-semibold text-white hover:bg-holo-600 disabled:opacity-60 sm:w-auto sm:self-start"
      >
        {busy ? 'Sending…' : 'Send message'}
      </button>
    </fetcher.Form>
  );
}
