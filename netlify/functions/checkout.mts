import type { Config } from '@netlify/functions';
import { getEnv, validatePublicUrl } from './lib/security.mts';

type ItemId = 'rm10' | 'rm30' | 'rm50' | 'rm100' | 'rm1000' | 'vip_annual';
type GatewayId = 'sandbox' | 'toyyibpay' | 'billplz' | 'stripe';

interface CatalogItem {
  id: ItemId;
  name: string;
  amountMyr: number;
  baseCredits: number;
  bonusCredits: number;
  creditsTotal: number;
}

const CATALOG: Record<ItemId, CatalogItem> = {
  rm10: { id: 'rm10', name: '100 Credits Pack', amountMyr: 10.0, baseCredits: 100, bonusCredits: 0, creditsTotal: 100 },
  rm30: { id: 'rm30', name: '330 Credits Pack (+30 Bonus)', amountMyr: 30.0, baseCredits: 300, bonusCredits: 30, creditsTotal: 330 },
  rm50: { id: 'rm50', name: '575 Credits Pack (+75 Bonus)', amountMyr: 50.0, baseCredits: 500, bonusCredits: 75, creditsTotal: 575 },
  rm100: { id: 'rm100', name: '1,200 Credits Pack (+200 Bonus)', amountMyr: 100.0, baseCredits: 1000, bonusCredits: 200, creditsTotal: 1200 },
  rm1000: { id: 'rm1000', name: '10,300 Credits Pack (+300 Bonus)', amountMyr: 1000.0, baseCredits: 10000, bonusCredits: 300, creditsTotal: 10300 },
  vip_annual: { id: 'vip_annual', name: 'Annual VIP Pass (Launch 50% Promo)', amountMyr: 49.5, baseCredits: 0, bonusCredits: 0, creditsTotal: 0 },
};

function isValidItemId(value: unknown): value is ItemId {
  return typeof value === 'string' && value in CATALOG;
}

function isValidGateway(value: unknown): value is GatewayId {
  return value === 'sandbox' || value === 'toyyibpay' || value === 'billplz' || value === 'stripe';
}

