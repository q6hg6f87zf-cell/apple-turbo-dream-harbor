-- The campfire: a lot more reactions and who made them, how far everybody's read, who's writing, and never sending anything twice.
-- Nothing here takes anything away. The old list of five was a rule in the database, and the site keeps the list now.
alter table squad_say_mark drop constraint if exists squad_say_mark_mark_check;
alter table squad_say_mark drop constraint if exists squad_say_mark_mark_shape;
alter table squad_say_mark add constraint squad_say_mark_mark_shape check (mark ~ '^[a-z][a-z:-]{0,39}$');
alter table squad_say_mark add column if not exists at timestamptz not null default now();
create index if not exists squad_say_mark_at_idx on squad_say_mark (at);
-- Tyrone can put one on what he's answering.
alter table squad_say add column if not exists nod text;
-- The page makes this up when Send's pressed. Trying again with the same one never says it twice.
alter table squad_say add column if not exists nonce text;
create unique index if not exists squad_say_nonce_idx on squad_say (account_id, nonce) where nonce is not null;
create index if not exists squad_say_reply_idx on squad_say (reply_to) where reply_to is not null;
alter table squad_account add column if not exists fire_seen bigint;
alter table squad_account add column if not exists writing_at timestamptz;
