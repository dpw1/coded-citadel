-- Steam Price Tracker — dedicated Supabase project.
-- Enable RLS on every table. No anon policies: the Worker uses the service role.
-- Run in SQL Editor of the STEAM PRICE TRACKER project only.

create extension if not exists citext;

create table if not exists subscribers (
  id              uuid primary key default gen_random_uuid(),
  email           citext unique not null,
  verified_at     timestamptz,
  manage_token    uuid not null default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  last_email_at   timestamptz,
  unsubscribed_at timestamptz,
  source          text
);

create table if not exists apps (
  appid          integer primary key,
  name           text not null,
  header_image   text,
  type           text,
  is_free        boolean default false,
  last_seen_at   timestamptz not null default now()
);

create table if not exists app_prices (
  appid            integer references apps(appid) on delete cascade,
  country_code     text not null,
  currency         text not null,
  initial_cents    integer,
  final_cents      integer,
  discount_percent smallint not null default 0,
  checked_at       timestamptz not null default now(),
  primary key (appid, country_code)
);

create table if not exists price_history (
  id            bigserial primary key,
  appid         integer not null,
  country_code  text not null,
  final_cents   integer not null,
  discount_percent smallint not null,
  observed_at   timestamptz not null default now()
);

create index if not exists price_history_app_cc_observed
  on price_history (appid, country_code, observed_at);

create table if not exists alerts (
  id                uuid primary key default gen_random_uuid(),
  subscriber_id     uuid not null references subscribers(id) on delete cascade,
  appid             integer not null references apps(appid),
  country_code      text not null,
  kind              text not null check (kind in ('price','discount')),
  threshold_cents   integer,
  threshold_percent smallint,
  status            text not null default 'pending'
                    check (status in ('pending','active','triggered','paused','deleted')),
  created_at        timestamptz not null default now(),
  triggered_at      timestamptz
);

create index if not exists alerts_status_appid on alerts (status, appid);
create index if not exists alerts_country_status on alerts (country_code, status);
create index if not exists app_prices_checked_at on app_prices (checked_at);

create table if not exists notifications (
  id            uuid primary key default gen_random_uuid(),
  alert_id      uuid not null references alerts(id) on delete cascade,
  kind          text not null,
  provider_id   text,
  price_cents   integer,
  sent_at       timestamptz not null default now()
);

create unique index if not exists notifications_alert_triggered
  on notifications (alert_id)
  where kind = 'triggered';

create table if not exists verifications (
  token       uuid primary key default gen_random_uuid(),
  alert_id    uuid not null references alerts(id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '7 days',
  used_at     timestamptz
);

create table if not exists cron_runs (
  id               bigserial primary key,
  started_at       timestamptz not null default now(),
  finished_at      timestamptz,
  apps_polled      integer not null default 0,
  alerts_matched   integer not null default 0,
  emails_sent      integer not null default 0,
  failures         integer not null default 0,
  notes            text
);

create table if not exists admin_audit_log (
  id          bigserial primary key,
  action      text not null,
  target      text,
  created_at  timestamptz not null default now()
);

alter table subscribers enable row level security;
alter table apps enable row level security;
alter table app_prices enable row level security;
alter table price_history enable row level security;
alter table alerts enable row level security;
alter table notifications enable row level security;
alter table verifications enable row level security;
alter table cron_runs enable row level security;
create table if not exists tracker_whitelist (
  email      citext primary key,
  created_at timestamptz not null default now()
);

insert into tracker_whitelist (email)
values ('possesswithin@gmail.com')
on conflict (email) do nothing;

alter table admin_audit_log enable row level security;
alter table tracker_whitelist enable row level security;

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
