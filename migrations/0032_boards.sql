-- Everything here only adds. Nothing that's already in the database is touched.

-- Everybody's bulletin board: the whole page, and which of their own pictures are on it, so visitors can open those and no others.
create table if not exists squad_wall (
  account_id uuid primary key references squad_account(id) on delete cascade,
  doc jsonb not null check (octet_length(doc::text) <= 260000),
  pics uuid[] not null default '{}' check (cardinality(pics) <= 80),
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);
create index if not exists squad_wall_pics_idx on squad_wall using gin (pics);

-- One sticker from each visitor. Leaving another swaps it.
create table if not exists squad_wall_stamp (
  account_id uuid not null references squad_account(id) on delete cascade,
  from_id uuid not null references squad_account(id) on delete cascade,
  kind text not null check (length(kind) between 1 and 20),
  at timestamptz not null default now(),
  primary key (account_id, from_id)
);
create index if not exists squad_wall_stamp_at_idx on squad_wall_stamp (account_id, at desc);
