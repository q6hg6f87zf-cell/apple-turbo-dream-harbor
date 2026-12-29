-- Everything here only adds. Nothing that's already in the database is lost.

-- Moon Dust Brent gives somebody by hand, and why. One tap of "Give" is one batch, and nobody's in the same batch twice, so a tap
-- that's sent again because the signal dropped never pays anybody twice.
create table if not exists squad_bonus (
  id bigint generated always as identity primary key,
  batch uuid not null,
  account_id uuid not null references squad_account (id) on delete cascade,
  dust integer not null check (dust between 1 and 200),
  why text not null check (length(why) between 1 and 200),
  at timestamptz not null default now(),
  seen_at timestamptz,
  thanked boolean not null default false,
  unique (batch, account_id)
);
create index if not exists squad_bonus_account_idx on squad_bonus (account_id, id desc);
create index if not exists squad_bonus_waiting_idx on squad_bonus (account_id) where seen_at is null;
