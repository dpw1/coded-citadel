-- Steam Price Tracker: price change history (already-created project).
-- Stores the first observed price, then a row whenever cron sees a different price.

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

alter table price_history enable row level security;

grant all on table price_history to service_role;
grant all on sequence price_history_id_seq to service_role;
