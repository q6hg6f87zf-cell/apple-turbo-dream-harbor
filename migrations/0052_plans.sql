-- Make a plan: something to do and when, in a group or a private chat. What it's called is the message's own words, so it's searched,
-- reported, taken down and wiped like any other message. This only keeps when it is and who's coming.
create table if not exists squad_plan (
  id bigint generated always as identity primary key,
  say_id bigint unique references squad_room_say (id) on delete cascade,
  letter_id bigint unique references squad_letter (id) on delete cascade,
  -- The group it's in, if it's in one.
  room_id uuid references squad_room (id) on delete cascade,
  starts timestamptz not null,
  -- How long before it starts everybody who's in gets reminded, in minutes.
  ahead smallint not null default 15 check (ahead in (0, 15, 60, 1440)),
  ring_at timestamptz not null,
  -- When phones were rung. Empty is not yet, and it's only ever filled in once.
  rung_at timestamptz,
  moved_at timestamptz,
  off_at timestamptz,
  check ((say_id is null) <> (letter_id is null)),
  check ((say_id is null) = (room_id is null))
);
create index if not exists squad_plan_ring_idx on squad_plan (ring_at) where rung_at is null and off_at is null;
create index if not exists squad_plan_room_idx on squad_plan (room_id, starts) where off_at is null;
-- What each of them said to it. Nobody's here till they've answered.
create table if not exists squad_plan_who (
  plan_id bigint not null references squad_plan (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  pick text not null check (pick in ('in', 'maybe', 'no')),
  at timestamptz not null default now(),
  primary key (plan_id, account_id)
);
create index if not exists squad_plan_who_idx on squad_plan_who (account_id) where pick = 'in';
