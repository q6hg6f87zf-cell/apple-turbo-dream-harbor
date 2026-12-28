-- Everything here only adds. Nothing that's already in the database is touched.

-- A file somebody handed Tyrone. The file itself goes to xAI for Grok to open and is never kept here: only its name, and
-- the number xAI knows it by, so it can be opened again in the same conversation and taken back when they forget it.
create table if not exists squad_paper (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references squad_account (id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  bytes integer not null check (bytes between 1 and 30000000),
  file_id text not null check (length(file_id) between 3 and 200),
  at timestamptz not null default now(),
  gone_at timestamptz not null
);
create index if not exists squad_paper_mine_idx on squad_paper (account_id, at desc);
-- The pieces of one on its way up. They're gone the moment it's whole.
create table if not exists squad_paper_part (
  account_id uuid not null references squad_account (id) on delete cascade,
  key uuid not null,
  i smallint not null check (i between 0 and 15),
  body bytea not null check (octet_length(body) between 1 and 3200000),
  at timestamptz not null default now(),
  primary key (account_id, key, i)
);

-- A video Tyrone wrote. What's kept is the code and what was asked for. The video itself is filmed on whichever phone is watching.
create table if not exists squad_film (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references squad_account (id) on delete cascade,
  key uuid not null,
  day date not null,
  slot smallint check (slot between 1 and 1000),
  shape text not null check (shape in ('16:9', '9:16', '1:1')),
  secs smallint not null check (secs between 3 and 30),
  brief text not null check (length(brief) between 1 and 4000),
  title text not null default '' check (length(title) <= 80),
  code text not null default '' check (length(code) <= 90000),
  state text not null default 'held' check (state in ('held', 'done', 'failed')),
  why text not null default '' check (length(why) <= 40),
  -- How many times he's been back in to fix it.
  mends smallint not null default 0,
  was uuid references squad_film (id) on delete set null,
  thread_id uuid references squad_thread (id) on delete set null,
  turn bigint,
  ticks bigint not null default 0,
  at timestamptz not null default now(),
  done_at timestamptz
);
create unique index if not exists squad_film_slot_idx on squad_film (account_id, day, slot) where slot is not null and state <> 'failed';
create unique index if not exists squad_film_key_idx on squad_film (account_id, key);
create index if not exists squad_film_day_idx on squad_film (day);
create index if not exists squad_film_mine_idx on squad_film (account_id, at desc);

-- Two more things on the bill.
alter table squad_spend drop constraint if exists squad_spend_kind_check;
alter table squad_spend add constraint squad_spend_kind_check check (kind in ('chat', 'campfire', 'fix', 'file', 'film'));

-- A video somebody shares at the campfire, once it's been filmed.
alter table squad_media drop constraint if exists squad_media_mime_check;
alter table squad_media add constraint squad_media_mime_check check (mime in ('image/webp', 'image/jpeg', 'image/png', 'image/gif', 'audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'application/pdf', 'text/plain', 'application/zip-office', 'video/mp4'));

-- Room for a whole document in one answer.
alter table squad_turn drop constraint if exists squad_turn_body_check;
alter table squad_turn add constraint squad_turn_body_check check (length(body) between 1 and 80000);
