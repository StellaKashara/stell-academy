-- Stell’ A-cademy — base de données des comptes (Supabase, région UE)
-- À coller une seule fois dans Supabase : SQL Editor > New query > Run.
-- Ne contient aucun secret. Les sessions se chargent ensuite avec sessions.sql
-- (généré par python3 _source/supabase/generer_sessions.py).
--
-- Principes :
--   - chaque personne ne voit et ne modifie que ses propres données (Row Level Security) ;
--   - les inscriptions passent par des fonctions qui vérifient les places restantes ;
--   - les administratrices (table admins) voient tout ;
--   - la suppression du compte efface toutes les données de la personne (RGPD).

-- 1. Profils -------------------------------------------------------------------
create table if not exists public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  prenom text not null check (char_length(prenom) between 1 and 80),
  nom text not null check (char_length(nom) between 1 and 80),
  profil text not null check (profil in ('etudiant', 'particulier', 'independant', 'entreprise')),
  telephone text check (telephone is null or char_length(telephone) <= 30),
  newsletter boolean not null default false,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);

-- Domaine (études, secteur ou situation) et métier : servent à proposer les bons outils.
alter table public.profils add column if not exists domaine text
  check (domaine is null or domaine ~ '^[a-z-]{1,40}$');
alter table public.profils add column if not exists metier text
  check (metier is null or char_length(metier) <= 120);

-- 2. Administratrices ----------------------------------------------------------
create table if not exists public.admins (
  utilisateur uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.est_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where utilisateur = auth.uid());
$$;

-- 3. Sessions (ateliers, rencontres, séances individuelles) --------------------
create table if not exists public.sessions (
  id text primary key,
  pole smallint not null check (pole between 1 and 6),
  titre text not null,
  format text not null,
  lieu text,
  jour date not null,
  debut time,
  fin time,
  places integer not null check (places >= 0),
  prix numeric(8, 2) not null default 0,
  prix_membre numeric(8, 2),
  prix_etudiant numeric(8, 2),
  publiee boolean not null default true
);

-- 4. Inscriptions --------------------------------------------------------------
create table if not exists public.inscriptions (
  id uuid primary key default gen_random_uuid(),
  session_id text not null references public.sessions (id) on delete restrict,
  utilisateur uuid not null references auth.users (id) on delete cascade,
  statut text not null default 'inscrite' check (statut in ('inscrite', 'annulee')),
  paiement text not null default 'a_payer' check (paiement in ('a_payer', 'paye', 'offert')),
  montant numeric(8, 2) not null default 0,
  cree_le timestamptz not null default now(),
  unique (session_id, utilisateur)
);

-- 5. Adhésions (Cercle Stell’ A-cademy) ----------------------------------------
create table if not exists public.adhesions (
  id uuid primary key default gen_random_uuid(),
  utilisateur uuid not null references auth.users (id) on delete cascade,
  formule text not null check (formule in ('etudiant', 'professionnel', 'entreprise')),
  rythme text not null default 'annuel' check (rythme in ('mensuel', 'annuel')),
  statut text not null default 'demandee' check (statut in ('demandee', 'active', 'expiree', 'annulee')),
  debut date,
  fin date,
  paiement text not null default 'a_payer' check (paiement in ('a_payer', 'paye', 'offert')),
  cree_le timestamptz not null default now()
);

create or replace function public.est_membre()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.adhesions
    where utilisateur = auth.uid() and statut = 'active' and (fin is null or fin >= current_date)
  );
$$;

-- 6. Sécurité ligne par ligne --------------------------------------------------
alter table public.profils enable row level security;
alter table public.admins enable row level security;
alter table public.sessions enable row level security;
alter table public.inscriptions enable row level security;
alter table public.adhesions enable row level security;

drop policy if exists "profil : lire le sien" on public.profils;
create policy "profil : lire le sien" on public.profils
  for select using (id = auth.uid() or public.est_admin());
