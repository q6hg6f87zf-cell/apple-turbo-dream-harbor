-- How many tokens each kind of answer sent, and how many of them xAI had cached.
alter table squad_spend add column if not exists prompt_tokens bigint not null default 0;
alter table squad_spend add column if not exists cached_tokens bigint not null default 0;
alter table squad_spend add column if not exists completion_tokens bigint not null default 0;

-- Scheduled runs, so a cron that fires twice does its work once.
create table if not exists squad_schedule (
  name text primary key,
  at timestamptz not null default now(),
  done boolean not null default false
);

-- Work sent to xAI's Batch API, collected by a later run.
create table if not exists squad_batch (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('memory', 'weekly', 'daily')),
  batch_id text not null unique,
  at timestamptz not null default now(),
  collected_at timestamptz
);
create table if not exists squad_batch_item (
  batch bigint not null references squad_batch (id) on delete cascade,
  request_id text not null,
  account_id uuid not null references squad_account (id) on delete cascade,
  source_id bigint,
  source_hash text not null default '',
  applied_at timestamptz,
  done boolean not null default false,
  primary key (batch, request_id)
);

-- Background work gets its own line on the bill.
alter table squad_spend drop constraint if exists squad_spend_kind_check;
alter table squad_spend add constraint squad_spend_kind_check check (kind in ('chat', 'campfire', 'fix', 'file', 'film', 'look', 'words', 'scheduled'));
