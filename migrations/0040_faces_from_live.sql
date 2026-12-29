-- People's own TikTok pictures beside their names in the standings and the receipts, and a tally of what each LIVE sent, so somebody
-- who's missing can be told apart from somebody TikTok never sent. Additive only.
create table if not exists live_face (
  person_key text primary key,
  -- Which picture it is, so it's only fetched again when they change it.
  src text not null,
  mime text not null check (mime in ('image/webp', 'image/jpeg', 'image/png')),
  body bytea not null check (octet_length(body) between 60 and 120000),
  stamp text not null,
  at timestamptz not null default now()
);
alter table live_room add column if not exists heard jsonb not null default '{}';
-- Their TikTok is private. Only ever shown as a count, and only to whoever's LIVE it was.
alter table live_guest add column if not exists shut boolean not null default false;

-- Brent's presents can have eggs in them too, up to four, with Moon Dust or without.
alter table squad_bonus add column if not exists eggs integer not null default 0 check (eggs between 0 and 4);
alter table squad_bonus drop constraint if exists squad_bonus_dust_check;
alter table squad_bonus add constraint squad_bonus_dust_check check (dust between 0 and 200 and dust + eggs > 0);
