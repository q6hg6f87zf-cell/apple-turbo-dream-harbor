-- What's on the card for a link somebody posted: looked up once, and the same for everybody who posts it after.
create table if not exists squad_link (
  key text primary key check (length(key) <= 80),
  kind text not null check (kind in ('youtube', 'tiktok', 'spotify')),
  ref text not null default '',
  url text not null default '',
  title text not null default '',
  by text not null default '',
  media_id uuid references squad_media(id) on delete set null,
  tall boolean not null default false,
  plays boolean not null default false,
  ok boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists squad_link_media_idx on squad_link (media_id) where media_id is not null;
alter table squad_say add column if not exists link text;
create index if not exists squad_say_link_idx on squad_say (link) where link is not null;
