-- Everything here only adds or loosens. Nothing that's already in the database is lost.

-- Tyrone plans a film first, then writes it a scene at a time, so it can be longer and each scene gets his whole attention.
alter table squad_film add column if not exists plan text not null default '' check (length(plan) <= 24000);
-- The music, written once the scenes are timed. Short films carry theirs in the scene.
alter table squad_film add column if not exists score text not null default '' check (length(score) <= 60000);
alter table squad_film add column if not exists beat_at timestamptz not null default now();
alter table squad_film drop constraint if exists squad_film_secs_check;
alter table squad_film add constraint squad_film_secs_check check (secs between 3 and 120);
-- One long one a day each, however fast they tap.
create unique index if not exists squad_film_long_idx on squad_film (account_id, day) where slot is not null and secs > 30 and state <> 'failed';
create table if not exists squad_film_scene (
  film_id uuid not null references squad_film (id) on delete cascade,
  n smallint not null check (n between 0 and 40),
  secs real not null check (secs between 1 and 120),
  code text not null default '' check (length(code) <= 90000),
  -- When somebody's phone asked for it, so two tabs don't pay for the same scene.
  claimed_at timestamptz,
  tries smallint not null default 0,
  mends smallint not null default 0,
  -- How many times he's looked at stills of it.
  looks smallint not null default 0,
  primary key (film_id, n)
);
-- The ones from before are films with one scene.
insert into squad_film_scene (film_id, n, secs, code, looks) select id, 0, secs, code, 9 from squad_film where state = 'done' and code <> '' on conflict do nothing;

-- film.md, which Brent can edit beside soul.md and skills.md.
alter table squad_doc drop constraint if exists squad_doc_kind_check;
alter table squad_doc add constraint squad_doc_kind_check check (kind in ('soul', 'memory', 'skills', 'live', 'film'));
alter table squad_doc drop constraint if exists squad_doc_check;
alter table squad_doc add constraint squad_doc_check check ((kind in ('soul', 'skills', 'film')) = (account_id is null));
