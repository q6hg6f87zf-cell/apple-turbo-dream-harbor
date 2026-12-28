-- Every gift, one line each, counted as it grows so nothing's lost when a line drops. Also: who somebody is on TikTok,
-- draws that know people and not just names, ring collections, files at the campfire, goals and notes. Additive only.

alter table squad_person add column if not exists handle text not null default '';
alter table live_moment add column if not exists handle text not null default '';
alter table live_guest add column if not exists handle text not null default '';
-- What TikTok itself said this room had been given, for checking ours against.
alter table live_room add column if not exists theirs bigint not null default 0;
alter table room_ear add column if not exists always boolean not null default false;
create index if not exists live_room_started_idx on live_room (started_at desc);
create index if not exists live_guest_person_idx on live_guest (person_key);

-- The ledger. A streak is one line whose count only ever goes up, so hearing it twice, or late, changes nothing.
create table if not exists live_gift (
  id text primary key,
  session_id text not null references live_room (session_id) on delete cascade,
  person_key text not null,
  handle text not null default '',
  name text not null,
  gift_id text not null default '',
  gift text not null,
  pic text not null default '',
  -- Coins for one, how many, and the two multiplied.
  each integer not null default 0,
  many integer not null default 1,
  coins bigint not null default 0,
  done boolean not null default true,
  -- Set when it went to somebody else in the room. Shown, never counted.
  to_name text,
  -- The numbers exactly as TikTok sent them, in case a count is ever questioned.
  raw jsonb not null default '{}',
  at timestamptz not null,
  last_at timestamptz not null default now()
);
create index if not exists live_gift_session_idx on live_gift (session_id, at);
create index if not exists live_gift_person_idx on live_gift (person_key, at);

create or replace function gift_take(p jsonb) returns integer
language plpgsql as $$
declare
  sid text := p ->> 'session';
  ours boolean := coalesce((p ->> 'ours')::boolean, false);
  g record;
  was integer;
  d integer;
  fresh integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('room' || sid));
  update live_room set theirs = greatest(theirs, coalesce((p ->> 'theirs')::bigint, 0)) where session_id = sid;
  for g in select * from jsonb_to_recordset(p -> 'gifts') as e (i text, k text, n text, u text, gid text, x text, pic text, each integer, m integer, f boolean, tn text, w bigint, raw jsonb) loop
    was := null;
    select many into was from live_gift where id = g.i;
    if was is null then
      insert into live_gift (id, session_id, person_key, handle, name, gift_id, gift, pic, each, many, coins, done, to_name, raw, at)
        values (g.i, sid, g.k, coalesce(g.u, ''), g.n, coalesce(g.gid, ''), g.x, coalesce(g.pic, ''), g.each, g.m, g.each::bigint * g.m, coalesce(g.f, true), g.tn, coalesce(g.raw, '{}'), to_timestamp(g.w::double precision / 1000));
      d := g.m;
    else
      d := g.m - was;
      update live_gift set many = greatest(many, g.m), coins = each::bigint * greatest(many, g.m), done = done or coalesce(g.f, true), last_at = now(), raw = coalesce(g.raw, raw) where id = g.i;
    end if;
    continue when d <= 0;
    fresh := fresh + 1;
    insert into live_moment (id, session_id, person_key, name, handle, kind, body, coins, many, at)
      values (g.i, sid, g.k, g.n, coalesce(g.u, ''), 'g', case when g.tn is null then g.x else g.x || ' (' || g.tn || ')' end, case when g.tn is null then least(g.each::bigint * g.m, 2000000000)::integer else 0 end, g.m, to_timestamp(g.w::double precision / 1000))
      on conflict (id) do update set coins = excluded.coins, many = excluded.many;
    continue when g.tn is not null;
    insert into live_guest as x (session_id, person_key, name, handle, gifts, coins, best) values (sid, g.k, g.n, coalesce(g.u, ''), d, g.each::bigint * d, least(g.each::bigint * g.m, 2000000000)::integer)
      on conflict (session_id, person_key) do update set name = excluded.name, handle = case when excluded.handle <> '' then excluded.handle else x.handle end, gifts = x.gifts + excluded.gifts, coins = x.coins + excluded.coins, best = greatest(x.best, excluded.best), last_at = now();
    update live_room set gifts = gifts + d, coins = coins + g.each::bigint * d where session_id = sid;
    if ours then
      insert into squad_person as q (person_key, name, handle, updated_at) values (g.k, g.n, coalesce(g.u, ''), now())
        on conflict (person_key) do update set name = excluded.name, handle = case when excluded.handle <> '' then excluded.handle else q.handle end, updated_at = now();
      insert into live_visit as v (session_id, person_key, diamonds) values (sid, g.k, g.each::bigint * d)
        on conflict (session_id, person_key) do update set diamonds = v.diamonds + excluded.diamonds, last_at = now();
    end if;
  end loop;
  return fresh;
end $$;

