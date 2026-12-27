-- The site watches Brent's LIVEs itself now, so nothing has to run on Railway. Also: faces, conversations with
-- Tyrone, and who has crossed paths with whom. Additive only.
--
-- Still never stored: what anyone typed in a LIVE, or what a gift was worth to anyone but the score.

-- One listener at a time. Whoever holds the lease is the one counting.
create table if not exists live_ear (
  id integer primary key default 1 check (id = 1),
  holder text not null default '',
  until timestamptz not null default 'epoch',
  tried_at timestamptz not null default 'epoch',
  state text not null default 'new',
  note text not null default ''
);
insert into live_ear (id) values (1) on conflict do nothing;

-- Message ids already counted, so two listeners changing shifts can't count anything twice.
create table if not exists live_seen (
  id text primary key,
  at timestamptz not null default now()
);

create table if not exists live_visit (
  session_id text not null references squad_live (session_id) on delete cascade,
  person_key text not null check (person_key ~ '^moon_[0-9a-f]{18}$'),
  comments integer not null default 0,
  likes bigint not null default 0,
  shares integer not null default 0,
  follows integer not null default 0,
  diamonds bigint not null default 0,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (session_id, person_key)
);
create index if not exists live_visit_person_idx on live_visit (person_key);

-- Two people who spoke to each other or sent each other something. The smaller key always goes first.
create table if not exists live_tie (
  a text not null,
  b text not null,
  mentions integer not null default 0,
  gifts integer not null default 0,
  last_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
create index if not exists live_tie_b_idx on live_tie (b);

-- All-time totals carried over from Tyrone's Railway days, if he ever sends them.
create table if not exists live_base (
  person_key text primary key,
  points numeric(14, 1) not null default 0,
  comments bigint not null default 0,
  likes bigint not null default 0,
  shares bigint not null default 0,
  lives integer not null default 0,
  until timestamptz not null
);

-- Yesterday's places, for the little arrows.
create table if not exists live_rank (
  period text not null,
  person_key text not null,
  rank integer not null,
  taken_at timestamptz not null default now(),
  primary key (period, person_key)
);

create table if not exists squad_face (
  account_id uuid primary key references squad_account (id) on delete cascade,
  mime text not null check (mime in ('image/webp', 'image/jpeg')),
  body bytea not null check (octet_length(body) between 100 and 400000),
  stamp text not null,
  flagged boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists squad_thread (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references squad_account (id) on delete cascade,
  title text not null check (length(title) between 1 and 80),
  updated_at timestamptz not null default now()
);
create index if not exists squad_thread_account_idx on squad_thread (account_id, updated_at desc);
create table if not exists squad_turn (
  id bigint generated always as identity primary key,
  thread_id uuid not null references squad_thread (id) on delete cascade,
  who text not null check (who in ('me', 'tyrone')),
  body text not null check (length(body) between 1 and 8000),
  -- Which thing they said this answers, so a slow answer still lands in the right place.
  answers bigint,
  at timestamptz not null default now()
);
create index if not exists squad_turn_thread_idx on squad_turn (thread_id, id);

-- Typed in the LIVE chat once, this proves a TikTok account is theirs.
alter table squad_account add column if not exists claim text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
create index if not exists squad_account_claim_idx on squad_account (claim);

-- One batch from the listener. Everything in it lands or nothing does.
create or replace function live_take(p jsonb) returns integer
language plpgsql as $$
declare
  sid text := p ->> 'session';
  n integer := 0;
  c integer := 0;
  s integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('live_take'));
  update squad_live set is_live = false, ended_at = coalesce(ended_at, observed_at) where is_live and session_id <> sid;
  insert into squad_live as l (session_id, is_live, started_at, viewers, peak_viewers, likes, observed_at)
    values (sid, true, to_timestamp((p ->> 'startedAt')::double precision / 1000), (p ->> 'viewers')::integer, (p ->> 'viewers')::integer, (p ->> 'likes')::bigint, now())
    on conflict (session_id) do update set is_live = true, ended_at = null, viewers = excluded.viewers,
      peak_viewers = greatest(l.peak_viewers, excluded.viewers), likes = greatest(l.likes, excluded.likes), observed_at = now();

  insert into squad_person (person_key, name, updated_at)
    select distinct on (e.k) e.k, e.n, now() from jsonb_to_recordset(p -> 'events') as e (i text, k text, n text, t text, v bigint) order by e.k
    on conflict (person_key) do update set name = excluded.name, updated_at = now() where squad_person.name <> excluded.name;

  with ev as (
    select distinct on (e.i) e.i, e.k, e.t, e.v from jsonb_to_recordset(p -> 'events') as e (i text, k text, n text, t text, v bigint) order by e.i
  ), fresh as (
    insert into live_seen (id) select i from ev on conflict do nothing returning id
  ), mine as (
    select ev.* from ev join fresh on fresh.id = ev.i
  ), put as (
    insert into live_visit as x (session_id, person_key, comments, likes, shares, follows, diamonds)
      select sid, k, count(*) filter (where t = 'c'), coalesce(sum(v) filter (where t = 'l'), 0), count(*) filter (where t = 's'), count(*) filter (where t = 'f'), coalesce(sum(v) filter (where t = 'g'), 0)
      from mine group by k
      on conflict (session_id, person_key) do update set comments = x.comments + excluded.comments, likes = x.likes + excluded.likes,
        shares = x.shares + excluded.shares, follows = x.follows + excluded.follows, diamonds = x.diamonds + excluded.diamonds, last_at = now()
      returning 1
  )
  select count(*), count(*) filter (where t = 'c'), count(*) filter (where t = 's') into n, c, s from mine;
  update squad_live set comments = comments + c, shares = shares + s where session_id = sid;

  with ev as (
    select distinct on (e.i) e.i, least(e.a, e.b) as a, greatest(e.a, e.b) as b, e.t from jsonb_to_recordset(p -> 'ties') as e (i text, a text, b text, t text) where e.a <> e.b order by e.i
  ), fresh as (
    insert into live_seen (id) select i from ev on conflict do nothing returning id
  )
  insert into live_tie as x (a, b, mentions, gifts)
    select ev.a, ev.b, count(*) filter (where t = 'm'), count(*) filter (where t = 'g') from ev join fresh on fresh.id = ev.i group by ev.a, ev.b
    on conflict (a, b) do update set mentions = x.mentions + excluded.mentions, gifts = x.gifts + excluded.gifts, last_at = now();
  return n;
end $$;

-- Points for one person in one LIVE. The same sum Tyrone used (moon-standings-v1); content.tsx says it in words.
create or replace function live_points(v live_visit) returns numeric
language sql immutable as $$
  select least(20, v.comments / 5) + least(20, v.shares * 2) + case when v.follows > 0 then 10 else 0 end
    + case when v.comments + v.shares + v.follows > 0 then 5 else 0 end + v.diamonds / 10.0
$$;

-- Works out all five boards again from what was counted. Days and weeks turn over on Brent's clock.
create or replace function live_boards() returns void
language plpgsql as $$
declare
  tz constant text := 'America/Edmonton';
  here timestamp := now() at time zone tz;
  r record;
begin
  perform pg_advisory_xact_lock(hashtext('live_boards'));
  -- Once a day, remember where everyone stood.
  if not exists (select 1 from live_rank where taken_at > now() - interval '20 hours') then
    delete from live_rank;
    insert into live_rank (period, person_key, rank)
      select period, person_key, rank() over (partition by period order by points desc) from squad_board_row where points > 0 and period <> 'live';
  end if;
  for r in
    select 'live' as period, coalesce((select session_id from squad_live where is_live order by started_at desc limit 1), 'none') as key, 'This LIVE' as label, null::timestamptz as since
    union all select 'today', to_char(here, 'YYYY-MM-DD'), 'Today', date_trunc('day', here) at time zone tz
    union all select 'week', to_char(here, 'IYYY-"W"IW'), 'This week', date_trunc('week', here) at time zone tz
    union all select 'month', to_char(here, 'YYYY-MM'), trim(to_char(here, 'FMMonth')), date_trunc('month', here) at time zone tz
    union all select 'all', 'all', 'All time', '-infinity'::timestamptz
  loop
    delete from squad_board where period = r.period;
    insert into squad_board (period, period_key, label, generated_at) values (r.period, r.key, r.label, now());
    insert into squad_board_row (period, person_key, points, comments, likes, shares, lives, movement)
      select r.period, x.person_key, round(sum(x.points), 1), sum(x.comments), sum(x.likes), sum(x.shares), sum(x.lives), null
      from (
        select v.person_key, live_points(v) as points, v.comments, v.likes, v.shares, 1 as lives
          from live_visit v join squad_live l on l.session_id = v.session_id
          where case when r.period = 'live' then v.session_id = r.key when r.period = 'all' then l.started_at >= coalesce((select max(until) from live_base), '-infinity') else l.started_at >= r.since end
        union all
        select b.person_key, b.points, b.comments, b.likes, b.shares, b.lives from live_base b where r.period = 'all'
      ) x join squad_person k on k.person_key = x.person_key group by x.person_key;
    update squad_board b set people = t.people, comments = t.comments, likes = t.likes, shares = t.shares,
      lives = case when r.period = 'live' then case when r.key = 'none' then 0 else 1 end else (select count(*) from squad_live l where l.started_at >= r.since) end
      from (select count(*) as people, coalesce(sum(q.comments), 0) as comments, coalesce(sum(q.likes), 0) as likes, coalesce(sum(q.shares), 0) as shares from squad_board_row q where q.period = r.period) t
      where b.period = r.period;
    update squad_board_row q set movement = k.rank - z.rank
      from live_rank k, (select person_key, rank() over (order by points desc) as rank from squad_board_row where period = r.period and points > 0) z
      where q.period = r.period and k.period = r.period and k.person_key = q.person_key and z.person_key = q.person_key;
  end loop;
end $$;
