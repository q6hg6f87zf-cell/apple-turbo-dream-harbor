-- Help tickets, and Georgies dropping in on each other. Only adds.
create table if not exists squad_ticket (
  id uuid primary key default gen_random_uuid(),
  -- Nobody, when it came from somebody who couldn't get in.
  account_id uuid references squad_account (id) on delete cascade,
  contact text not null default '' check (length(contact) <= 254),
  kind text not null check (length(kind) between 1 and 20),
  app text not null default '' check (length(app) <= 20),
  topic text not null default '' check (length(topic) <= 40),
  about_name text not null default '' check (length(about_name) <= 40),
  body text not null check (length(body) between 1 and 2000),
  media_id uuid references squad_media (id) on delete set null,
  device text not null default '' check (length(device) <= 600),
  state text not null default 'new' check (state in ('new', 'looking', 'done')),
  -- Who has something they haven't read yet.
  desk_new boolean not null default true,
  mine_new boolean not null default false,
  at timestamptz not null default now(),
  moved_at timestamptz not null default now()
);
create index if not exists squad_ticket_mine_idx on squad_ticket (account_id, moved_at desc);
create index if not exists squad_ticket_desk_idx on squad_ticket (state, moved_at desc);
create table if not exists squad_ticket_note (
  id bigserial primary key,
  ticket_id uuid not null references squad_ticket (id) on delete cascade,
  desk boolean not null,
  body text not null check (length(body) between 1 and 2000),
  at timestamptz not null default now()
);
create index if not exists squad_ticket_note_idx on squad_ticket_note (ticket_id, id);

-- One Georgie, one porch, one day.
create table if not exists squad_visit (
  guest_id uuid not null references squad_account (id) on delete cascade,
  host_id uuid not null references squad_account (id) on delete cascade,
  day date not null,
  at timestamptz not null default now(),
  primary key (guest_id, day)
);
create index if not exists squad_visit_host_idx on squad_visit (host_id, day);