-- The same batch as before, now with the TikTok name beside the display name. Gifts go through gift_take.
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
    select distinct on (e.i) e.* from jsonb_to_recordset(p -> 'events') as e (i text, k text, n text, u text, t text, v bigint, x text, h boolean, w bigint) where e.t <> 'g' order by e.i
  ), fresh as (
    insert into live_seen (id) select 'r:' || i from ev on conflict do nothing returning id
  ), mine as (
    select ev.* from ev join fresh on fresh.id = 'r:' || ev.i
  ), told as (
    insert into live_moment (id, session_id, person_key, name, handle, kind, body, host, at)
      select i, sid, k, n, coalesce(u, ''), t, coalesce(x, ''), coalesce(h, false), to_timestamp(w::double precision / 1000)
      from mine where t in ('c', 'f', 's') on conflict do nothing returning 1
  ), sums as (
    insert into live_guest as g (session_id, person_key, name, handle, comments, likes, shares, follows)
      select sid, k, max(n), max(coalesce(u, '')), count(*) filter (where t = 'c'), coalesce(sum(v) filter (where t = 'l'), 0), count(*) filter (where t = 's'), count(*) filter (where t = 'f')
      from mine where not coalesce(h, false) group by k
      on conflict (session_id, person_key) do update set name = excluded.name, handle = case when excluded.handle <> '' then excluded.handle else g.handle end, comments = g.comments + excluded.comments, likes = g.likes + excluded.likes, shares = g.shares + excluded.shares,
        follows = g.follows + excluded.follows, last_at = now()
      returning 1
  ), room as (
    update live_room r set comments = r.comments + s.c, shares = r.shares + s.s, follows = r.follows + s.f, joins = r.joins + s.j
      from (select count(*) filter (where t = 'c') as c, count(*) filter (where t = 's') as s, count(*) filter (where t = 'f') as f, count(*) filter (where t = 'j') as j from mine) s where r.session_id = sid returning 1
  )
  select count(*) into total from mine;
  update squad_person q set handle = e.u from (select distinct on (k) k, u from jsonb_to_recordset(p -> 'events') as x (k text, u text) where u <> '' order by k) e where q.person_key = e.k and q.handle <> e.u;
  return total;
end $$;

-- Draws. The secret that picks the winner is made when the draw is, and its fingerprint is shown from the start. Locking the list
-- deals the numbers. So nobody, Brent and the site included, can lean on the result after seeing who's in it.
alter table squad_draw add column if not exists secret text not null default '';
alter table squad_draw add column if not exists seal text not null default '';
alter table squad_draw add column if not exists deal jsonb;
alter table squad_draw add column if not exists again integer not null default 0;
alter table squad_draw add column if not exists seen boolean not null default true;
alter table squad_draw add column if not exists sent_at timestamptz;
-- An entry can point at a person: a TikTok handle, or an account the host picked.
alter table squad_entry add column if not exists handle text not null default '';
alter table squad_entry add column if not exists account_id uuid references squad_account (id) on delete set null;
create index if not exists squad_person_handle_idx on squad_person (handle) where handle <> '';
create index if not exists live_guest_handle_idx on live_guest (handle) where handle <> '';

-- Goals and notes, under the chat with Tyrone. Private to whoever wrote them.
create table if not exists squad_goal (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references squad_account (id) on delete cascade,
  title text not null check (length(title) between 1 and 80),
  kind text not null check (kind in ('once', 'daily', 'weekly')),
  target integer not null default 1 check (target between 1 and 1000),
  due date,
  by text not null default 'me' check (by in ('me', 'tyrone')),
  done_at timestamptz,
  gone boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists squad_goal_account_idx on squad_goal (account_id);
create table if not exists squad_goal_tick (
  goal_id uuid not null references squad_goal (id) on delete cascade,
  day date not null,
  n integer not null default 0 check (n between 0 and 1000),
  primary key (goal_id, day)
);
create table if not exists squad_jot (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references squad_account (id) on delete cascade,
  body text not null check (length(body) between 1 and 4000),
  pinned boolean not null default false,
  by text not null default 'me' check (by in ('me', 'tyrone')),
  gone boolean not null default false,
  at timestamptz not null default now(),
  moved_at timestamptz not null default now()
);
create index if not exists squad_jot_account_idx on squad_jot (account_id, moved_at desc);

-- Ring collections. A ring already says which one it's in by name; this is what there is to say about the collection itself.
create table if not exists squad_ring_set (
  name text primary key check (length(name) between 1 and 40),
  about text not null default '' check (length(about) <= 600),
  opened_at timestamptz not null default now(),
  retired_at timestamptz,
  place integer not null default 0
);
-- Who's worn which. Whoever had one before it was retired can go on using it.
create table if not exists squad_ring_worn (
  ring_id text not null references squad_ring (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (ring_id, account_id)
);

-- Files at the campfire. What they're called is theirs; what they are is checked by looking inside.
alter table squad_media add column if not exists name text not null default '' check (length(name) <= 120);
alter table squad_media drop constraint if exists squad_media_mime_check;
alter table squad_media add constraint squad_media_mime_check check (mime in ('image/webp', 'image/jpeg', 'image/png', 'image/gif', 'audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'application/pdf', 'text/plain', 'application/zip-office'));
create index if not exists squad_say_media_idx on squad_say (media_id) where media_id is not null;
