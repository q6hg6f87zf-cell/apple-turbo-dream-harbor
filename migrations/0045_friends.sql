-- Friends: one lantern for each pair, lit once both of them have said yes. Only the two of them ever see it.
create table if not exists squad_friend (
  id bigint generated always as identity primary key,
  -- Whoever asked, and whoever they asked.
  from_id uuid not null references squad_account (id) on delete cascade,
  to_id uuid not null references squad_account (id) on delete cascade,
  asked_at timestamptz not null default now(),
  -- When their phone last rang about it, so asking over and over doesn't ring over and over.
  rung_at timestamptz,
  -- When the second one said yes. Empty until then.
  since timestamptz,
  -- A quiet no. Whoever asked is never told.
  no_at timestamptz,
  -- Whoever asked took it back.
  pulled boolean not null default false,
  -- Whoever asked has seen that it was answered.
  told boolean not null default false,
  check (from_id <> to_id)
);
create unique index if not exists squad_friend_pair_idx on squad_friend (least(from_id, to_id), greatest(from_id, to_id));
create index if not exists squad_friend_from_idx on squad_friend (from_id);
create index if not exists squad_friend_to_idx on squad_friend (to_id);

-- Somebody who's been shut out by somebody else. It works both ways, and it's never announced.
create table if not exists squad_block (
  by_id uuid not null references squad_account (id) on delete cascade,
  who_id uuid not null references squad_account (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (by_id, who_id),
  check (by_id <> who_id)
);
create index if not exists squad_block_who_idx on squad_block (who_id);
create index if not exists squad_five_pair_idx on squad_five (from_id, to_id);
create index if not exists squad_note_from_idx on squad_note (from_id);
create index if not exists squad_dash_pair_idx on squad_dash (from_id, host_id);
