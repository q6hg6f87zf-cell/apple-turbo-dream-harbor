-- Moon Squad site: the website's own copy of the squad's LIVE stats and standings.
--
-- Tyrone (the Discord bot) watches TikTok and does the scoring. After each change
-- he sends one snapshot, and squad_apply_sync() stores it in a single
-- transaction, so a reader never sees half a board.
--
-- Deliberately not stored: gift values, TikTok handles, photos, comment text.
-- Additive only. No existing table is touched.

create table if not exists squad_source (
  source text primary key,
  revision bigint not null,
  sent_at timestamptz not null,
  received_at timestamptz not null default now()
);

create table if not exists squad_live (
  session_id text primary key check (length(session_id) between 4 and 96),
  is_live boolean not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  viewers integer not null default 0 check (viewers >= 0),
  peak_viewers integer not null default 0 check (peak_viewers >= 0),
  likes bigint not null default 0 check (likes >= 0),
  comments integer not null default 0 check (comments >= 0),
  shares integer not null default 0 check (shares >= 0),
  observed_at timestamptz not null
);
create index if not exists squad_live_recent_idx on squad_live (started_at desc);

-- A light in the sky. The key is a one-way hash made by the bot.
create table if not exists squad_person (
  person_key text primary key check (person_key ~ '^moon_[0-9a-f]{18}$'),
  name text not null check (length(name) between 1 and 60),
  updated_at timestamptz not null default now()
);

-- Who is in the Discord server. This is what unlocks names on the site.
create table if not exists squad_member (
  discord_id text primary key check (discord_id ~ '^[0-9]{17,22}$'),
  person_key text references squad_person (person_key) on delete set null,
  name text not null check (length(name) between 1 and 60),
  active boolean not null default true,
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);
create unique index if not exists squad_member_person_uidx on squad_member (person_key) where person_key is not null;

create table if not exists squad_board (
  period text primary key check (period in ('live', 'today', 'week', 'month', 'all')),
  period_key text not null,
  label text not null,
  people integer not null default 0,
  comments bigint not null default 0,
  likes bigint not null default 0,
  shares bigint not null default 0,
  lives integer not null default 0,
  generated_at timestamptz not null
);

create table if not exists squad_board_row (
  period text not null references squad_board (period) on delete cascade,
  person_key text not null references squad_person (person_key) on delete cascade,
  points numeric(14, 1) not null default 0 check (points >= 0),
  comments integer not null default 0 check (comments >= 0),
  likes bigint not null default 0 check (likes >= 0),
  shares integer not null default 0 check (shares >= 0),
  lives integer not null default 0 check (lives >= 0),
  movement integer,
  primary key (period, person_key)
);
create index if not exists squad_board_row_points_idx on squad_board_row (period, points desc);

create or replace function squad_apply_sync(p jsonb) returns jsonb
language plpgsql as $$
declare
  rev bigint := (p ->> 'revision')::bigint;
  sent timestamptz := to_timestamp((p ->> 'sentAt')::double precision / 1000);
  prior bigint;
  b jsonb;
  s jsonb := p -> 'live';
  n integer := 0;
