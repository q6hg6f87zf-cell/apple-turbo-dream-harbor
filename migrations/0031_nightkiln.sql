-- Everything here only adds. Nothing that's already in the database is touched.

-- How a picture began: from words alone, from changing one they had, from a sketch, or with something to go by.
alter table squad_image add column if not exists kind text not null default 'new';
alter table squad_image add column if not exists refs uuid[] not null default '{}';
alter table squad_image add column if not exists style text not null default '';
alter table squad_image drop constraint if exists squad_image_kind_check;
alter table squad_image add constraint squad_image_kind_check check (kind in ('new', 'change', 'sketch', 'like') and cardinality(refs) <= 3 and length(style) <= 20);

-- A small copy for lists and chats, so a wall of pictures isn't a wall of downloads.
alter table squad_media add column if not exists small bytea;
-- Where the real one is, once it's moved out of the database into the bucket. Empty means it's still in "body".
alter table squad_media add column if not exists kept text not null default '';
alter table squad_media add column if not exists bytes integer not null default 0;
alter table squad_media drop constraint if exists squad_media_body_check;
alter table squad_media add constraint squad_media_body_check check (octet_length(body) between 40 and 16000000 or (kept <> '' and bytes >= 40));
alter table squad_media drop constraint if exists squad_media_small_check;
alter table squad_media add constraint squad_media_small_check check (small is null or octet_length(small) between 40 and 160000);
create index if not exists squad_media_big_idx on squad_media (at) where kept = '';

-- Files in the bucket whose row is gone. Somebody deleted their account, say. They're cleared out of the bucket too.
create table if not exists squad_scrap (
  path text primary key,
  at timestamptz not null default now()
);
create or replace function squad_media_gone() returns trigger language plpgsql as $$
begin
  if old.kept <> '' then insert into squad_scrap (path) values (old.kept) on conflict do nothing; end if;
  return old;
end $$;
drop trigger if exists squad_media_gone on squad_media;
create trigger squad_media_gone after delete on squad_media for each row execute function squad_media_gone();
