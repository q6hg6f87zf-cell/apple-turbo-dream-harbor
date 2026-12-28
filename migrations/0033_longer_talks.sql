-- Room for a file somebody hands Tyrone, and for his longest answers. The old limit was 8,000 characters, and an answer
-- past that was shown on the screen but never kept.
alter table squad_turn drop constraint if exists squad_turn_body_check;
alter table squad_turn add constraint squad_turn_body_check check (length(body) between 1 and 40000);
