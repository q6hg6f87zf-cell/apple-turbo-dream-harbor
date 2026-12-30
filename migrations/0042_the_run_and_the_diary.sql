-- Georgie runs from phone to phone, and keeps a diary. Additive only: nothing that's here is touched.

-- Who's got the site open this minute, and whether they're on their home screen. One row each, written over.
create table if not exists squad_here (
  account_id uuid primary key references squad_account (id) on delete cascade,
  at timestamptz not null default now(),
  home boolean not null default false
);
create index if not exists squad_here_at_idx on squad_here (at desc);

-- One Georgie on somebody else's phone. A run that's passed on from friend to friend is a few of these with the same trip.
create table if not exists squad_dash (
  id bigint generated always as identity primary key,
  trip uuid not null default gen_random_uuid(),
  hop smallint not null default 1,
  from_id uuid not null references squad_account (id) on delete cascade,
  host_id uuid not null references squad_account (id) on delete cascade,
  by_id uuid not null references squad_account (id) on delete cascade,
  -- Which way he was going when he left the last screen, and how far down it, so he comes in the same.
  side smallint not null default 1 check (side in (-1, 1)),
  high real not null default 0.8,
  how text not null default 'going' check (how in ('going', 'there', 'done', 'missed')),
  -- What they did while he was there, newest last.
  did jsonb not null default '[]',
  paid boolean not null default false,
  day date not null,
  sent_at timestamptz not null default now(),
  came_at timestamptz,
  went_at timestamptz
);
create index if not exists squad_dash_from_idx on squad_dash (from_id, id desc);
create index if not exists squad_dash_host_idx on squad_dash (host_id, id desc);
-- One visitor on a phone at a time, and one of him in the world. Two people sending at once can't both win.
create unique index if not exists squad_dash_one_host_idx on squad_dash (host_id) where how in ('going', 'there');
create unique index if not exists squad_dash_one_him_idx on squad_dash (from_id) where how in ('going', 'there');

-- A run through everybody's phone. When he's at each one is worked out the moment it starts, so every phone knows ahead of time.
create table if not exists squad_race (
  id uuid primary key default gen_random_uuid(),
  by_id uuid not null references squad_account (id) on delete cascade,
  how text not null default 'gather' check (how in ('gather', 'on', 'done', 'off')),
  made_at timestamptz not null default now(),
  starts_at timestamptz not null,
  ends_at timestamptz,
  step integer not null default 0,
  lanes smallint not null default 1,
  dust integer not null default 0,
  egg boolean not null default false,
  day date not null
);
create index if not exists squad_race_on_idx on squad_race (starts_at desc);
create unique index if not exists squad_race_one_idx on squad_race ((true)) where how in ('gather', 'on');
create table if not exists squad_racer (
  race_id uuid not null references squad_race (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  joined_at timestamptz not null default now(),
  spot integer,
  at timestamptz,
  caught boolean not null default false,
  paid integer not null default 0,
  primary key (race_id, account_id)
);
create index if not exists squad_racer_who_idx on squad_racer (account_id);

-- What really happened to somebody's Georgie, a line each. His diary only ever comes from here.
create table if not exists squad_did (
  id bigint generated always as identity primary key,
  account_id uuid not null references squad_account (id) on delete cascade,
  at timestamptz not null default now(),
  k text not null check (length(k) between 1 and 20),
  d jsonb not null default '{}'
);
create index if not exists squad_did_who_idx on squad_did (account_id, at desc);

-- A page a night.
create table if not exists squad_diary (
  account_id uuid not null references squad_account (id) on delete cascade,
  day date not null,
  page jsonb not null,
  -- Everything before this has been written about.
  upto timestamptz not null default now(),
  read_at timestamptz,
  primary key (account_id, day)
);

-- When a high five was given, to the minute. The old ones only ever had a day.
alter table squad_five add column if not exists at timestamptz;
alter table squad_five alter column at set default now();

-- Who's here this minute is no use to anybody tomorrow, so it stays out of the nightly copy.
create or replace function squad_tables() returns table (name text, depth integer) language sql stable as $$
  with recursive t as (
    select c.oid, c.relname::text as name from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and c.relname not in ('_migrations', 'squad_back', 'squad_session', 'squad_code', 'squad_try', 'squad_paper_part', 'squad_scrap', 'squad_oops', 'squad_here',
        'live_seen', 'live_ear', 'live_face', 'hollow_command_receipt', 'tyrone_identity_claim')
  ), d as (
    select oid, 0 as depth from t
    union
    select f.conrelid, d.depth + 1 from d join pg_constraint f on f.contype = 'f' and f.confrelid = d.oid and f.conrelid <> f.confrelid where d.depth < 40
  )
  select t.name, max(d.depth)::integer from t join d on d.oid = t.oid group by t.name
$$;
