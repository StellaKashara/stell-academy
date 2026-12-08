-- Stell’ A-cademy — présence aux sessions (pour les attestations de participation).
-- À coller une fois dans Supabase (SQL Editor > New query > Run), après schema.sql. Peut être rejoué. Aucun secret.
-- Seule l’administratrice peut modifier une inscription (règle « inscriptions : gérer (admin) » de schema.sql) :
-- une personne ne peut donc pas se déclarer présente elle-même.
alter table public.inscriptions add column if not exists present boolean;
