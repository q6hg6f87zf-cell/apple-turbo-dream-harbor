-- Private messages between friends. Only for people who've passed the age check, and the date they gave is never written down.
alter table squad_account add column if not exists grown_at timestamptz;
alter table squad_account add column if not exists grown_no timestamptz;
create sequence if not exists squad_letter_rev;
create table if not exists squad_letter (
  id bigint generated always as identity primary key,
  from_id uuid not null references squad_account (id) on delete cascade,
  to_id uuid not null references squad_account (id) on delete cascade,
  body text not null default '' check (length(body) <= 2000),
  -- Something from the game: a gift, a visit, a watered garden, a score to beat.
  extra jsonb,
  -- One reaction each.
  mark_from text,
  mark_to text,
  at timestamptz not null default now(),
  -- Taken back. Nobody can read it any more, but it can still be reported for thirty days, and then the words go too.
  gone_at timestamptz,
  nonce text,
  rev bigint not null default nextval('squad_letter_rev'),
  check (from_id <> to_id)
);
create index if not exists squad_letter_pair_idx on squad_letter (least(from_id, to_id), greatest(from_id, to_id), id desc);
create index if not exists squad_letter_rev_idx on squad_letter (least(from_id, to_id), greatest(from_id, to_id), rev);
create index if not exists squad_letter_to_idx on squad_letter (to_id, id desc);
create unique index if not exists squad_letter_nonce_idx on squad_letter (from_id, nonce) where nonce is not null;
create index if not exists squad_letter_dare_idx on squad_letter (to_id) where extra ->> 'k' = 'dare';
-- One person's side of one conversation.
create table if not exists squad_letter_seat (
  account_id uuid not null references squad_account (id) on delete cascade,
  other_id uuid not null references squad_account (id) on delete cascade,
  seen bigint not null default 0,
  cleared bigint not null default 0,
  muted boolean not null default false,
  writing_at timestamptz,
  open_at timestamptz,
  rung_at timestamptz,
  primary key (account_id, other_id)
);
-- What somebody chose to show Brent. Copied out when they report, so it's only ever the ones they picked.
create table if not exists squad_letter_report (
  id bigint generated always as identity primary key,
  by_id uuid references squad_account (id) on delete set null,
  about_id uuid not null references squad_account (id) on delete cascade,
  why text not null check (length(why) between 1 and 20),
  note text not null default '' check (length(note) <= 600),
  picked jsonb not null default '[]',
  at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists squad_letter_report_idx on squad_letter_report (done_at, id desc);
