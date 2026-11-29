import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Message, MessageTemplate, Sender, Store } from '@svc/core';

const GRAPH = 'https://graph.facebook.com/v21.0';

/** Live sender for the Meta WhatsApp Cloud API. Token comes from the environment, never from the database. */
export function cloudSender(store: Store): Sender {
  return async (m: Message, tpl?: MessageTemplate) => {
    const token = process.env.WA_ACCESS_TOKEN; const phoneId = store.getSettings().whatsapp.phoneNumberId || process.env.WA_PHONE_NUMBER_ID;
    if (!token || !phoneId) return { ok: false, error: 'WhatsApp is not connected (missing access token or phone number ID)', retryable: false };
    const to = m.toPhone.replace(/\D/g, '');
    const body = tpl && m.templateKey
      ? { messaging_product: 'whatsapp', to, type: 'template', template: {
          name: tpl.metaName, language: { code: tpl.language === 'en' ? 'en' : tpl.language },
          components: [{ type: 'body', parameters: orderedVars(tpl.body).map(k => ({ type: 'text', parameter_name: k, text: (m.vars?.[k] ?? '').slice(0, 1000) || '-' })) }],
        } }
      : { messaging_product: 'whatsapp', to, type: 'text', text: { body: m.body, preview_url: false } };
    const res = await fetch(`${GRAPH}/${phoneId}/messages`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json: any = await res.json().catch(() => ({}));
    if (res.ok && json.messages?.[0]?.id) return { ok: true, providerId: json.messages[0].id };
    const err = json.error?.error_data?.details || json.error?.message || `HTTP ${res.status}`;
    // 4xx other than rate limits will not succeed on retry
    return { ok: false, error: err, retryable: res.status >= 500 || res.status === 429 };
  };
}

/** Variable names in the order they appear in a template body. */
export function orderedVars(body: string) {
  const seen: string[] = []; for (const m of body.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) if (!seen.includes(m[1])) seen.push(m[1]); return seen;
}

/** Simulated sender for demos and staging: accepts everything except numbers ending in 000. */
export const simulatedSender: Sender = async (m) => {
  if (m.toPhone.endsWith('000')) return { ok: false, error: 'Recipient phone number not on WhatsApp', retryable: false };
  return { ok: true, providerId: 'sim.' + m.id };
};

export function verifySignature(raw: Buffer, header: string | undefined) {
  const secret = process.env.WA_APP_SECRET; if (!secret) return true; // not configured: accept (development)
  if (!header?.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', secret).update(raw).digest('hex');
  const a = Buffer.from(header.slice(7)); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Pull statuses and incoming messages out of a webhook payload. */
export function parseWebhook(payload: any) {
  const statuses: { providerId: string; status: 'sent' | 'delivered' | 'read' | 'failed'; error?: string }[] = [];
  const incoming: { from: string; text: string; providerId: string }[] = [];
  for (const e of payload?.entry || []) for (const c of e.changes || []) {
    const v = c.value || {};
    for (const s of v.statuses || []) statuses.push({ providerId: s.id, status: s.status, error: s.errors?.[0]?.title });
    for (const m of v.messages || []) {
      const text = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? `[${m.type}]`;
      incoming.push({ from: '+' + m.from, text, providerId: m.id });
    }
  }
  return { statuses, incoming };
}
