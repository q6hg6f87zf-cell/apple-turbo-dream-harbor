-- A full copy of the site, taken every night, and the way to put one back. Additive only: nothing that's here is touched.
-- src/lib/home/copies.server.ts does the sealing and the storing. What happens inside the database happens here, in one go or not at all.

-- What people took away on purpose: an account they closed, a conversation or a memory page they had wiped. Only an id, so a copy
-- from before they did it can never bring it back.
create table if not exists squad_gone (
  what text not null check (what in ('account', 'thread', 'memory')),
  id text not null check (length(id) <= 64),
  at timestamptz not null default now(),
  primary key (what, id)
);
-- A copy on its way back in, waiting here until all of it has arrived.
create table if not exists squad_back (
  n integer primary key,
  tbl text not null,
  lines text not null
);

-- Every table that goes in a copy, whatever gets added later, with the ones others point at first. Left out: passes and codes that
-- shouldn't outlive the night, half-sent files, and small caches that fill themselves up again.
create or replace function squad_tables() returns table (name text, depth integer) language sql stable as $$
  with recursive t as (
    select c.oid, c.relname::text as name from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and c.relname not in ('_migrations', 'squad_back', 'squad_session', 'squad_code', 'squad_try', 'squad_paper_part', 'squad_scrap', 'squad_oops',
        'live_seen', 'live_ear', 'live_face', 'hollow_command_receipt', 'tyrone_identity_claim')
  ), d as (
    select oid, 0 as depth from t
    union
    select f.conrelid, d.depth + 1 from d join pg_constraint f on f.contype = 'f' and f.confrelid = d.oid and f.conrelid <> f.confrelid where d.depth < 40
  )
  select t.name, max(d.depth)::integer from t join d on d.oid = t.oid group by t.name
$$;

