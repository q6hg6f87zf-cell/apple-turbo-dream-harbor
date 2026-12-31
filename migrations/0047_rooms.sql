-- One Messages app: group chats beside private messages and the campfire, and several pictures or files on one message.
-- The rest of what's on a message, after the first. The first stays where it's always been.
alter table squad_say add column if not exists more uuid[] not null default '{}';
create index if not exists squad_say_more_idx on squad_say using gin (more) where more <> '{}';
alter table squad_letter add column if not exists media uuid[] not null default '{}';
alter table squad_letter add column if not exists gif jsonb;
create index if not exists squad_letter_media_idx on squad_letter using gin (media) where media <> '{}';
-- Sent in a private or a group chat. It can't be put anywhere else, and it goes once the message it was on has.
alter table squad_media add column if not exists hush boolean not null default false;
create index if not exists squad_media_hush_idx on squad_media (at) where hush;

create sequence if not exists squad_room_rev;
-- A group. Only the people in it know it's there.
create table if not exists squad_room (
  id uuid primary key default gen_random_uuid(),
  name text not null default '' check (length(name) <= 60),
  back jsonb,
  by_id uuid references squad_account (id) on delete set null,
  at timestamptz not null default now()
);
-- One person's place in one group.
create table if not exists squad_room_seat (
  room_id uuid not null references squad_room (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  keeper boolean not null default false,
  -- They only ever see what's been said since they came in.
  since bigint not null default 0,
  seen bigint not null default 0,
  muted boolean not null default false,
  writing_at timestamptz,
  open_at timestamptz,
  rung_at timestamptz,
  in_at timestamptz not null default now(),
  out_at timestamptz,
  -- Somebody took them out, so only a keeper can bring them back.
  put_out boolean not null default false,
  primary key (room_id, account_id)
);
create index if not exists squad_room_seat_idx on squad_room_seat (account_id) where out_at is null;
create table if not exists squad_room_say (
  id bigint generated always as identity primary key,
  room_id uuid not null references squad_room (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  body text not null default '' check (length(body) <= 2000),
  reply_to bigint references squad_room_say (id) on delete set null,
  media uuid[] not null default '{}',
  sticker_id uuid references squad_sticker (id) on delete set null,
  gif jsonb,
  -- What's asked, the answers, and when it closes. Votes are in their own table.
  poll jsonb,
  link text,
  -- Somebody coming, going, or changing what it's called.
  did jsonb,
  edited boolean not null default false,
  at timestamptz not null default now(),
  -- Taken down. Nobody can read it, but it can be reported for thirty days, and then the words go too.
  gone boolean not null default false,
  gone_at timestamptz,
  nonce text,
  rev bigint not null default nextval('squad_room_rev')
);
create index if not exists squad_room_say_idx on squad_room_say (room_id, id desc);
create index if not exists squad_room_say_rev_idx on squad_room_say (room_id, rev desc);
create index if not exists squad_room_say_re_idx on squad_room_say (reply_to) where reply_to is not null;
create index if not exists squad_room_say_media_idx on squad_room_say using gin (media) where media <> '{}';
create index if not exists squad_room_say_link_idx on squad_room_say (link) where link is not null;
create unique index if not exists squad_room_say_nonce_idx on squad_room_say (account_id, nonce) where nonce is not null;
create table if not exists squad_room_mark (
  say_id bigint not null references squad_room_say (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  mark text not null check (length(mark) between 1 and 40),
  at timestamptz not null default now(),
  primary key (say_id, account_id, mark)
);
create table if not exists squad_room_vote (
  say_id bigint not null references squad_room_say (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  pick smallint not null check (pick between 0 and 5),
  primary key (say_id, account_id, pick)
);
-- Which group a report came from, if it was one.
alter table squad_letter_report add column if not exists room text not null default '' check (length(room) <= 80);
create index if not exists squad_letter_report_pics_idx on squad_letter_report using gin (picked jsonb_path_ops);
