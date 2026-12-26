import type { Session } from '@supabase/supabase-js';
import type { AudioMode } from '../types';
import type { VideoPreset } from './platforms';
import type { Lang } from './i18n';
import { getSupabaseClient } from './supabase';

export type PaymentGatewayId = 'sandbox' | 'toyyibpay' | 'billplz' | 'stripe';
export type OrderItemId = 'rm10' | 'rm30' | 'rm50' | 'rm100' | 'rm1000' | 'vip_annual';

export interface CreditPack {
  id: Exclude<OrderItemId, 'vip_annual'>;
  priceMyr: number;
  usdApprox: string;
  baseCredits: number;
  bonusCredits: number;
  totalCredits: number;
  senPerCredit: string;
  popular?: boolean;
}

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: 'rm10',
    priceMyr: 10,
    usdApprox: '2.35',
    baseCredits: 100,
    bonusCredits: 0,
    totalCredits: 100,
    senPerCredit: '10.0',
  },
  {
    id: 'rm30',
    priceMyr: 30,
    usdApprox: '7.05',
    baseCredits: 300,
    bonusCredits: 30,
    totalCredits: 330,
    senPerCredit: '9.1',
  },
  {
    id: 'rm50',
    priceMyr: 50,
    usdApprox: '11.75',
    baseCredits: 500,
    bonusCredits: 75,
    totalCredits: 575,
    senPerCredit: '8.7',
    popular: true,
  },
  {
    id: 'rm100',
    priceMyr: 100,
    usdApprox: '23.50',
    baseCredits: 1000,
    bonusCredits: 200,
    totalCredits: 1200,
    senPerCredit: '8.3',
  },
  {
    id: 'rm1000',
    priceMyr: 1000,
    usdApprox: '235.00',
    baseCredits: 10000,
    bonusCredits: 300,
    totalCredits: 10300,
    senPerCredit: '9.7',
  },
];

export const PAYMENT_GATEWAYS: Array<{ id: PaymentGatewayId; label: string; hint: string }> = [
  { id: 'sandbox', label: 'Sandbox Test', hint: 'Instant credit' },
  { id: 'toyyibpay', label: 'ToyyibPay', hint: 'MYR FPX' },
  { id: 'billplz', label: 'Billplz', hint: 'MYR FPX' },
  { id: 'stripe', label: 'Stripe MY', hint: 'Cards / FPX' },
];

export interface VipLaunchConfig {
  id: number;
  regular_price_myr: number;
  launch_price_myr: number;
  total_seats: number;
  claimed_seats: number;
}

export interface MemberProfile {
  user_id: string;
  email: string;
  display_name: string | null;
  tier: 'standard' | 'vip';
  vip_expires_at: string | null;
  credits_balance: number;
  referral_code: string;
  referred_by: string | null;
  preferred_lang: Lang;
  created_at: string;
  updated_at: string;
}

export interface CreditTransaction {
  id: number;
  user_id: string;
  kind:
    | 'signup_bonus'
    | 'topup'
    | 'vip_upgrade'
    | 'generation_debit'
    | 'generation_refund'
    | 'partner_commission';
  credits_delta: number;
  amount_myr: number;
  gateway: string;
  gateway_ref: string | null;
  status: string;
  description: string;
  created_at: string;
}

export interface PartnerCommission {
  id: number;
  partner_user_id: string;
  referred_user_id: string;
  source_transaction_id: number;
  commission_rate: number;
  commission_credits: number;
  commission_myr: number;
  created_at: string;
}

export const REFERRAL_STORAGE_KEY = 'snapstudio_referral_code';

