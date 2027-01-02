-- Battles in a LIVE Tyrone's watching, what TikTok shows about somebody on the Standings who has no page here, and gifter levels.
-- Everything here only adds.

-- One battle, from the side of whoever's LIVE it was. Goes with the LIVE's receipts if they take those down.
create table if not exists live_battle (
  id text primary key,
  session_id text not null references live_room (session_id) on delete cascade,
  battle_id text not null,
  sort text not null default 'duel' check (sort in ('duel', 'team', 'many')),
  state text not null default 'on' check (state in ('on', 'over', 'cut')),
  -- Only ever set from TikTok's own "it's over", and only when its result and its scores agree. Blank means nobody knows.
  won text not null default '' check (won in ('', 'won', 'lost', 'drew')),
  final boolean not null default false,
  started_at timestamptz not null,
  ends_at timestamptz,
  ended_at timestamptz,
  ours bigint not null default 0,
  theirs bigint not null default 0,
  -- The hosts in it: [{k, n, u, t, s, me, ours}]
  sides jsonb not null default '[]',
  -- The score as it went, by second since 1970: {"1767300000": [ours, theirs]}
  beats jsonb not null default '{}',
  -- TikTok's own clock on the newest score in here.
  clock bigint not null default 0,
  observed_at timestamptz not null default now()
);
create index if not exists live_battle_session_idx on live_battle (session_id, started_at desc);
create index if not exists live_battle_started_idx on live_battle (started_at desc);
-- Who pitched in, and how. Points are TikTok's battle points, which it only gives for the few who sent the most.
create table if not exists live_rally (
  battle text not null references live_battle (id) on delete cascade,
  person_key text not null,
  name text not null default '',
  handle text not null default '',
  comments integer not null default 0,
  likes bigint not null default 0,
  shares integer not null default 0,
  follows integer not null default 0,
  points bigint not null default 0,
  primary key (battle, person_key)
);

-- A batch from the listener. Hearing it twice, late, or from two listeners at once changes nothing.
create or replace function battle_take(p jsonb) returns integer
language plpgsql as $$
declare
  sid text := p ->> 'session';
  f record;
  n integer := 0;
begin
  if not exists (select 1 from live_room where session_id = sid) then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('battle' || sid));
  for f in select * from jsonb_to_recordset(p -> 'fights') as e (b text, sort text, state text, won text, final boolean, s bigint, e bigint, ours bigint, theirs bigint, sides jsonb, beats jsonb, hands jsonb, w bigint) loop
    n := n + 1;
    insert into live_battle as x (id, session_id, battle_id, sort, state, won, final, started_at, ends_at, ended_at, ours, theirs, sides, beats, clock)
      values (sid || ':' || f.b, sid, f.b, f.sort, f.state, f.won, f.final, to_timestamp(f.s::double precision / 1000), case when f.e > 0 then to_timestamp(f.e::double precision / 1000) end,
        case when f.state <> 'on' then now() end, f.ours, f.theirs, f.sides, f.beats, f.w)
      on conflict (id) do update set
        started_at = least(x.started_at, excluded.started_at),
        ends_at = greatest(x.ends_at, excluded.ends_at),
        -- Over is over. And once TikTok's had its last word, nothing heard afterwards changes it.
        state = case when x.state = 'on' then excluded.state else x.state end,
        ended_at = coalesce(x.ended_at, excluded.ended_at),
        won = case when x.final then x.won else excluded.won end,
        final = x.final or excluded.final,
        sort = case when jsonb_array_length(excluded.sides) >= jsonb_array_length(x.sides) then excluded.sort else x.sort end,
        ours = case when not x.final and (excluded.final or excluded.clock >= x.clock) then excluded.ours else x.ours end,
        theirs = case when not x.final and (excluded.final or excluded.clock >= x.clock) then excluded.theirs else x.theirs end,
        -- A listener who came in half way may not have been told who's who. Names we had stay.
        sides = case when not x.final and (excluded.final or excluded.clock >= x.clock) and jsonb_array_length(excluded.sides) >= jsonb_array_length(x.sides) then
          (select jsonb_agg(case when s.v ->> 'n' <> '' then s.v else s.v || coalesce((select jsonb_build_object('n', o.v ->> 'n', 'u', o.v ->> 'u') from jsonb_array_elements(x.sides) o (v) where o.v ->> 'k' = s.v ->> 'k' limit 1), '{}') end order by s.i)
             from jsonb_array_elements(excluded.sides) with ordinality s (v, i))
          else (select jsonb_agg(case when o.v ->> 'n' <> '' then o.v else o.v || coalesce((select jsonb_build_object('n', s.v ->> 'n', 'u', s.v ->> 'u') from jsonb_array_elements(excluded.sides) s (v) where o.v ->> 'k' = s.v ->> 'k' limit 1), '{}') end order by o.i)
             from jsonb_array_elements(x.sides) with ordinality o (v, i)) end,
        beats = case when x.final then excluded.beats || x.beats else x.beats || excluded.beats end,
        clock = greatest(x.clock, excluded.clock), observed_at = now();
    insert into live_rally as r (battle, person_key, name, points)
      select sid || ':' || f.b, h.k, max(h.n), max(h.p) from jsonb_to_recordset(f.hands) as h (k text, n text, p bigint) group by h.k
      on conflict (battle, person_key) do update set points = greatest(r.points, excluded.points), name = case when r.name = '' then excluded.name else r.name end;
  end loop;
  with ev as (
    select distinct on (e.i, e.b) e.* from jsonb_to_recordset(p -> 'rally') as e (i text, b text, k text, n text, u text, t text, v bigint) where exists (select 1 from live_battle x where x.id = sid || ':' || e.b) order by e.i, e.b
  ), fresh as (
    insert into live_seen (id) select 'b:' || i from ev on conflict do nothing returning id
  )
  insert into live_rally as r (battle, person_key, name, handle, comments, likes, shares, follows)
    select sid || ':' || ev.b, ev.k, max(ev.n), max(coalesce(ev.u, '')), count(*) filter (where t = 'c'), coalesce(sum(v) filter (where t = 'l'), 0), count(*) filter (where t = 's'), count(*) filter (where t = 'f')
      from ev join fresh on fresh.id = 'b:' || ev.i group by ev.b, ev.k
    on conflict (battle, person_key) do update set name = excluded.name, handle = case when excluded.handle <> '' then excluded.handle else r.handle end,
      comments = r.comments + excluded.comments, likes = r.likes + excluded.likes, shares = r.shares + excluded.shares, follows = r.follows + excluded.follows;
  return n;