-- Everything, as lines of JSON. "Stable" is what makes it one moment in time: every table is read as it was when the question was asked.
create or replace function squad_copy() returns table (tbl text, lines text) language plpgsql stable as $$
declare t record; cols text;
begin
  for t in select * from squad_tables() order by depth, name loop
    -- The small copies of pictures are made again by themselves, and the big files are kept beside the copies, once.
    select string_agg(case when t.name = 'squad_ring_part' and a.attname = 'body' then '''''::bytea as body' else format('x.%I', a.attname) end, ', ' order by a.attnum) into cols
      from pg_attribute a where a.attrelid = format('public.%I', t.name)::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
        and not (t.name = 'squad_media' and a.attname in ('small', 'still'));
    return query execute format(
      'select %L::text, string_agg(r.line, E''\n'' order by r.i) from (
         select q.line, q.i, sum(length(q.line)) over (order by q.i) / 1500000 as part from (
           select row_to_json(y)::text as line, row_number() over () as i from (select %s from public.%I x) y) q) r group by r.part', t.name, cols, t.name);
  end loop;
end $$;

-- Puts what's waiting in squad_back in place of what's here. `had` is every table the copy knew about: one that's newer than the copy
-- is left alone. Anything that goes wrong undoes the lot.
create or replace function squad_go_back(had text[]) returns jsonb language plpgsql as $$
declare
  t record; f record; cols text; keys text; same text; sets text; k bigint; put jsonb := '{}'; top bigint; seq text;
begin
  for t in select name from squad_tables() order by name loop execute format('lock table public.%I in exclusive mode', t.name); end loop;
  -- What people took away stays away, whichever of the two knew about it.
  insert into squad_gone select r.* from squad_back b, unnest(string_to_array(b.lines, E'\n')) l, lateral jsonb_populate_record(null::squad_gone, l::jsonb) r where b.tbl = 'squad_gone' on conflict do nothing;
  -- So does anything that was taken down, and anybody who was shown out.
  execute 'create temp table down_ (tbl text, id text) on commit drop';
  for t in select s.name from squad_tables() s where exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = s.name and c.column_name = 'gone' and c.data_type = 'boolean') loop
    execute format('insert into down_ select %L, id::text from public.%I where gone', t.name, t.name);
  end loop;
  execute 'insert into down_ select ''banned'', id::text from squad_account where banned';

  for t in select * from squad_tables() where name = any(had) and name <> 'squad_gone' order by depth, name loop
    execute format('create temp table s_ on commit drop as select * from public.%I with no data', t.name);
    -- Only the columns the copy has. One that was added since keeps its default.
    select string_agg(format('%I', a.attname), ', ' order by a.attnum) into cols from pg_attribute a
      where a.attrelid = format('public.%I', t.name)::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
        and a.attname::text in (select jsonb_object_keys(split_part(b.lines, E'\n', 1)::jsonb) from squad_back b where b.tbl = t.name);
    if cols is not null then
      execute format('insert into s_ (%s) select %s from squad_back b, unnest(string_to_array(b.lines, E''\n'')) l, lateral jsonb_populate_record(null::public.%I, l::jsonb) r where b.tbl = %L',
        cols, regexp_replace(cols, '(^|, )', '\1r.', 'g'), t.name, t.name);
    end if;
    if t.name = 'squad_account' then execute 'delete from s_ where id::text in (select id from squad_gone where what = ''account'')'; end if;
    if t.name = 'squad_thread' then execute 'delete from s_ where id::text in (select id from squad_gone where what = ''thread'')'; end if;
    if t.name = 'squad_doc' then execute 'delete from s_ using squad_gone g where g.what = ''memory'' and s_.kind = ''memory'' and s_.account_id::text = g.id and s_.at <= g.at'; end if;
    -- Whatever hung on something that isn't coming back goes with it, or lets go of it, the same as when it was deleted.
    for f in select c.confrelid::regclass::text as parent, a.attname as col, p.attname as key, c.confdeltype = 'n' as lets_go, c.conrelid = c.confrelid as own
      from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] join pg_attribute p on p.attrelid = c.confrelid and p.attnum = c.confkey[1]
      where c.contype = 'f' and c.conrelid = format('public.%I', t.name)::regclass and array_length(c.conkey, 1) = 1 order by 4, 5
    loop
      loop
        execute format(case when f.lets_go then 'update s_ set %1$I = null where %1$I is not null and not exists (select 1 from %2$s p where p.%3$I = s_.%1$I)' else 'delete from s_ where %1$I is not null and not exists (select 1 from %2$s p where p.%3$I = s_.%1$I)' end,
          f.col, case when f.own then 's_' else f.parent end, f.key);
        get diagnostics k = row_count;
        exit when k = 0 or not f.own;
      end loop;
    end loop;
    select string_agg(format('%I', a.attname), ', ' order by a.attnum), string_agg(format('s_.%1$I = x.%1$I', a.attname), ' and ') into keys, same
      from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey) where i.indisprimary and i.indrelid = format('public.%I', t.name)::regclass;
    if t.name <> 'squad_media' then execute format('alter table public.%I disable trigger user', t.name); end if;
    if t.name in ('squad_account', 'squad_media', 'squad_ring', 'squad_ring_part', 'tyrone_arcade_snapshot') then
      -- These are changed where they stand: people stay signed in, and big files that aren't in the copy stay where they are.
      execute format('delete from public.%I x where not exists (select 1 from s_ where %s)', t.name, same);
      -- Two people may have swapped names or numbers since, so everybody lets go of theirs first.
      if t.name = 'squad_account' then update squad_account set person_key = null, discord_id = null, email = null, username = 'zz_' || substr(replace(id::text, '-', ''), 1, 17); end if;
      select string_agg(case when format_type(a.atttypid, null) = 'bytea' then format('%1$I = case when coalesce(octet_length(excluded.%1$I), 0) = 0 then x.%1$I else excluded.%1$I end', a.attname) else format('%1$I = excluded.%1$I', a.attname) end, ', ') into sets
        from pg_attribute a where a.attrelid = format('public.%I', t.name)::regclass and a.attnum > 0 and not a.attisdropped and format('%I', a.attname) = any(string_to_array(cols, ', ')) and not format('%I', a.attname) = any(string_to_array(keys, ', '));
      if cols is not null then execute format('insert into public.%I as x (%s) overriding system value select %s from s_ on conflict (%s) do update set %s', t.name, cols, cols, keys, sets); end if;
    else
      execute format('delete from public.%I', t.name);
      if cols is not null then execute format('insert into public.%I (%s) overriding system value select %s from s_', t.name, cols, cols); end if;
    end if;
    if t.name <> 'squad_media' then execute format('alter table public.%I enable trigger user', t.name); end if;
    execute 'select count(*) from s_' into k;
    put := put || jsonb_build_object(t.name, k);
    execute 'drop table s_';
  end loop;

  for t in execute 'select distinct tbl from down_ where tbl <> ''banned''' loop
    execute format('update public.%I set gone = true where id::text in (select id from down_ where tbl = %L)', t.tbl, t.tbl);
  end loop;
  update squad_say set body = '', flagged = false where gone and body <> '';
  execute 'update squad_account set banned = true where not is_owner and id::text in (select id from down_ where tbl = ''banned'')';
  -- A LIVE that was on when the copy was taken isn't on now. If it is, whoever's listening says so within seconds.
  update live_room set is_live = false, ended_at = coalesce(ended_at, now()) where is_live;
  update squad_live set is_live = false, ended_at = coalesce(ended_at, now()) where is_live;
  -- A file that belongs to somebody again isn't rubbish.
  delete from squad_scrap where path in (select kept from squad_media where kept <> '');
  -- New rows carry on from the highest number there's been, here or there, so one is never used twice.
  for f in select s.name as tbl, a.attname as col from squad_tables() s join pg_attribute a on a.attrelid = format('public.%I', s.name)::regclass and a.attnum > 0 and not a.attisdropped where pg_get_serial_sequence(format('public.%I', s.name), a.attname) is not null loop
    seq := pg_get_serial_sequence(format('public.%I', f.tbl), f.col);
    execute format('select greatest((select max(%I) from public.%I), (select last_value from %s))', f.col, f.tbl, seq) into top;
    perform setval(seq, greatest(top, 1));
  end loop;
  perform setval('squad_say_rev', greatest((select coalesce(max(rev), 1) from squad_say), (select last_value from squad_say_rev)));
  delete from squad_back;
  return put;
end $$;
