-- Everything here only adds. Nothing that's already in the database is touched.

-- skills.md (how Tyrone helps people with their LIVEs) and what somebody says their own LIVEs are like, next to the soul and the memories.
alter table squad_doc drop constraint if exists squad_doc_kind_check;
alter table squad_doc add constraint squad_doc_kind_check check (kind in ('soul', 'memory', 'skills', 'live'));
alter table squad_doc drop constraint if exists squad_doc_check;
alter table squad_doc add constraint squad_doc_check check ((kind in ('soul', 'skills')) = (account_id is null));

-- A GIF somebody sent at the campfire: which one, how big, and what it's called. One of ours, or one from KLIPY.
alter table squad_say add column if not exists gif jsonb;
