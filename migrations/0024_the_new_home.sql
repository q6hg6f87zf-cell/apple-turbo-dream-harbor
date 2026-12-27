-- The site stands on its own: what members earn, the campfire where everybody talks, and Brent's own rings. Additive only.

-- "Keep me signed in". Off means the session ends with the visit.
alter table squad_session add column if not exists keep boolean not null default true;

-- What somebody's carrying: Moon Dust, eggs, critters, what they've bought. Rules are in src/lib/home/bag.ts.
-- `rev` goes up on every change, so two taps at once can't both spend the same dust.
create table if not exists squad_purse (
  account_id uuid primary key references squad_account (id) on delete cascade,
  bag jsonb not null default '{}',
  rev integer not null default 0,
  -- The arcade game they're in the middle of. A score only counts if there was time to get it.
  game text check (game in ('run', 'trail')),
  game_at timestamptz,
  updated_at timestamptz not null default now()
);

-- The campfire. No account means Tyrone said it.
create sequence if not exists squad_say_rev;
create table if not exists squad_say (
  id bigint generated always as identity primary key,
  account_id uuid references squad_account (id) on delete cascade,
  body text not null default '' check (length(body) <= 4000),
  reply_to bigint references squad_say (id) on delete set null,
  -- Tyrone's: which message he's answering. Unique, so he answers once.
  answers bigint unique references squad_say (id) on delete cascade,
  thinking boolean not null default false,
  gone boolean not null default false,
  flagged boolean not null default false,
  at timestamptz not null default now(),
  -- Moves up whenever anything about the message changes, so "what's new since N" also finds edits.
  rev bigint not null default nextval('squad_say_rev')
);
create index if not exists squad_say_rev_idx on squad_say (rev);
create index if not exists squad_say_account_idx on squad_say (account_id);
create table if not exists squad_say_mark (
  say_id bigint not null references squad_say (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  mark text not null check (mark in ('heart', 'laugh', 'moon', 'fire', 'wow')),
  primary key (say_id, account_id, mark)
);
alter table squad_account add column if not exists fire_at timestamptz;

-- Profile rings, uploaded by Brent. The file is kept exactly as he sent it, in pieces, and handed back the same.
create table if not exists squad_ring (
  id text primary key default gen_random_uuid()::text,
  name text not null check (length(name) between 1 and 40),
  about text not null default '' check (length(about) <= 400),
  shelf text not null default '' check (length(shelf) <= 40),
  mime text not null check (mime in ('image/png', 'image/webp')),
  side integer not null check (side between 256 and 4096),
  bytes integer not null check (bytes between 100 and 41943040),
  sha text not null check (sha ~ '^[0-9a-f]{64}$'),
  -- The clear circle in the middle and how far the lettering reaches, as percents of the side.
  open numeric(5, 2) not null check (open between 5 and 49.9),
  reach numeric(5, 2) not null check (reach between 5 and 50),
  thumb bytea check (octet_length(thumb) <= 200000),
  -- The two that ship with the site live in public/rings instead of in pieces.
  shipped boolean not null default false,
  ready boolean not null default false,
  retired boolean not null default false,
  at timestamptz not null default now()
);
create table if not exists squad_ring_part (
  ring_id text not null references squad_ring (id) on delete cascade,
  n integer not null check (n between 0 and 19),
  body bytea not null check (octet_length(body) <= 3000000),
  primary key (ring_id, n)
);
insert into squad_ring (id, name, about, shelf, mime, side, bytes, sha, open, reach, shipped, ready, at) values
  ('harvest-moon', 'Harvest Moon', '', '', 'image/webp', 1254, 433214, '659bb8d2bf1f82b1495ce58f4bd912d99bfbad70344186590b46bd5f2888e6ce', 31, 47, true, true, '2026-01-02'),
  ('ravens-midnight', 'Raven''s Midnight', '', '', 'image/webp', 1254, 440950, '8a6d9d80a80b013d95d82701d3ac00763f6d4d941c7fe5f900ba7c6dc2c84b20', 31, 44.5, true, true, '2026-01-01')
  on conflict do nothing;
