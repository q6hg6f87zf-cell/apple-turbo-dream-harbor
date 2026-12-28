-- Everything here only adds. Nothing that's already in the database is lost.

-- Roles Brent makes up and hands out. They're a name and a colour beside somebody's name, and never let anybody do anything.
create table if not exists squad_role (
  id bigint generated always as identity primary key,
  name text not null check (length(name) between 1 and 24),
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  place integer not null default 0,
  at timestamptz not null default now()
);
create unique index if not exists squad_role_name_idx on squad_role (lower(name));
create table if not exists squad_role_who (
  role_id bigint not null references squad_role (id) on delete cascade,
  account_id uuid not null references squad_account (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (role_id, account_id)
);
create index if not exists squad_role_who_account_idx on squad_role_who (account_id);

-- A picture that was only ever sent up to be somebody's wallpaper. It goes when the wallpaper does.
alter table squad_media add column if not exists paper boolean not null default false;
