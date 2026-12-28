-- Emails that are proved, Discord as a way in, the Stories app, squad scores, and a log of anything that breaks. Only adds.
alter table squad_account alter column email drop not null;
alter table squad_account alter column pass_hash drop not null;
alter table squad_account add column if not exists email_ok boolean not null default false;

-- Codes sent by email. Only a hash is kept, and only for twenty minutes.
create table if not exists squad_code (
  account_id uuid not null references squad_account (id) on delete cascade,
  why text not null check (why in ('verify', 'reset')),
  code_hash text not null,
  tries int not null default 0,
  sent_at timestamptz not null default now(),
  primary key (account_id, why)
);

-- A still from a GIF, so Tyrone can see what's in it.
alter table squad_media add column if not exists still bytea;

create table if not exists squad_story (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 80),
  about text not null default '' check (length(about) <= 600),
  art text not null default '',
  -- Whose story it is.
  shelf text not null default 'squad' check (shelf in ('tyrone', 'georgie', 'squad')),
  poster_id uuid references squad_media (id) on delete set null,
  place int not null default 0,
  gone boolean not null default false,
  at timestamptz not null default now()
);
create table if not exists squad_episode (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references squad_story (id) on delete cascade,
  title text not null check (length(title) between 1 and 100),
  about text not null default '' check (length(about) <= 1000),
  kind text not null check (kind in ('file', 'youtube', 'tiktok')),
  src text not null check (length(src) between 1 and 300),
  poster_id uuid references squad_media (id) on delete set null,
  seconds int not null default 0,
  w int not null default 0,
  h int not null default 0,
  live boolean not null default false,
  gone boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists squad_episode_story_idx on squad_episode (story_id, at);
create table if not exists squad_watch (
  episode_id uuid not null references squad_episode (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  spot int not null default 0,
  done boolean not null default false,
  loved boolean not null default false,
  at timestamptz not null default now(),
  primary key (episode_id, account_id)
);
insert into squad_story (id, title, about, art, place, shelf) values
  ('00000000-0000-4000-8000-000000000001', 'Tyrone, the series', 'One robot, one wheel, and a porch that keeps getting visitors.', '/stories/art-series.jpg', 1, 'tyrone'),
  ('00000000-0000-4000-8000-000000000005', 'Georgie, the mini series', 'He''s small, he squeaks, and he has places to be.', '/stories/art-georgie.jpg', 2, 'georgie'),
  ('00000000-0000-4000-8000-000000000002', 'The Moon Squad timeline', 'How the squad came together, told as one film.', '/stories/art-timeline.jpg', 3, 'squad'),
  ('00000000-0000-4000-8000-000000000003', 'LIVE nights', 'The best moments, saved after the lights go down.', '/stories/art-live.jpg', 4, 'squad'),
  ('00000000-0000-4000-8000-000000000004', 'The porch', 'Short notes and behind-the-scenes bits from Brent and Tyrone.', '/stories/art-cabin.jpg', 5, 'squad')
on conflict (id) do nothing;

-- A third game with a score.
alter table squad_purse drop constraint if exists squad_purse_game_check;
alter table squad_purse add constraint squad_purse_game_check check (game in ('run', 'trail', 'hop'));

-- Best scores by day. '1970-01-01' is the best ever.
create table if not exists squad_score (
  game text not null,
  day date not null,
  account_id uuid not null references squad_account (id) on delete cascade,
  score int not null,
  at timestamptz not null default now(),
  primary key (game, day, account_id)
);
create index if not exists squad_score_board_idx on squad_score (game, day, score);
create table if not exists squad_puzzle (
  account_id uuid not null references squad_account (id) on delete cascade,
  day date not null,
  started_at timestamptz not null default now(),
  ms int,
  primary key (account_id, day)
);

-- What went wrong, grouped, so Brent hears about it before anybody has to tell him.
create table if not exists squad_oops (
  key text primary key,
  place text not null,
  said text not null,
  phone text not null default '',
  n int not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
