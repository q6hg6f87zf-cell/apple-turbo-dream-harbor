-- Everything here only adds. Nothing that's already in the database is lost.

-- Who's looking at a visit right now, and when the host first found out. Null `met_at` means nobody's told them yet.
alter table squad_visit add column if not exists guest_seen timestamptz;
alter table squad_visit add column if not exists host_seen timestamptz;
alter table squad_visit add column if not exists met_at timestamptz;

-- One thing two Georgies did together. Both phones play the same one, from the same row, so nobody sees a different winner.
-- `paid` is the first thing they did that day, and there can only ever be one, so it's only ever paid once.
create table if not exists squad_romp (
  id bigint generated always as identity primary key,
  host_id uuid not null references squad_account (id) on delete cascade,
  guest_id uuid not null references squad_account (id) on delete cascade,
  by_id uuid not null references squad_account (id) on delete cascade,
  kind text not null check (length(kind) between 1 and 20),
  day date not null,
  paid boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists squad_romp_host_idx on squad_romp (host_id, id desc);
create unique index if not exists squad_romp_paid_idx on squad_romp (host_id, guest_id, day) where paid;
create index if not exists squad_romp_guest_idx on squad_romp (guest_id) where paid;
