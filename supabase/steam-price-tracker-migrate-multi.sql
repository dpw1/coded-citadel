-- Run in the Steam Price Tracker Supabase SQL editor (already-created project).

alter table alerts drop constraint if exists alerts_subscriber_id_appid_country_code_kind_key;
drop index if exists alerts_one_live_per_subscriber;

create table if not exists tracker_whitelist (
  email      citext primary key,
  created_at timestamptz not null default now()
);

alter table tracker_whitelist enable row level security;

grant all on table tracker_whitelist to service_role;

insert into tracker_whitelist (email)
values ('possesswithin@gmail.com')
on conflict (email) do nothing;
