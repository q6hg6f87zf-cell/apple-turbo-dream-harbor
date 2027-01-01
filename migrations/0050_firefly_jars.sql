-- A fourth game with a score: Firefly Jars. Only widens what's allowed, so the version before this one carries on as it was.
alter table squad_purse drop constraint if exists squad_purse_game_check;
alter table squad_purse add constraint squad_purse_game_check check (game in ('run', 'trail', 'hop', 'jars'));
