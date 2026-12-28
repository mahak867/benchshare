-- Operator-curated synthetic openings only. Add future changes as a new migration.
create table public.schedule_windows (
  id bigint generated always as identity primary key,
  starts_at time without time zone not null,
  ends_at time without time zone not null,
  published boolean not null default false,
  constraint schedule_window_order check (
    starts_at < ends_at and ends_at < time '24:00'
    and extract(second from starts_at)=0 and extract(second from ends_at)=0
  )
);
insert into public.schedule_windows (starts_at, ends_at, published) values
  ('15:15', '16:05',true), ('16:15', '16:50',true);
alter table public.schedule_windows enable row level security;
create policy schedule_windows_anon_read on public.schedule_windows
  for select to anon using (published is true);
grant select (starts_at,ends_at) on public.schedule_windows to anon;