export default async (req: Request) => {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const itemId = body.itemId;
  const gateway = isValidGateway(body.gateway) ? body.gateway : 'sandbox';

  if (!isValidItemId(itemId)) {
    return Response.json(
      { error: 'Invalid itemId. Expected rm10, rm30, rm50, rm100, rm1000, or vip_annual.' },
      { status: 400 }
    );
  }

  const item = CATALOG[itemId];
  const amountSen = Math.round(item.amountMyr * 100);
  const rawReturnUrl = typeof body.returnUrl === 'string' ? body.returnUrl : 'https://snapstudio-sosmed.netlify.app/';
  const safeReturnUrl = validatePublicUrl(rawReturnUrl)?.toString() ?? 'https://snapstudio-sosmed.netlify.app/';
  const userEmail = typeof body.userEmail === 'string' && body.userEmail.includes('@') ? body.userEmail : 'member@snapstudio.app';
  const userName = typeof body.userName === 'string' && body.userName.trim() ? body.userName.trim().slice(0, 80) : 'SnapStudio Member';
  const userId = typeof body.userId === 'string' ? body.userId : '';
  const callbackUrl = new URL('/api/payment-webhook?gateway=' + gateway, safeReturnUrl).toString();

  // ToyyibPay FPX / MYR Gateway
  if (gateway === 'toyyibpay') {
    const secretKey = getEnv('TOYYIBPAY_SECRET_KEY');
    const categoryCode = getEnv('TOYYIBPAY_CATEGORY_CODE');
    if (secretKey && categoryCode) {
      const isSandbox = getEnv('TOYYIBPAY_SANDBOX') === 'true';
      const base = isSandbox ? 'https://dev.toyyibpay.com' : 'https://toyyibpay.com';
      const form = new URLSearchParams({
        userSecretKey: secretKey,
        categoryCode,
        billName: item.name.slice(0, 30),
        billDescription: `SnapStudio Sosmed — ${item.name}`,
        billPriceSetting: '1',
        billPayorInfo: '1',
        billAmount: String(amountSen),
        billReturnUrl: safeReturnUrl,
        billCallbackUrl: callbackUrl,
        billExternalReferenceNo: `${userId}:${item.id}:${Date.now()}`,
        billTo: userName,
        billEmail: userEmail,
        billPhone: '0100000000',
        billPaymentChannel: '0',
      });
      const res = await fetch(`${base}/index.php/api/createBill`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
      const data = (await res.json()) as Array<{ BillCode?: string }>;
      const billCode = Array.isArray(data) ? data[0]?.BillCode : undefined;
      if (billCode) {
        return Response.json({
          mode: 'live',
          gateway: 'toyyibpay',
          configuredLive: true,
          itemId: item.id,
          amountMyr: item.amountMyr,
          creditsTotal: item.creditsTotal,
          bonusCredits: item.bonusCredits,
          checkoutUrl: `${base}/${billCode}`,
          reference: billCode,
        });
      }
    }
  }

  // Billplz FPX / MYR Gateway
  if (gateway === 'billplz') {
    const apiKey = getEnv('BILLPLZ_API_KEY');
    const collectionId = getEnv('BILLPLZ_COLLECTION_ID');
    if (apiKey && collectionId) {
      const isSandbox = getEnv('BILLPLZ_SANDBOX') === 'true';
      const base = isSandbox ? 'https://www.billplz-sandbox.com' : 'https://www.billplz.com';
      const auth = btoa(`${apiKey}:`);
      const res = await fetch(`${base}/api/v3/bills`, {
        method: 'POST',
        headers: {
          authorization: `Basic ${auth}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          collection_id: collectionId,
          email: userEmail,
          name: userName,
          amount: amountSen,
          callback_url: callbackUrl,
          redirect_url: safeReturnUrl,
          description: `SnapStudio Sosmed — ${item.name}`,
          reference_1_label: 'Item',
          reference_1: item.id,
          reference_2_label: 'User',
          reference_2: userId,
        }),
      });
      const data = (await res.json()) as { id?: string; url?: string };
      if (res.ok && data.url) {
        return Response.json({
          mode: 'live',
          gateway: 'billplz',
          configuredLive: true,
          itemId: item.id,
          amountMyr: item.amountMyr,
          creditsTotal: item.creditsTotal,
          bonusCredits: item.bonusCredits,
          checkoutUrl: data.url,
          reference: data.id,
        });
      }
    }
  }

  // Stripe Checkout (MYR cards & FPX)
  if (gateway === 'stripe') {
    const stripeSecret = getEnv('STRIPE_SECRET_KEY');
    if (stripeSecret) {
      const form = new URLSearchParams({
        mode: 'payment',
        success_url: `${safeReturnUrl}?checkout=success&item=${item.id}`,
        cancel_url: `${safeReturnUrl}?checkout=cancelled`,
        customer_email: userEmail,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': 'myr',
        'line_items[0][price_data][unit_amount]': String(amountSen),
        'line_items[0][price_data][product_data][name]': `SnapStudio Sosmed — ${item.name}`,
        'metadata[item_id]': item.id,
        'metadata[user_id]': userId,
      });
      const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${stripeSecret}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data = (await res.json()) as { id?: string; url?: string };
      if (res.ok && data.url) {
        return Response.json({
          mode: 'live',
          gateway: 'stripe',
          configuredLive: true,
          itemId: item.id,
          amountMyr: item.amountMyr,
          creditsTotal: item.creditsTotal,
          bonusCredits: item.bonusCredits,
          checkoutUrl: data.url,
          reference: data.id,
        });
      }
    }
  }

  // Sandbox fallback (when sandbox is selected or live gateway env vars are not yet set)
  return new Response(
    JSON.stringify({
      mode: 'sandbox',
      gateway,
      configuredLive: false,
      itemId: item.id,
      name: item.name,
      amountMyr: item.amountMyr,
      baseCredits: item.baseCredits,
      bonusCredits: item.bonusCredits,
      creditsTotal: item.creditsTotal,
      message:
        gateway === 'sandbox'
          ? 'Sandbox mode active: order will be credited immediately for testing.'
          : `${gateway.toUpperCase()} live keys are not configured yet on Netlify. Running in instant Sandbox test mode.`,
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
  path: '/api/checkout',
  method: ['POST'],
};
