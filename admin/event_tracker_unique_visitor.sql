-- Run once in Supabase SQL Editor (project: pinypmgcawshibcmyxqp).
-- Fixes duplicate (plugin_slug, event_type, visitor_id) rows, then adds a partial unique index.
-- Safe to re-run: dedupe only removes extras; index uses IF NOT EXISTS.

-- 1) Inspect duplicates (optional)
-- select plugin_slug, event_type, visitor_id, count(*) as n
-- from public.event_tracker
-- where visitor_id is not null
-- group by 1, 2, 3
-- having count(*) > 1
-- order by n desc;

-- 2) Keep the oldest row per (plugin_slug, event_type, visitor_id)
delete from public.event_tracker
where id in (
  select id
  from (
    select id,
      row_number() over (
        partition by plugin_slug, event_type, visitor_id
        order by id asc
      ) as rn
    from public.event_tracker
    where visitor_id is not null
  ) ranked
  where rn > 1
);

-- 3) Public count RPC (scripts + plugins)
create or replace function public.get_event_counts(
  p_plugin_slug text,
  p_event_type text
)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::bigint
  from public.event_tracker
  where plugin_slug = p_plugin_slug
    and event_type = p_event_type;
$$;

grant execute on function public.get_event_counts(text, text) to anon, authenticated;

-- 4) Allow script event types if a CHECK exists
alter table public.event_tracker drop constraint if exists event_tracker_event_type_check;

-- 5) Enforce one counted event per visitor per action per slug
create unique index if not exists event_tracker_unique_visitor_action
  on public.event_tracker (plugin_slug, event_type, visitor_id)
  where visitor_id is not null;