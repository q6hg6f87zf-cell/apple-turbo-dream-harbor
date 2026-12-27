-- The site's own accounts. Discord becomes optional: something you can link, not something you need.
-- Additive only. Nothing that already exists is changed.

create table if not exists squad_account (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and length(email) between 5 and 254),
  username text not null check (username ~ '^[a-z0-9_]{3,20}$'),
  pass_hash text not null,
  key_hash text not null,
  is_owner boolean not null default false,
  banned boolean not null default false,
  hidden boolean not null default false,
  discord_id text check (discord_id ~ '^[0-9]{17,22}$'),
  person_key text references squad_person (person_key) on delete set null,
  profile jsonb not null default '{}'::jsonb,
  page jsonb not null default '{}'::jsonb,
  met_at timestamptz,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create unique index if not exists squad_account_email_uidx on squad_account (email);
create unique index if not exists squad_account_username_uidx on squad_account (username);
create unique index if not exists squad_account_discord_uidx on squad_account (discord_id) where discord_id is not null;
create unique index if not exists squad_account_person_uidx on squad_account (person_key) where person_key is not null;

-- Only the fingerprint of a session is kept, so a copy of this table can't log anyone in.
create table if not exists squad_session (
  token_hash text primary key,
  account_id uuid not null references squad_account (id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists squad_session_account_idx on squad_session (account_id);

-- Counts tries, so nobody can guess passwords all day. Keys are fingerprints, never raw addresses.
create table if not exists squad_try (
  key text primary key,
  n integer not null default 1,
  resets_at timestamptz not null
);

create table if not exists squad_five (
  from_id uuid not null references squad_account (id) on delete cascade,
  to_id uuid not null references squad_account (id) on delete cascade,
  on_day date not null default current_date,
  primary key (from_id, to_id, on_day)
);
create index if not exists squad_five_to_idx on squad_five (to_id);

create table if not exists squad_note (
  id uuid primary key default gen_random_uuid(),
  to_id uuid not null references squad_account (id) on delete cascade,
  from_id uuid not null references squad_account (id) on delete cascade,
  body text not null check (length(body) between 1 and 200),
  flagged boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists squad_note_to_idx on squad_note (to_id, created_at desc);

create table if not exists squad_push (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  account_id uuid not null references squad_account (id) on delete cascade,
  p256dh text not null,
  auth text not null
);
create index if not exists squad_push_account_idx on squad_push (account_id);

-- Small settings the site makes for itself: the key pair that signs alerts, the LIVE switch, when the last alert went out.
create table if not exists squad_setting (
  name text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
