-- Private schema for internal auth triggers (not exposed to Data API)
create schema if not exists app_private;

-- Member profiles linked to Supabase Auth users
create table if not exists public.member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  tier text not null default 'standard' check (tier in ('standard', 'vip')),
  vip_expires_at timestamptz,
  credits_balance integer not null default 10 check (credits_balance >= 0),
  referral_code text not null unique check (char_length(referral_code) between 6 and 24),
  referred_by uuid references public.member_profiles(user_id) on delete set null,
  preferred_lang text not null default 'en' check (preferred_lang in ('en', 'bm')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint no_self_referral check (referred_by is null or referred_by <> user_id)
);

create index if not exists idx_member_profiles_referred_by
  on public.member_profiles (referred_by);

-- Singleton launch offer configuration for Annual VIP pass
create table if not exists public.vip_launch_config (
  id integer primary key check (id = 1),
  regular_price_myr numeric(10,2) not null default 99.00,
  launch_price_myr numeric(10,2) not null default 49.50,
  total_seats integer not null default 120,
  claimed_seats integer not null default 84 check (claimed_seats >= 0 and claimed_seats <= total_seats),
  updated_at timestamptz not null default now()
);

insert into public.vip_launch_config (id, regular_price_myr, launch_price_myr, total_seats, claimed_seats)
values (1, 99.00, 49.50, 120, 84)
on conflict (id) do nothing;

-- Immutable credit ledger
create table if not exists public.credit_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.member_profiles(user_id) on delete cascade,
  kind text not null check (kind in ('signup_bonus', 'topup', 'vip_upgrade', 'generation_debit', 'generation_refund', 'partner_commission')),
  credits_delta integer not null,
  amount_myr numeric(10,2) not null default 0.00,
  gateway text not null default 'sandbox' check (gateway in ('sandbox', 'toyyibpay', 'billplz', 'stripe', 'system')),
  gateway_ref text,
  status text not null default 'completed' check (status in ('pending', 'completed', 'failed', 'refunded')),
  description text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_credit_transactions_user_created
  on public.credit_transactions (user_id, created_at desc);