export function captureReferralFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref')?.trim().toUpperCase();
    if (ref && /^[A-Z0-9]{6,24}$/.test(ref)) {
      localStorage.setItem(REFERRAL_STORAGE_KEY, ref);
      return ref;
    }
    return localStorage.getItem(REFERRAL_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearStoredReferral(): void {
  try {
    localStorage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isVipActive(profile: MemberProfile | null): boolean {
  if (!profile || profile.tier !== 'vip') return false;
  if (!profile.vip_expires_at) return true;
  return new Date(profile.vip_expires_at).getTime() > Date.now();
}

export function calculateGenerationCost(
  preset: VideoPreset,
  slideCount: number,
  audioMode: AudioMode,
  vip: boolean
): { vipCost: number; standardCost: number; activeCost: number } {
  let vipCost = 1;
  if (slideCount > 3 || preset.aspectRatio === '16:9') vipCost = 2;
  if (slideCount > 6) vipCost = 3;
  if (audioMode !== 'none') vipCost += 1;
  vipCost = Math.min(5, Math.max(1, vipCost));
  const standardCost = Math.ceil(vipCost * 1.2);
  return {
    vipCost,
    standardCost,
    activeCost: vip ? vipCost : standardCost,
  };
}

export async function getCurrentSession(): Promise<Session | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session;
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  displayName?: string;
  referralCode?: string;
}): Promise<{ session: Session | null; needsConfirmation: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { session: null, needsConfirmation: false, error: 'Supabase is not configured.' };

  const { data, error } = await client.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: {
        display_name: params.displayName?.trim() || undefined,
        referral_code: params.referralCode?.trim().toUpperCase() || undefined,
      },
    },
  });

  if (error) return { session: null, needsConfirmation: false, error: error.message };
  return {
    session: data.session,
    needsConfirmation: Boolean(data.user && !data.session),
  };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ session: Session | null; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { session: null, error: 'Supabase is not configured.' };

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) return { session: null, error: error.message };
  return { session: data.session };
}

export async function signOutMember(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function fetchVipLaunchConfig(): Promise<VipLaunchConfig> {
  const fallback: VipLaunchConfig = {
    id: 1,
    regular_price_myr: 99,
    launch_price_myr: 49.5,
    total_seats: 120,
    claimed_seats: 84,
  };
  const client = getSupabaseClient();
  if (!client) return fallback;
  const { data, error } = await client.from('vip_launch_config').select('*').eq('id', 1).maybeSingle();
  if (error || !data) return fallback;
  return {
    id: Number(data.id),
    regular_price_myr: Number(data.regular_price_myr),
    launch_price_myr: Number(data.launch_price_myr),
    total_seats: Number(data.total_seats),
    claimed_seats: Number(data.claimed_seats),
  };
}

export async function ensureMemberProfile(
  referralCode?: string | null
): Promise<MemberProfile | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.rpc('ensure_member_profile', {
    p_referral_code: referralCode || null,
  });
  if (error) {
    console.warn('ensure_member_profile failed:', error.message);
    return null;
  }
  return data as MemberProfile;
}

export async function updateMemberLang(userId: string, lang: Lang): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client
    .from('member_profiles')
    .update({ preferred_lang: lang })
    .eq('user_id', userId);
}

export async function fetchCreditTransactions(limit = 25): Promise<CreditTransaction[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from('credit_transactions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data as CreditTransaction[];
}

export async function fetchPartnerCommissions(limit = 25): Promise<PartnerCommission[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from('partner_commissions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data as PartnerCommission[];
}

export async function completeSandboxOrder(
  itemId: OrderItemId,
  gateway: PaymentGatewayId
): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase is not configured.' };
  const { data, error } = await client.rpc('sandbox_complete_order', {
    p_item_id: itemId,
    p_gateway: gateway,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: data as Record<string, unknown> };
}

export async function debitGenerationCredits(
  credits: number,
  description: string
): Promise<{ ok: boolean; transactionId?: number; balance?: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase is not configured.' };
  const { data, error } = await client.rpc('debit_generation_credits', {
    p_credits: credits,
    p_description: description,
  });
  if (error) return { ok: false, error: error.message };
  const res = data as { ok: boolean; transaction_id: number; credits_balance: number };
  return { ok: true, transactionId: res.transaction_id, balance: res.credits_balance };
}

export async function refundGenerationCredits(
  transactionId: number,
  reason: string
): Promise<{ ok: boolean; balance?: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase is not configured.' };
  const { data, error } = await client.rpc('refund_generation_credits', {
    p_transaction_id: transactionId,
    p_reason: reason,
  });
  if (error) return { ok: false, error: error.message };
  const res = data as { ok: boolean; credits_balance: number };
  return { ok: true, balance: res.credits_balance };
}
