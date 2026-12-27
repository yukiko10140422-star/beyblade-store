/**
 * Contact form → a private metaobject entry (type vault_contact_message,
 * storefront access NONE). Shopify Flow "Metaobject entry created" →
 * "Send internal email" forwards it to the shop's inbox. Until that Flow is
 * on, messages are still kept in Admin → Content → Metaobjects.
 */
import {adminGraphql, type AdminCtx, type UserError} from '~/lib/admin.server';
export {CONTACT_TOPICS} from '~/lib/contact-topics';

export const CONTACT_TYPE = 'vault_contact_message';

export interface ContactInput {
  store: string;
  storeName: string;
  name: string;
  email: string;
  orderNumber: string;
  topic: string;
  message: string;
  page: string;
  country: string;
}

export async function saveContactMessage(
  ctx: AdminCtx,
  m: ContactInput,
): Promise<boolean> {
  const subject = `[${m.storeName}] ${m.topic} — ${m.name}${m.orderNumber ? ` (${m.orderNumber})` : ''}`;
  const fields: Array<[string, string]> = [
    ['subject', subject.slice(0, 250)],
    ['store', m.store],
    ['name', m.name],
    ['email', m.email],
    ['order_number', m.orderNumber],
    ['topic', m.topic],
    ['message', m.message],
    ['page', m.page],
    ['country', m.country],
  ];
  const d = await adminGraphql<{
    metaobjectCreate: {metaobject: {id: string} | null; userErrors: UserError[]};
  }>(
    ctx,
    `mutation ContactSave($m: MetaobjectCreateInput!) {
      metaobjectCreate(metaobject: $m) { metaobject { id } userErrors { field message } }
    }`,
    {
      m: {
        type: CONTACT_TYPE,
        fields: fields
          .filter(([, v]) => v !== '')
          .map(([key, value]) => ({key, value})),
      },
    },
  );
  if (d.metaobjectCreate.userErrors.length || !d.metaobjectCreate.metaobject) {
    console.error('Contact metaobjectCreate:', JSON.stringify(d.metaobjectCreate.userErrors));
    return false;
  }
  return true;
}