drop policy if exists "profil : créer le sien" on public.profils;
create policy "profil : créer le sien" on public.profils
  for insert with check (id = auth.uid());
drop policy if exists "profil : modifier le sien" on public.profils;
create policy "profil : modifier le sien" on public.profils
  for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "admins : se voir" on public.admins;
create policy "admins : se voir" on public.admins
  for select using (utilisateur = auth.uid());

drop policy if exists "sessions : lire les publiées" on public.sessions;
create policy "sessions : lire les publiées" on public.sessions
  for select using (publiee or public.est_admin());
drop policy if exists "sessions : gérer (admin)" on public.sessions;
create policy "sessions : gérer (admin)" on public.sessions
  for all using (public.est_admin()) with check (public.est_admin());

drop policy if exists "inscriptions : lire les siennes" on public.inscriptions;
create policy "inscriptions : lire les siennes" on public.inscriptions
  for select using (utilisateur = auth.uid() or public.est_admin());
drop policy if exists "inscriptions : gérer (admin)" on public.inscriptions;
create policy "inscriptions : gérer (admin)" on public.inscriptions
  for update using (public.est_admin()) with check (public.est_admin());

drop policy if exists "adhésions : lire les siennes" on public.adhesions;
create policy "adhésions : lire les siennes" on public.adhesions
  for select using (utilisateur = auth.uid() or public.est_admin());
drop policy if exists "adhésions : gérer (admin)" on public.adhesions;
create policy "adhésions : gérer (admin)" on public.adhesions
  for update using (public.est_admin()) with check (public.est_admin());

-- Pas de politique d’insertion pour inscriptions et adhésions :
-- on passe obligatoirement par les fonctions ci-dessous.

-- 7. Fonctions appelées par le site --------------------------------------------

-- Places restantes de chaque session publiée (sans révéler qui est inscrit).
create or replace function public.places_restantes()
returns table (session_id text, restantes integer)
language sql stable security definer set search_path = public as $$
  select s.id, greatest(s.places - count(i.id) filter (where i.statut = 'inscrite'), 0)::integer
  from public.sessions s
  left join public.inscriptions i on i.session_id = s.id
  where s.publiee
  group by s.id, s.places;
$$;

-- S’inscrire à une session : profil obligatoire, places vérifiées, prix selon le profil.
create or replace function public.s_inscrire(session text)
returns public.inscriptions
language plpgsql security definer set search_path = public as $$
declare
  s public.sessions;
  p public.profils;
  deja public.inscriptions;
  occupees integer;
  tarif numeric(8, 2);
  resultat public.inscriptions;
begin
  if auth.uid() is null then raise exception 'connexion_requise'; end if;
  select * into p from public.profils where id = auth.uid();
  if not found then raise exception 'profil_incomplet'; end if;
  select * into s from public.sessions where id = session and publiee for update;
  if not found then raise exception 'session_inconnue'; end if;
  if s.jour < current_date then raise exception 'session_passee'; end if;

  select * into deja from public.inscriptions where session_id = s.id and utilisateur = auth.uid();
  if found and deja.statut = 'inscrite' then return deja; end if;

  select count(*) into occupees from public.inscriptions where session_id = s.id and statut = 'inscrite';
  if occupees >= s.places then raise exception 'complet'; end if;

  tarif := s.prix;
  if public.est_membre() and s.prix_membre is not null then tarif := least(tarif, s.prix_membre); end if;
  if p.profil = 'etudiant' and s.prix_etudiant is not null then tarif := least(tarif, s.prix_etudiant); end if;

  insert into public.inscriptions (session_id, utilisateur, statut, paiement, montant)
  values (s.id, auth.uid(), 'inscrite', case when tarif = 0 then 'offert' else 'a_payer' end, tarif)
  on conflict (session_id, utilisateur)
  do update set statut = 'inscrite', paiement = excluded.paiement, montant = excluded.montant, cree_le = now()
  returning * into resultat;
  return resultat;
end;
$$;

