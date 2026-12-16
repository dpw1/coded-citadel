-- Steam Price Tracker — Stripe subscriptions (no login).
-- Run in the dedicated SPT Supabase SQL Editor after steam-price-tracker.sql.

alter table subscribers
  add column if not exists plan text not null default 'basic',
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_subscription_id text,
  add column if not exists plan_until timestamptz;

alter table subscribers drop constraint if exists subscribers_plan_check;
alter table subscribers
  add constraint subscribers_plan_check check (plan in ('basic', 'plus', 'pro'));

create table if not exists public.spt_stripe_license_pending (
  id uuid primary key default gen_random_uuid(),
  license_key text not null unique,
  checkout_session_id text unique,
  device_id text,
  email text,
  plan text not null default 'plus',
  interval text not null default 'yearly',
  subscription_id text,
  customer_id text,
  status text not null default 'pending',
  test_mode boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists spt_stripe_license_pending_device_idx
  on public.spt_stripe_license_pending (device_id);

create table if not exists public.spt_stripe_license_device_grants (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  license_key text not null,
  subscription_id text,
  customer_id text,
  customer_email text,
  plan text not null default 'plus',
  grant_until timestamptz,
  is_lifetime boolean not null default false,
  stripe_status text,
  is_subscribed boolean not null default false,
  test_mode boolean not null default false,
  is_active boolean not null default true,
  activated_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (device_id, license_key)
);

create index if not exists spt_stripe_license_device_grants_device_idx
  on public.spt_stripe_license_device_grants (device_id);

create index if not exists spt_stripe_license_device_grants_email_idx
  on public.spt_stripe_license_device_grants (customer_email);

create table if not exists public.spt_stripe_subscription_device_grants (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  subscription_id text not null,
  customer_id text,
  customer_email text,
  plan text not null default 'plus',
  is_subscribed boolean not null default false,
  stripe_status text,
  current_period_end timestamptz,
  grant_until timestamptz,
  test_mode boolean not null default false,
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (device_id, subscription_id)
);

create index if not exists spt_stripe_subscription_device_grants_device_idx
  on public.spt_stripe_subscription_device_grants (device_id);

alter table spt_stripe_license_pending enable row level security;
alter table spt_stripe_license_device_grants enable row level security;
alter table spt_stripe_subscription_device_grants enable row level security;

grant all on table spt_stripe_license_pending to service_role;
grant all on table spt_stripe_license_device_grants to service_role;
grant all on table spt_stripe_subscription_device_grants to service_role;
