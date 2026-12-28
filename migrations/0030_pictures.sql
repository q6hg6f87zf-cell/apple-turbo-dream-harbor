-- Everything here only adds. Nothing that's already in the database is touched.

-- Pictures come back bigger than anything a phone sends up, and they're kept whole.
alter table squad_media drop constraint if exists squad_media_body_check;
alter table squad_media add constraint squad_media_body_check check (octet_length(body) between 40 and 16000000);

-- One row for every picture anybody asked for. A row is made before xAI is asked, so it's also the ticket for the day.
create table if not exists squad_image (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references squad_account (id) on delete cascade,
  -- Made up by the page, once per press. The same press sent twice is still one picture.
  key uuid not null,
  -- The day it counts against, by the site's own clock.
  day date not null,
  size text not null check (size in ('1k', '2k')),
  ratio text not null check (length(ratio) between 3 and 6),
  prompt text not null check (length(prompt) between 1 and 4000),
  state text not null default 'held' check (state in ('held', 'done', 'failed')),
  why text not null default '' check (length(why) <= 40),
  -- First, second, third of that size today. Nothing for the team, who aren't counted.
  slot smallint check (slot between 1 and 1000),
  thread_id uuid references squad_thread (id) on delete set null,
  turn bigint,
  media_id uuid references squad_media (id) on delete set null,
  -- What xAI says it cost. Ten billion ticks is one US dollar.
  ticks bigint not null default 0,
  at timestamptz not null default now(),
  done_at timestamptz
);
-- The limit itself: two people, or two taps, can't hold the same slot. A failed one lets go of it.
create unique index if not exists squad_image_slot_idx on squad_image (account_id, day, size, slot) where slot is not null and state <> 'failed';
create unique index if not exists squad_image_key_idx on squad_image (account_id, key);
create index if not exists squad_image_day_idx on squad_image (day);
create index if not exists squad_image_mine_idx on squad_image (account_id, at desc);

-- Whoever Brent's put on the team. Kept by account, so changing a username can't hand it to somebody else.
create table if not exists squad_team (
  account_id uuid primary key references squad_account (id) on delete cascade,
  at timestamptz not null default now()
);

-- What the thinking costs, one line per person, per day, per kind.
create table if not exists squad_spend (
  account_id uuid not null references squad_account (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('chat', 'campfire', 'fix')),
  n integer not null default 0,
  ticks bigint not null default 0,
  primary key (account_id, day, kind)
);
