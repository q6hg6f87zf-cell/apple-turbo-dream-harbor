-- LIVE receipts, members' own LIVEs, memories, stickers, polls, draws, a calendar and everybody's own home screen.
-- Additive only, and from here on that's a rule with a test behind it (src/lib/home/keep.test.ts): an update never deletes.

-- Language, home screen, and the small yes-or-no choices.
alter table squad_account add column if not exists settings jsonb not null default '{}';
-- The TikTok they proved by typing their code. The one in their profile can be edited, this can't.
alter table squad_account add column if not exists proven text not null default '';

-- One LIVE that Tyrone watched: Brent's (no account) or a member's.
create table if not exists live_room (
  session_id text primary key,
  account_id uuid references squad_account (id) on delete cascade,
  host text not null,
  is_live boolean not null default true,
  started_at timestamptz not null,
  ended_at timestamptz,
  viewers integer not null default 0,
  peak integer not null default 0,
  likes bigint not null default 0,
  comments integer not null default 0,
  shares integer not null default 0,
  follows integer not null default 0,
  gifts integer not null default 0,
  coins bigint not null default 0,
  joins integer not null default 0,
  observed_at timestamptz not null default now()
);
create index if not exists live_room_account_idx on live_room (account_id, started_at desc);
-- What happened, in order: every comment, gift, follow and share. Taps and arrivals are only added up.
create table if not exists live_moment (
  id text primary key,
  session_id text not null references live_room (session_id) on delete cascade,
  person_key text not null,
  name text not null,
  kind text not null check (kind in ('c', 'g', 'f', 's')),
  body text not null default '',
  coins integer not null default 0,
  many integer not null default 1,
  host boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists live_moment_session_idx on live_moment (session_id, at desc, id);
create index if not exists live_moment_person_idx on live_moment (session_id, person_key);
-- Everyone who turned up to one LIVE, added up.
create table if not exists live_guest (
  session_id text not null references live_room (session_id) on delete cascade,
  person_key text not null,
  name text not null,
  comments integer not null default 0,
  likes bigint not null default 0,
  shares integer not null default 0,
  follows integer not null default 0,
  gifts integer not null default 0,
  coins bigint not null default 0,
  best integer not null default 0,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (session_id, person_key)
);
-- How many were watching, minute by minute.
create table if not exists live_crowd (
  session_id text not null references live_room (session_id) on delete cascade,
  at timestamptz not null,
  viewers integer not null,
  likes bigint not null,
  primary key (session_id, at)
);
-- A member's own switch: Tyrone listens to their LIVE until `on_until`.
create table if not exists room_ear (
  account_id uuid primary key references squad_account (id) on delete cascade,
  on_until timestamptz not null default 'epoch',
  holder text not null default '',
  until timestamptz not null default 'epoch',
  tried_at timestamptz not null default 'epoch',
  state text not null default 'new',
  note text not null default ''
);

-- One batch from a listener, for receipts. Everything lands or nothing does, and nothing lands twice.
create or replace function room_take(p jsonb) returns integer
language plpgsql as $$
declare
  sid text := p ->> 'session';
  acc uuid := (p ->> 'account')::uuid;
  total integer;
begin
  perform pg_advisory_xact_lock(hashtext('room' || sid));
  update live_room set is_live = false, ended_at = coalesce(ended_at, observed_at) where is_live and session_id <> sid and account_id is not distinct from acc;
  insert into live_room as l (session_id, account_id, host, started_at, viewers, peak, likes)
    values (sid, acc, p ->> 'host', to_timestamp((p ->> 'startedAt')::double precision / 1000), (p ->> 'viewers')::integer, (p ->> 'viewers')::integer, (p ->> 'likes')::bigint)
    on conflict (session_id) do update set is_live = true, ended_at = null, viewers = excluded.viewers, peak = greatest(l.peak, excluded.viewers), likes = greatest(l.likes, excluded.likes), observed_at = now();
  insert into live_crowd (session_id, at, viewers, likes) values (sid, date_trunc('minute', now()), (p ->> 'viewers')::integer, (p ->> 'likes')::bigint)
    on conflict (session_id, at) do update set viewers = greatest(live_crowd.viewers, excluded.viewers), likes = excluded.likes;
  with ev as (
    select distinct on (e.i) e.* from jsonb_to_recordset(p -> 'events') as e (i text, k text, n text, t text, v bigint, x text, m integer, h boolean, w bigint) order by e.i
  ), fresh as (
    insert into live_seen (id) select 'r:' || i from ev on conflict do nothing returning id
  ), mine as (
    select ev.* from ev join fresh on fresh.id = 'r:' || ev.i
  ), told as (
    insert into live_moment (id, session_id, person_key, name, kind, body, coins, many, host, at)
      select i, sid, k, n, t, coalesce(x, ''), case when t = 'g' then least(v, 2000000000)::integer else 0 end, greatest(1, coalesce(m, 1)), coalesce(h, false), to_timestamp(w::double precision / 1000)
      from mine where t in ('c', 'g', 'f', 's') on conflict do nothing returning 1
  ), sums as (
    insert into live_guest as g (session_id, person_key, name, comments, likes, shares, follows, gifts, coins, best)
      select sid, k, max(n), count(*) filter (where t = 'c'), coalesce(sum(v) filter (where t = 'l'), 0), count(*) filter (where t = 's'), count(*) filter (where t = 'f'),
        coalesce(sum(m) filter (where t = 'g'), 0), coalesce(sum(v) filter (where t = 'g'), 0), coalesce(max(v) filter (where t = 'g'), 0)
      from mine where not coalesce(h, false) group by k
      on conflict (session_id, person_key) do update set name = excluded.name, comments = g.comments + excluded.comments, likes = g.likes + excluded.likes, shares = g.shares + excluded.shares,
        follows = g.follows + excluded.follows, gifts = g.gifts + excluded.gifts, coins = g.coins + excluded.coins, best = greatest(g.best, excluded.best), last_at = now()
      returning 1
  ), room as (
    update live_room r set comments = r.comments + s.c, shares = r.shares + s.s, follows = r.follows + s.f, gifts = r.gifts + s.g, coins = r.coins + s.w, joins = r.joins + s.j
      from (select count(*) filter (where t = 'c') as c, count(*) filter (where t = 's') as s, count(*) filter (where t = 'f') as f, count(*) filter (where t = 'j') as j,
        coalesce(sum(m) filter (where t = 'g'), 0) as g, coalesce(sum(v) filter (where t = 'g'), 0) as w from mine) s where r.session_id = sid returning 1
  )
  select count(*) into total from mine;
  return total;
end $$;

-- Written pages: Tyrone's soul, and what he remembers about each person. A change adds a page, it never writes over one.
create table if not exists squad_doc (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('soul', 'memory')),
  account_id uuid references squad_account (id) on delete cascade,
  body text not null check (length(body) <= 24000),
  by text not null default 'me' check (by in ('me', 'tyrone')),
  at timestamptz not null default now(),
  check ((kind = 'soul') = (account_id is null))
);
create index if not exists squad_doc_idx on squad_doc (kind, account_id, id desc);