-- Partner / Affiliate commission records (20% standard, 25% VIP)
create table if not exists public.partner_commissions (
  id bigint generated always as identity primary key,
  partner_user_id uuid not null references public.member_profiles(user_id) on delete cascade,
  referred_user_id uuid not null references public.member_profiles(user_id) on delete cascade,
  source_transaction_id bigint not null references public.credit_transactions(id) on delete cascade,
  commission_rate numeric(4,2) not null check (commission_rate in (0.20, 0.25)),
  commission_credits integer not null check (commission_credits >= 0),
  commission_myr numeric(10,2) not null check (commission_myr >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_partner_commissions_partner_created
  on public.partner_commissions (partner_user_id, created_at desc);

create index if not exists idx_partner_commissions_referred
  on public.partner_commissions (referred_user_id);

create index if not exists idx_partner_commissions_source_tx
  on public.partner_commissions (source_transaction_id);

-- Enable Row Level Security on all tables
alter table public.member_profiles enable row level security;
alter table public.vip_launch_config enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.partner_commissions enable row level security;

-- Least-privilege grants
revoke all on public.vip_launch_config from public, anon, authenticated;
grant select on public.vip_launch_config to anon, authenticated;

revoke all on public.member_profiles from public, anon, authenticated;
grant select on public.member_profiles to authenticated;
grant update (display_name, preferred_lang) on public.member_profiles to authenticated;

revoke all on public.credit_transactions from public, anon, authenticated;
grant select on public.credit_transactions to authenticated;

revoke all on public.partner_commissions from public, anon, authenticated;
grant select on public.partner_commissions to authenticated;

-- RLS policies
create policy vip_launch_config_select on public.vip_launch_config
  for select to anon, authenticated
  using (id = 1);

create policy member_profiles_select on public.member_profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy member_profiles_update on public.member_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy credit_transactions_select on public.credit_transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy partner_commissions_select on public.partner_commissions
  for select to authenticated
  using ((select auth.uid()) = partner_user_id);

-- Helper: generate a unique 8-char uppercase referral code
create or replace function app_private.generate_referral_code(p_seed uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_try integer := 0;
begin
  loop
    v_code := upper(substr(replace(md5(p_seed::text || ':' || clock_timestamp()::text || ':' || v_try::text), '-', ''), 1, 8));
    exit when not exists (select 1 from public.member_profiles where referral_code = v_code);
    v_try := v_try + 1;
  end loop;
  return v_code;
end;
$$;

-- Internal auth trigger: auto-create profile + 10 starter credits on signup
create or replace function app_private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref_code text;
  v_input_ref text;
  v_referred_by uuid;
  v_display_name text;
begin
  v_ref_code := app_private.generate_referral_code(new.id);
  v_input_ref := upper(nullif(trim(coalesce(new.raw_user_meta_data ->> 'referral_code', '')), ''));
  v_display_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');

  if v_input_ref is not null then
    select user_id into v_referred_by
    from public.member_profiles
    where referral_code = v_input_ref and user_id <> new.id
    limit 1;
  end if;

  insert into public.member_profiles (user_id, email, display_name, referral_code, referred_by, credits_balance)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(v_display_name, split_part(coalesce(new.email, 'member'), '@', 1)),
    v_ref_code,
    v_referred_by,
    10
  )
  on conflict (user_id) do nothing;

  if found then
    insert into public.credit_transactions (user_id, kind, credits_delta, amount_myr, gateway, status, description)
    values (new.id, 'signup_bonus', 10, 0.00, 'system', 'completed', 'Welcome starter credits (+10)');
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_snapstudio on auth.users;
create trigger on_auth_user_created_snapstudio
  after insert on auth.users
  for each row execute function app_private.handle_new_auth_user();

-- Idempotent profile bootstrapper for authenticated users
create or replace function public.ensure_member_profile(p_referral_code text default null)
returns public.member_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.member_profiles;
  v_email text;
  v_display text;
  v_input_ref text;
  v_referred_by uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_profile from public.member_profiles where user_id = v_uid;

  if not found then
    select email, nullif(trim(coalesce(raw_user_meta_data ->> 'display_name', '')), '')
    into v_email, v_display
    from auth.users
    where id = v_uid;

    v_input_ref := upper(nullif(trim(coalesce(p_referral_code, '')), ''));
    if v_input_ref is not null then
      select user_id into v_referred_by
      from public.member_profiles
      where referral_code = v_input_ref and user_id <> v_uid
      limit 1;
    end if;

    insert into public.member_profiles (user_id, email, display_name, referral_code, referred_by, credits_balance)
    values (
      v_uid,
      coalesce(v_email, ''),
      coalesce(v_display, split_part(coalesce(v_email, 'member'), '@', 1)),
      app_private.generate_referral_code(v_uid),
      v_referred_by,
      10
    )
    returning * into v_profile;

    insert into public.credit_transactions (user_id, kind, credits_delta, amount_myr, gateway, status, description)
    values (v_uid, 'signup_bonus', 10, 0.00, 'system', 'completed', 'Welcome starter credits (+10)');
  end if;

  return v_profile;
end;
$$;

-- Authoritative sandbox checkout completing top-ups, VIP launch offer, and partner commissions
create or replace function public.sandbox_complete_order(
  p_item_id text,
  p_gateway text default 'sandbox'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.member_profiles;
  v_partner public.member_profiles;
  v_cfg public.vip_launch_config;
  v_gateway text;
  v_amount_myr numeric(10,2);
  v_base_credits integer := 0;
  v_bonus_credits integer := 0;
  v_total_credits integer := 0;
  v_tx_id bigint;
  v_partner_tx_id bigint;
  v_rate numeric(4,2);
  v_comm_credits integer;
  v_comm_myr numeric(10,2);
  v_is_launch_price boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_gateway := case when p_gateway in ('sandbox', 'toyyibpay', 'billplz', 'stripe') then p_gateway else 'sandbox' end;

  select * into v_profile from public.member_profiles where user_id = v_uid for update;
  if not found then
    v_profile := public.ensure_member_profile(null);
    select * into v_profile from public.member_profiles where user_id = v_uid for update;
  end if;

  if p_item_id = 'vip_annual' then
    select * into v_cfg from public.vip_launch_config where id = 1 for update;
    if v_cfg.claimed_seats < v_cfg.total_seats then
      v_amount_myr := v_cfg.launch_price_myr;
      v_is_launch_price := true;
      update public.vip_launch_config
      set claimed_seats = claimed_seats + 1,
          updated_at = now()
      where id = 1;
    else
      v_amount_myr := v_cfg.regular_price_myr;
    end if;

    update public.member_profiles
    set tier = 'vip',
        vip_expires_at = greatest(coalesce(vip_expires_at, now()), now()) + interval '1 year',
        updated_at = now()
    where user_id = v_uid
    returning * into v_profile;

    insert into public.credit_transactions (user_id, kind, credits_delta, amount_myr, gateway, gateway_ref, status, description, metadata)
    values (
      v_uid,
      'vip_upgrade',
      0,
      v_amount_myr,
      v_gateway,
      'SBX-' || upper(substr(md5(clock_timestamp()::text || v_uid::text), 1, 10)),
      'completed',
      case when v_is_launch_price then 'Annual VIP Pass (50% launch promo)' else 'Annual VIP Pass (regular)' end,
      jsonb_build_object('launch_promo', v_is_launch_price, 'vip_expires_at', v_profile.vip_expires_at)
    )
    returning id into v_tx_id;

    return jsonb_build_object(
      'ok', true,
      'item_id', p_item_id,
      'transaction_id', v_tx_id,
      'amount_myr', v_amount_myr,
      'tier', v_profile.tier,
      'vip_expires_at', v_profile.vip_expires_at,
      'credits_balance', v_profile.credits_balance,
      'launch_promo', v_is_launch_price
    );
  end if;

  case p_item_id
    when 'rm10' then v_amount_myr := 10.00; v_base_credits := 100; v_bonus_credits := 0;
    when 'rm30' then v_amount_myr := 30.00; v_base_credits := 300; v_bonus_credits := 30;
    when 'rm50' then v_amount_myr := 50.00; v_base_credits := 500; v_bonus_credits := 75;
    when 'rm100' then v_amount_myr := 100.00; v_base_credits := 1000; v_bonus_credits := 200;
    when 'rm1000' then v_amount_myr := 1000.00; v_base_credits := 10000; v_bonus_credits := 300;
    else raise exception 'Invalid item_id: %', p_item_id;
  end case;

  v_total_credits := v_base_credits + v_bonus_credits;

  update public.member_profiles
  set credits_balance = credits_balance + v_total_credits,
      updated_at = now()
  where user_id = v_uid
  returning * into v_profile;

  insert into public.credit_transactions (user_id, kind, credits_delta, amount_myr, gateway, gateway_ref, status, description, metadata)
  values (
    v_uid,
    'topup',
    v_total_credits,
    v_amount_myr,
    v_gateway,
    'SBX-' || upper(substr(md5(clock_timestamp()::text || v_uid::text), 1, 10)),
    'completed',
    format('Credit top-up RM%s (+%s credits%s)', v_amount_myr, v_total_credits, case when v_bonus_credits > 0 then format(' incl. %s bonus', v_bonus_credits) else '' end),
    jsonb_build_object('item_id', p_item_id, 'base_credits', v_base_credits, 'bonus_credits', v_bonus_credits)
  )
  returning id into v_tx_id;

  -- Partner commission (25% active VIP, 20% standard) on every top-up
  if v_profile.referred_by is not null and v_profile.referred_by <> v_uid then
    select * into v_partner from public.member_profiles where user_id = v_profile.referred_by for update;
    if found then
      v_rate := case
        when v_partner.tier = 'vip' and (v_partner.vip_expires_at is null or v_partner.vip_expires_at > now())
        then 0.25
        else 0.20
      end;
      v_comm_credits := round(v_total_credits * v_rate)::integer;
      v_comm_myr := round(v_amount_myr * v_rate, 2);

      update public.member_profiles
      set credits_balance = credits_balance + v_comm_credits,
          updated_at = now()
      where user_id = v_partner.user_id;

      insert into public.credit_transactions (user_id, kind, credits_delta, amount_myr, gateway, status, description, metadata)
      values (
        v_partner.user_id,
        'partner_commission',
        v_comm_credits,
        v_comm_myr,
        'system',
        'completed',
        format('Partner commission (%s%%) on referral top-up', round(v_rate * 100)::integer),
        jsonb_build_object('source_transaction_id', v_tx_id, 'referred_user_id', v_uid)
      )
      returning id into v_partner_tx_id;

      insert into public.partner_commissions (
        partner_user_id, referred_user_id, source_transaction_id, commission_rate, commission_credits, commission_myr
      ) values (
        v_partner.user_id, v_uid, v_tx_id, v_rate, v_comm_credits, v_comm_myr
      );
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'item_id', p_item_id,
    'transaction_id', v_tx_id,
    'amount_myr', v_amount_myr,
    'credits_added', v_total_credits,
    'bonus_credits', v_bonus_credits,
    'credits_balance', v_profile.credits_balance,
    'tier', v_profile.tier
  );
end;
$$;

-- Atomic generation debit with upfront validation
create or replace function public.debit_generation_credits(
  p_credits integer,
  p_description text default 'Video Studio export'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_new_balance integer;
  v_tx_id bigint;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if p_credits is null or p_credits < 1 or p_credits > 50 then
    raise exception 'Invalid credit amount';
  end if;

  update public.member_profiles
  set credits_balance = credits_balance - p_credits,
      updated_at = now()
  where user_id = v_uid and credits_balance >= p_credits
  returning credits_balance into v_new_balance;

  if not found then
    raise exception 'Insufficient credits';
  end if;

  insert into public.credit_transactions (user_id, kind, credits_delta, amount_myr, gateway, status, description)
  values (v_uid, 'generation_debit', -p_credits, round(p_credits * 0.10, 2), 'system', 'completed', coalesce(nullif(trim(p_description), ''), 'Video Studio export'))
  returning id into v_tx_id;

  return jsonb_build_object(
    'ok', true,
    'transaction_id', v_tx_id,
    'credits_balance', v_new_balance
  );
end;
$$;

-- Automatic refund if a generation export fails (idempotent per debit tx)
create or replace function public.refund_generation_credits(
  p_transaction_id bigint,
  p_reason text default 'Automatic refund: export failed'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tx public.credit_transactions;
  v_refund_amount integer;
  v_new_balance integer;
  v_refund_tx_id bigint;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_tx
  from public.credit_transactions
  where id = p_transaction_id and user_id = v_uid and kind = 'generation_debit' and status = 'completed'
  for update;

  if not found then
    raise exception 'Eligible debit transaction not found or already refunded';
  end if;

  v_refund_amount := abs(v_tx.credits_delta);

  update public.credit_transactions
  set status = 'refunded'
  where id = v_tx.id;

  update public.member_profiles
  set credits_balance = credits_balance + v_refund_amount,
      updated_at = now()
  where user_id = v_uid
  returning credits_balance into v_new_balance;

  insert into public.credit_transactions (user_id, kind, credits_delta, amount_myr, gateway, status, description, metadata)
  values (
    v_uid,
    'generation_refund',
    v_refund_amount,
    round(v_refund_amount * 0.10, 2),
    'system',
    'completed',
    coalesce(nullif(trim(p_reason), ''), 'Automatic refund: export failed'),
    jsonb_build_object('refunded_transaction_id', v_tx.id)
  )
  returning id into v_refund_tx_id;

  return jsonb_build_object(
    'ok', true,
    'refund_transaction_id', v_refund_tx_id,
    'credits_refunded', v_refund_amount,
    'credits_balance', v_new_balance
  );
end;
$$;

-- Restrict RPC execution strictly to authenticated users
revoke all on function app_private.generate_referral_code(uuid) from public, anon, authenticated;
revoke all on function app_private.handle_new_auth_user() from public, anon, authenticated;

revoke all on function public.ensure_member_profile(text) from public, anon;
grant execute on function public.ensure_member_profile(text) to authenticated;

revoke all on function public.sandbox_complete_order(text, text) from public, anon;
grant execute on function public.sandbox_complete_order(text, text) to authenticated;

revoke all on function public.debit_generation_credits(integer, text) from public, anon;
grant execute on function public.debit_generation_credits(integer, text) to authenticated;

revoke all on function public.refund_generation_credits(bigint, text) from public, anon;
grant execute on function public.refund_generation_credits(bigint, text) to authenticated;
