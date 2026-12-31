-- Brent's Fan Club on TikTok: what level somebody's on, as his own LIVEs show it, and the Moon Dust each level has paid.
-- Everything here only adds.

-- One line for each person, by the same one-way key as everything else from a LIVE. `best` only ever goes up. `from_level` is the
-- level they were already on the first time they were seen, or 0 if they were only just starting.
create table if not exists live_fan (
  person_key text primary key check (person_key ~ '^moon_[0-9a-f]{18}$'),
  level smallint not null check (level between 1 and 50),
  best smallint not null check (best between 1 and 50),
  from_level smallint not null check (from_level between 0 and 50),
  asleep boolean not null default false,
  -- TikTok's own count of their points, on the rare day it sends one.
  score bigint,
  -- Which part of the message said so.
  how text not null,
  first_at timestamptz not null default now(),
  at timestamptz not null
);
-- What TikTok itself says a level runs from and to, if it ever does. About the levels, never about a person.
create table if not exists live_fan_rule (
  level smallint primary key check (level between 1 and 50),
  low bigint not null check (low >= 0),
  high bigint not null check (high >= low),
  times integer not null default 1,
  at timestamptz not null default now()
);
-- Every level that's paid out. A TikTok gets paid once for each level, whichever account it's tied to, and so does an account,
-- whichever TikTok it's tied to. Closing the account keeps the line, so joining again doesn't pay twice.
create table if not exists squad_fan_pay (
  person_key text not null,
  level smallint not null check (level between 1 and 50),
  account_id uuid references squad_account (id) on delete set null,
  dust integer not null check (dust between 1 and 100000),
  at timestamptz not null default now(),
  primary key (person_key, level)
);
create unique index if not exists squad_fan_pay_account_idx on squad_fan_pay (account_id, level) where account_id is not null;
-- Which of TikTok's Fan Club fields turned up in a LIVE, counted, with no names. It's how we find out whether the levels can be trusted.
alter table live_room add column if not exists fans jsonb not null default '{}';

-- A batch from the listener. Hearing the same thing twice, or late, or from two listeners at once, changes nothing.
create or replace function fan_take(p jsonb) returns integer
language plpgsql as $$
declare
  n integer := 0;
begin
  insert into live_fan as f (person_key, level, best, from_level, asleep, score, how, at)
    select distinct on (e.k) e.k, e.lv, e.lv, case when e.lv > 1 then e.lv else 0 end, coalesce(e.z, false), e.s, e.how, to_timestamp(e.w::double precision / 1000)
      from jsonb_to_recordset(p -> 'fans') as e (k text, lv smallint, z boolean, s bigint, how text, w bigint) order by e.k, e.w desc
    on conflict (person_key) do update set best = greatest(f.best, excluded.best),
      level = case when excluded.at >= f.at then excluded.level else f.level end,
      asleep = case when excluded.at >= f.at then excluded.asleep else f.asleep end,
      how = case when excluded.at >= f.at then excluded.how else f.how end,
      -- An old count of points says nothing about a new level.
      score = case when excluded.at < f.at then f.score when excluded.score is not null then excluded.score when excluded.level = f.level then f.score end,
      at = greatest(f.at, excluded.at);
  get diagnostics n = row_count;
  insert into live_fan_rule as r (level, low, high)
    select distinct on (e.lv) e.lv, e.lo, e.hi from jsonb_to_recordset(p -> 'rules') as e (lv smallint, lo bigint, hi bigint) order by e.lv
    on conflict (level) do update set low = excluded.low, high = excluded.high, times = r.times + 1, at = now();
  return n;
end $$;