-- Photos, GIFs, stickers and voice messages.
create table if not exists squad_media (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references squad_account (id) on delete cascade,
  mime text not null check (mime in ('image/webp', 'image/jpeg', 'image/png', 'image/gif', 'audio/webm', 'audio/mp4', 'audio/ogg')),
  body bytea not null check (octet_length(body) between 40 and 3000000),
  w integer not null default 0,
  h integer not null default 0,
  seconds integer not null default 0,
  at timestamptz not null default now()
);
create index if not exists squad_media_account_idx on squad_media (account_id, at);
create table if not exists squad_sticker (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references squad_account (id) on delete set null,
  media_id uuid not null references squad_media (id) on delete cascade,
  name text not null check (length(name) between 1 and 30),
  used integer not null default 0,
  gone boolean not null default false,
  flagged boolean not null default false,
  at timestamptz not null default now()
);
create table if not exists squad_poll (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references squad_account (id) on delete cascade,
  question text not null check (length(question) between 1 and 200),
  options jsonb not null,
  many boolean not null default false,
  secret boolean not null default false,
  ends_at timestamptz not null,
  told boolean not null default false,
  at timestamptz not null default now()
);
create table if not exists squad_vote (
  poll_id uuid not null references squad_poll (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  pick smallint not null check (pick between 0 and 5),
  primary key (poll_id, account_id, pick)
);
alter table squad_say add column if not exists media_id uuid references squad_media (id) on delete set null;
alter table squad_say add column if not exists sticker_id uuid references squad_sticker (id) on delete set null;
alter table squad_say add column if not exists poll_id uuid references squad_poll (id) on delete cascade;
alter table squad_say add column if not exists event jsonb;
alter table squad_say add column if not exists edited boolean not null default false;
alter table squad_say add column if not exists pinned_at timestamptz;
alter table squad_turn add column if not exists media_id uuid references squad_media (id) on delete set null;

-- Things already celebrated, so nobody's birthday happens twice.
create table if not exists squad_cheer (
  key text primary key,
  at timestamptz not null default now()
);
create table if not exists squad_event (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 80),
  about text not null default '' check (length(about) <= 600),
  link text not null default '' check (length(link) <= 300),
  starts_at timestamptz not null,
  gone boolean not null default false,
  at timestamptz not null default now()
);
create table if not exists squad_event_in (
  event_id uuid not null references squad_event (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  primary key (event_id, account_id)
);

-- Draws. `rule` says how LIVE gifts turn into entries; `result` is every step of what was drawn, so it can be checked later.
create table if not exists squad_draw (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references squad_account (id) on delete cascade,
  title text not null check (length(title) between 1 and 80),
  about text not null default '' check (length(about) <= 400),
  prize text not null default '' check (length(prize) <= 120),
  style text not null check (style in ('wheel', 'hat', 'balls')),
  knockout boolean not null default false,
  winners smallint not null default 1 check (winners between 1 and 10),
  official boolean not null default false,
  rule jsonb,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  result jsonb,
  gone boolean not null default false
);
create index if not exists squad_draw_account_idx on squad_draw (account_id, opened_at desc);
create table if not exists squad_entry (
  id bigint generated always as identity primary key,
  draw_id uuid not null references squad_draw (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  tickets integer not null check (tickets between 1 and 10000),
  at timestamptz not null default now()
);
create index if not exists squad_entry_draw_idx on squad_entry (draw_id);
