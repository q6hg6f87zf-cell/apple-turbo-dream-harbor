-- Everything here only adds or loosens. Nothing that's already in the database is lost.

-- library.md: the squad's own book, which Brent writes and Tyrone looks things up in.
alter table squad_doc drop constraint if exists squad_doc_kind_check;
alter table squad_doc add constraint squad_doc_kind_check check (kind in ('soul', 'memory', 'skills', 'live', 'film', 'library'));
alter table squad_doc drop constraint if exists squad_doc_check;
alter table squad_doc add constraint squad_doc_check check ((kind in ('soul', 'skills', 'film', 'library')) = (account_id is null));
alter table squad_doc drop constraint if exists squad_doc_body_check;
alter table squad_doc add constraint squad_doc_body_check check (length(body) <= 60000);

-- Looking things up and translating are counted beside everything else he costs.
alter table squad_spend drop constraint if exists squad_spend_kind_check;
alter table squad_spend add constraint squad_spend_kind_check check (kind in ('chat', 'campfire', 'fix', 'file', 'film', 'look', 'words'));

-- A campfire message in somebody else's language, so the second person who taps Translate gets it for nothing. `sha` is what it said at the time.
create table if not exists squad_say_tongue (
  say_id bigint not null references squad_say (id) on delete cascade,
  lang text not null check (lang in ('en', 'es', 'fr')),
  sha text not null,
  body text not null check (length(body) <= 4000),
  at timestamptz not null default now(),
  primary key (say_id, lang)
);

-- What somebody made of a video, and the ones Brent wants him to learn from.
alter table squad_film add column if not exists liked smallint not null default 0 check (liked between -1 and 1);
alter table squad_film add column if not exists because text not null default '' check (length(because) <= 40);
alter table squad_film add column if not exists teaches boolean not null default false;
create index if not exists squad_film_teaches_idx on squad_film (at desc) where teaches;
-- One line at a time, what he's learned from his own videos. He reads the best of them before he writes the next one.
create table if not exists squad_film_lesson (
  id bigint generated always as identity primary key,
  key text not null unique,
  body text not null check (length(body) between 8 and 220),
  skill text not null default '' check (length(skill) <= 20),
  -- Where it came from: something that broke, something he saw in his own stills, or Brent.
  origin text not null check (origin in ('broke', 'saw', 'brent')),
  times integer not null default 1,
  off boolean not null default false,
  at timestamptz not null default now()
);