-- Annuler sa propre inscription (jusqu’à la veille de la session).
create or replace function public.annuler_inscription(inscription uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  jour_session date;
begin
  select s.jour into jour_session
  from public.inscriptions i join public.sessions s on s.id = i.session_id
  where i.id = inscription and i.utilisateur = auth.uid();
  if not found then raise exception 'inscription_inconnue'; end if;
  if jour_session <= current_date then raise exception 'trop_tard'; end if;
  update public.inscriptions set statut = 'annulee' where id = inscription;
end;
$$;

-- Demander une adhésion (validée ensuite par l’administratrice après paiement).
create or replace function public.demander_adhesion(choix text, rythme_choisi text default 'annuel')
returns public.adhesions
language plpgsql security definer set search_path = public as $$
declare
  resultat public.adhesions;
begin
  if auth.uid() is null then raise exception 'connexion_requise'; end if;
  if not exists (select 1 from public.profils where id = auth.uid()) then raise exception 'profil_incomplet'; end if;
  if choix = 'entreprise' and rythme_choisi <> 'annuel' then raise exception 'rythme_invalide'; end if;
  if exists (select 1 from public.adhesions where utilisateur = auth.uid() and statut in ('demandee', 'active')) then
    raise exception 'adhesion_existante';
  end if;
  insert into public.adhesions (utilisateur, formule, rythme) values (auth.uid(), choix, rythme_choisi)
  returning * into resultat;
  return resultat;
end;
$$;

-- Supprimer son compte et toutes ses données (droit à l’effacement).
create or replace function public.supprimer_mon_compte()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'connexion_requise'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.s_inscrire(text) from public, anon;
revoke all on function public.annuler_inscription(uuid) from public, anon;
revoke all on function public.demander_adhesion(text, text) from public, anon;
revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.s_inscrire(text) to authenticated;
grant execute on function public.annuler_inscription(uuid) to authenticated;
grant execute on function public.demander_adhesion(text, text) to authenticated;
grant execute on function public.supprimer_mon_compte() to authenticated;
grant execute on function public.places_restantes() to anon, authenticated;

-- 8. Simulations enregistrées (outils) ------------------------------------------
create table if not exists public.simulations (
  id uuid primary key default gen_random_uuid(),
  utilisateur uuid not null default auth.uid() references auth.users (id) on delete cascade,
  outil text not null check (outil ~ '^[a-z0-9-]{1,60}$'),
  titre text not null check (char_length(titre) between 1 and 120),
  resume jsonb not null default '[]'::jsonb,
  donnees jsonb not null,
  cree_le timestamptz not null default now(),
  check (pg_column_size(donnees) < 200000 and pg_column_size(resume) < 5000)
);
alter table public.simulations enable row level security;
drop policy if exists "simulations : les siennes" on public.simulations;
create policy "simulations : les siennes" on public.simulations
  for all using (utilisateur = auth.uid()) with check (utilisateur = auth.uid());

-- 50 simulations au maximum par personne
create or replace function public.limiter_simulations()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.simulations where utilisateur = new.utilisateur) >= 50 then
    raise exception 'limite_simulations';
  end if;
  return new;
end;
$$;
drop trigger if exists simulations_limite on public.simulations;
create trigger simulations_limite before insert on public.simulations
  for each row execute function public.limiter_simulations();

