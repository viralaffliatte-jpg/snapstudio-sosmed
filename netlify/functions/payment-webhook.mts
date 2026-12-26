import type { Config } from '@netlify/functions';
import { getEnv } from './lib/security.mts';

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const gateway = (url.searchParams.get('gateway') || 'unknown').toLowerCase();
  const rawBody = await req.text();

  // Stripe signature check (if STRIPE_WEBHOOK_SECRET is configured)
  if (gateway === 'stripe') {
    const secret = getEnv('STRIPE_WEBHOOK_SECRET');
    const sigHeader = req.headers.get('stripe-signature');
    if (secret) {
      if (!sigHeader) {
        return Response.json({ error: 'Missing Stripe-Signature header.' }, { status: 401 });
      }
      const parts = Object.fromEntries(
        sigHeader.split(',').map((pair) => {
          const [k, v] = pair.split('=');
          return [k, v ?? ''];
        })
      );
      if (!parts.t || !parts.v1) {
        return Response.json({ error: 'Malformed Stripe-Signature header.' }, { status: 401 });
      }
      const expected = await hmacSha256Hex(secret, `${parts.t}.${rawBody}`);
      if (!timingSafeEqual(expected, parts.v1)) {
        return Response.json({ error: 'Invalid Stripe webhook signature.' }, { status: 401 });
      }
    }
  }

  // Billplz X-Signature check (if BILLPLZ_X_SIGNATURE_KEY is configured)
  if (gateway === 'billplz') {
    const xSigKey = getEnv('BILLPLZ_X_SIGNATURE_KEY');
    if (xSigKey) {
      const provided = req.headers.get('x-signature') || '';
      if (!provided) {
        return Response.json({ error: 'Missing Billplz X-Signature header.' }, { status: 401 });
      }
      const params = new URLSearchParams(rawBody);
      const source = Array.from(params.entries())
        .filter(([k]) => k !== 'x_signature')
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}${v}`)
        .join('|');
      const expected = await hmacSha256Hex(xSigKey, source);
      if (!timingSafeEqual(expected, provided)) {
        return Response.json({ error: 'Invalid Billplz X-Signature.' }, { status: 401 });
      }
    }
  }

  const hasServiceKey = Boolean(getEnv('SUPABASE_SERVICE_ROLE_KEY'));

  return new Response(
    JSON.stringify({
      received: true,
      gateway,
      settlementReady: hasServiceKey,
      note: hasServiceKey
        ? 'Webhook verified. Ready for server-side Supabase settlement.'
        : 'Webhook verified/received. Add SUPABASE_SERVICE_ROLE_KEY in Netlify Functions env vars to enable automatic live payment settlement.',
    }),
    {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    }
  );
};

export const config: Config = {
  path: '/api/payment-webhook',
  method: ['POST'],
};
