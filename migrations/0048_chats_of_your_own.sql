-- Answering and fixing a private message, the way it works everywhere else.
alter table squad_letter add column if not exists reply_to bigint references squad_letter (id) on delete set null;
alter table squad_letter add column if not exists edited boolean not null default false;
-- What it said first, once it's been changed. Only ever for a report, and it goes with the rest after thirty days.
alter table squad_letter add column if not exists was text;
create index if not exists squad_letter_re_idx on squad_letter (reply_to) where reply_to is not null;
alter table squad_room_say add column if not exists was text;
-- When a reaction was held down for a big one. A private message has one from each side, the rest have a row each.
alter table squad_letter add column if not exists big_from timestamptz;
alter table squad_letter add column if not exists big_to timestamptz;
alter table squad_say_mark add column if not exists big timestamptz;
alter table squad_room_mark add column if not exists big timestamptz;
-- What's behind a chat for one person and nobody else.
alter table squad_letter_seat add column if not exists back jsonb;
alter table squad_room_seat add column if not exists back jsonb;
-- What's behind a private chat for both of them.
create table if not exists squad_letter_look (
  low_id uuid not null references squad_account (id) on delete cascade,
  high_id uuid not null references squad_account (id) on delete cascade,
  back jsonb,
  by_id uuid references squad_account (id) on delete set null,
  at timestamptz not null default now(),
  primary key (low_id, high_id),
  check (low_id < high_id)
);
-- The updates chat: one group everybody on the site can read. Brent decides who can write in it.
alter table squad_room add column if not exists kind text not null default '' check (kind in ('', 'news'));
alter table squad_room add column if not exists open boolean not null default false;
create unique index if not exists squad_room_news_idx on squad_room (kind) where kind <> '';