begin
  -- One writer at a time; an older snapshot that arrives late changes nothing.
  perform pg_advisory_xact_lock(hashtext('squad_apply_sync'));
  select revision into prior from squad_source where source = 'tyrone';
  if prior is not null and rev <= prior then
    return jsonb_build_object('applied', false, 'revision', prior);
  end if;

  if jsonb_typeof(s) = 'object' then
    -- Only one LIVE can be on. Close any other that was left open.
    update squad_live set is_live = false, ended_at = coalesce(ended_at, observed_at)
      where is_live and session_id <> s ->> 'id';
    insert into squad_live as l (session_id, is_live, started_at, ended_at, viewers, peak_viewers, likes, comments, shares, observed_at)
    values (
      s ->> 'id', (s ->> 'on')::boolean, to_timestamp((s ->> 'startedAt')::double precision / 1000),
      case when (s ->> 'on')::boolean then null else to_timestamp((s ->> 'endedAt')::double precision / 1000) end,
      (s ->> 'viewers')::integer, (s ->> 'peak')::integer, (s ->> 'likes')::bigint,
      (s ->> 'comments')::integer, (s ->> 'shares')::integer, sent
    )
    on conflict (session_id) do update set
      is_live = excluded.is_live, ended_at = excluded.ended_at, viewers = excluded.viewers,
      peak_viewers = greatest(l.peak_viewers, excluded.peak_viewers), likes = greatest(l.likes, excluded.likes),
      comments = greatest(l.comments, excluded.comments), shares = greatest(l.shares, excluded.shares),
      observed_at = excluded.observed_at;
  else
    update squad_live set is_live = false, ended_at = coalesce(ended_at, observed_at) where is_live;
  end if;

  for b in select value from jsonb_array_elements(coalesce(p -> 'boards', '[]'::jsonb)) loop
    insert into squad_person (person_key, name, updated_at)
      select r ->> 'key', r ->> 'name', now() from jsonb_array_elements(b -> 'rows') r
      on conflict (person_key) do update set name = excluded.name, updated_at = now();
    insert into squad_board (period, period_key, label, people, comments, likes, shares, lives, generated_at)
      values (b ->> 'period', b ->> 'key', b ->> 'label', (b #>> '{totals,people}')::integer, (b #>> '{totals,comments}')::bigint,
        (b #>> '{totals,likes}')::bigint, (b #>> '{totals,shares}')::bigint, (b #>> '{totals,lives}')::integer, sent)
      on conflict (period) do update set period_key = excluded.period_key, label = excluded.label, people = excluded.people,
        comments = excluded.comments, likes = excluded.likes, shares = excluded.shares, lives = excluded.lives, generated_at = excluded.generated_at;
    delete from squad_board_row where period = b ->> 'period';
    insert into squad_board_row (period, person_key, points, comments, likes, shares, lives, movement)
      select b ->> 'period', r ->> 'key', (r ->> 'points')::numeric, (r ->> 'comments')::integer, (r ->> 'likes')::bigint,
        (r ->> 'shares')::integer, (r ->> 'lives')::integer, (r ->> 'movement')::integer
      from jsonb_array_elements(b -> 'rows') r;
    n := n + 1;
  end loop;

  -- The member list is always the whole list, so anyone missing has left.
  -- Their own choice to hide is theirs: a sync never changes it.
  if jsonb_typeof(p -> 'members') = 'array' and jsonb_array_length(p -> 'members') > 0 then
    update squad_member set active = false, person_key = null, updated_at = now()
      where discord_id not in (select m ->> 'discordId' from jsonb_array_elements(p -> 'members') m);
    update squad_member set person_key = null where person_key is not null;
    insert into squad_member (discord_id, person_key, name, active, updated_at)
      select m ->> 'discordId', (select k.person_key from squad_person k where k.person_key = m ->> 'person'), m ->> 'name', true, now()
      from jsonb_array_elements(p -> 'members') m
      on conflict (discord_id) do update set person_key = excluded.person_key, name = excluded.name, active = true, updated_at = now();
  end if;

  -- Someone removed from every board, and not a member, is forgotten.
  delete from squad_person k
    where not exists (select 1 from squad_board_row r where r.person_key = k.person_key)
      and not exists (select 1 from squad_member m where m.person_key = k.person_key)
      and not exists (select 1 from live_visit v where v.person_key = k.person_key)
      and not exists (select 1 from squad_account a where a.person_key = k.person_key);

  insert into squad_source (source, revision, sent_at, received_at) values ('tyrone', rev, sent, now())
    on conflict (source) do update set revision = excluded.revision, sent_at = excluded.sent_at, received_at = now();
  return jsonb_build_object('applied', true, 'revision', rev, 'boards', n);
end $$;