-- 9. Progression Permis (copie de la progression gardée sur l'appareil) -------
create table if not exists public.permis_progression (
  utilisateur uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  donnees jsonb not null,
  modifie_le timestamptz not null default now(),
  check (pg_column_size(donnees) < 1000000)
);
alter table public.permis_progression enable row level security;
drop policy if exists "permis : la sienne" on public.permis_progression;
create policy "permis : la sienne" on public.permis_progression
  for all using (utilisateur = auth.uid()) with check (utilisateur = auth.uid());

-- 10. Ressources et supports d'ateliers ----------------------------------------
-- session_id vide = ressource ouverte à tous les comptes ; sinon réservée aux
-- participants de la session et aux membres. Les fichiers sont des liens (stockage à définir).
create table if not exists public.ressources (
  id uuid primary key default gen_random_uuid(),
  titre text not null,
  description text,
  lien text not null,
  pole smallint check (pole between 1 and 6),
  session_id text references public.sessions (id) on delete set null,
  publiee boolean not null default true,
  cree_le timestamptz not null default now()
);
alter table public.ressources enable row level security;
drop policy if exists "ressources : lire" on public.ressources;
create policy "ressources : lire" on public.ressources
  for select using (
    public.est_admin()
    or (publiee and auth.uid() is not null and (
      session_id is null
      or public.est_membre()
      or exists (select 1 from public.inscriptions i
                 where i.session_id = ressources.session_id and i.utilisateur = auth.uid() and i.statut = 'inscrite')
    ))
  );
drop policy if exists "ressources : gérer (admin)" on public.ressources;
create policy "ressources : gérer (admin)" on public.ressources
  for all using (public.est_admin()) with check (public.est_admin());

-- 11. Point de situation et batterie (bien-être) -------------------------------
-- Données personnelles et potentiellement sensibles : privées par défaut.
--   recontact        : la personne accepte que Stell’ A-cademy voie son point de situation pour la recontacter ;
--   accord_batterie  : date de l’accord pour enregistrer sa batterie (obligatoire pour en enregistrer) ;
--   partage_batterie : la personne accepte que Stell’ A-cademy voie son niveau pour lui proposer de l’aide.
alter table public.profils add column if not exists recontact boolean not null default false;
alter table public.profils add column if not exists accord_batterie timestamptz;
alter table public.profils add column if not exists partage_batterie boolean not null default false;

create table if not exists public.points_situation (
  id uuid primary key default gen_random_uuid(),
  utilisateur uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reponse text not null check (reponse ~ '^[a-z]{1,30}$'),
  cree_le timestamptz not null default now()
);
alter table public.points_situation enable row level security;
drop policy if exists "points : les siens" on public.points_situation;
create policy "points : les siens" on public.points_situation
  for all using (utilisateur = auth.uid()) with check (utilisateur = auth.uid());
drop policy if exists "points : admin si recontact accepté" on public.points_situation;
create policy "points : admin si recontact accepté" on public.points_situation
  for select using (public.est_admin() and exists (
    select 1 from public.profils p where p.id = points_situation.utilisateur and p.recontact));

create table if not exists public.batteries (
  id uuid primary key default gen_random_uuid(),
  utilisateur uuid not null default auth.uid() references auth.users (id) on delete cascade,
  niveau smallint not null check (niveau between 1 and 5),
  cree_le timestamptz not null default now()
);
alter table public.batteries enable row level security;
drop policy if exists "batteries : lire et effacer les siennes" on public.batteries;
create policy "batteries : lire et effacer les siennes" on public.batteries
  for select using (utilisateur = auth.uid());
drop policy if exists "batteries : effacer les siennes" on public.batteries;
create policy "batteries : effacer les siennes" on public.batteries
  for delete using (utilisateur = auth.uid());
drop policy if exists "batteries : enregistrer avec accord" on public.batteries;
create policy "batteries : enregistrer avec accord" on public.batteries
  for insert with check (utilisateur = auth.uid() and exists (
    select 1 from public.profils p where p.id = auth.uid() and p.accord_batterie is not null));
drop policy if exists "batteries : admin si partage accepté" on public.batteries;
create policy "batteries : admin si partage accepté" on public.batteries
  for select using (public.est_admin() and exists (
    select 1 from public.profils p where p.id = batteries.utilisateur and p.partage_batterie));

-- 11. Droits d’accès explicites ----------------------------------------------------
-- Les règles ci-dessus (Row Level Security) décident de ce que chacun voit ; ces lignes
-- ouvrent simplement l’accès aux tables, au cas où le projet ne le fait pas par défaut.
grant usage on schema public to anon, authenticated;
grant select on public.sessions to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