end $$;

-- What TikTok shows anybody about somebody Tyrone met in a LIVE who has no page here. Looked up when a member opens their card, and
-- kept a day, so the free allowance goes a long way. "quiet" is a private account, or one TikTok won't show: nothing about it is kept.
create table if not exists tiktok_card (
  person_key text primary key check (person_key ~ '^moon_[0-9a-f]{18}$'),
  handle text not null,
  state text not null check (state in ('ok', 'quiet', 'gone')),
  card jsonb not null default '{}',
  -- A bigger copy of their picture than the boards need.
  mime text,
  body bytea check (octet_length(body) <= 400000),
  stamp text not null default '',
  at timestamptz not null default now()
);

-- TikTok's own gifter level, off the badge beside somebody's name in Brent's LIVEs.
create table if not exists live_grade (
  person_key text primary key check (person_key ~ '^moon_[0-9a-f]{18}$'),
  level smallint not null check (level between 1 and 50),
  at timestamptz not null
);
create or replace function grade_take(p jsonb) returns integer
language plpgsql as $$
declare
  n integer := 0;
begin
  insert into live_grade as g (person_key, level, at)
    select distinct on (e.k) e.k, e.lv, to_timestamp(e.w::double precision / 1000) from jsonb_to_recordset(p) as e (k text, lv smallint, w bigint) order by e.k, e.w desc
    on conflict (person_key) do update set level = excluded.level, at = excluded.at where excluded.at >= g.at;
  get diagnostics n = row_count;
  return n;
end $$;

-- The nightly copies leave these cards out: they're TikTok's, and they fill themselves up again.
create or replace function squad_tables() returns table (name text, depth integer) language sql stable as $$
  with recursive t as (
    select c.oid, c.relname::text as name from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and c.relname not in ('_migrations', 'squad_back', 'squad_session', 'squad_code', 'squad_try', 'squad_paper_part', 'squad_scrap', 'squad_oops', 'squad_here',
        'live_seen', 'live_ear', 'live_face', 'tiktok_card', 'hollow_command_receipt', 'tyrone_identity_claim')
  ), d as (
    select oid, 0 as depth from t
    union
    select f.conrelid, d.depth + 1 from d join pg_constraint f on f.contype = 'f' and f.confrelid = d.oid and f.conrelid <> f.confrelid where d.depth < 40
  )
  select t.name, max(d.depth)::integer from t join d on d.oid = t.oid group by t.name
$$;
