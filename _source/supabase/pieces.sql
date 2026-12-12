-- Stell’ A-cademy — « Mes tickets et factures » (à coller une fois dans Supabase : SQL Editor > New query > Run).
-- Ne contient aucun secret. Peut être rejoué sans risque.
--
-- Décisions de la fondatrice (12/12/2026) :
--   - accès : clients du suivi administratif (pôle 3) et membres Professionnel avec le profil « indépendant »
--     (décision du 12/12/2026 : espace réservé aux indépendants, pas à la formule Entreprise) ;
--   - photos (réduites dans le navigateur) et PDF, rangés dans un espace de stockage privé ;
--   - l’administratrice voit seulement les pièces des clients du suivi (pour envoyer le fichier du mois au comptable) ;
--   - après la fin du suivi ou de l’adhésion : 3 mois pour tout télécharger (lecture seule), puis effacement.

-- 1. Suivis administratifs, gérés par l’administratrice ------------------------------------------
create table if not exists public.suivis (
  utilisateur uuid primary key references auth.users (id) on delete cascade,
  debut date not null default current_date,
  fin date,
  modifie_le timestamptz not null default now(),
  check (fin is null or fin >= debut)
);
-- Adresse du comptable du client, pour préparer l’e-mail du fichier mensuel (facultatif).
alter table public.suivis add column if not exists comptable_email text
  check (comptable_email is null or (char_length(comptable_email) <= 200 and comptable_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'));

alter table public.suivis enable row level security;
drop policy if exists "suivis : voir le sien" on public.suivis;
create policy "suivis : voir le sien" on public.suivis
  for select using (utilisateur = auth.uid() or public.est_admin());
drop policy if exists "suivis : gérer (admin)" on public.suivis;
create policy "suivis : gérer (admin)" on public.suivis
  for all using (public.est_admin()) with check (public.est_admin());

-- 2. Droits d’accès ------------------------------------------------------------------------------
create or replace function public.suivi_actif(personne uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.suivis
    where utilisateur = personne and debut <= current_date and (fin is null or fin >= current_date));
$$;

create or replace function public.membre_pro(personne uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.adhesions a join public.profils p on p.id = a.utilisateur
    where a.utilisateur = personne and a.statut = 'active' and a.formule = 'professionnel'
      and p.profil = 'independant' and (a.fin is null or a.fin >= current_date));
$$;

/** Peut ajouter des pièces (suivi en cours ou adhésion Pro active). */
create or replace function public.peut_ranger_pieces(personne uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.suivi_actif(personne) or public.membre_pro(personne);
$$;

/** Fin du dernier accès (suivi ou adhésion Pro) ; null si l’accès est en cours ou n’a jamais existé. */
create or replace function public.fin_acces_pieces(personne uuid)
returns date language sql stable security definer set search_path = public as $$
  select case when public.peut_ranger_pieces(personne) then null else (
    select max(f) from (
      select fin as f from public.suivis where utilisateur = personne and fin is not null
      union all
      select coalesce(fin, cree_le::date) from public.adhesions
        where utilisateur = personne and formule = 'professionnel' and statut in ('active', 'expiree', 'annulee')
          and (debut is not null or statut = 'active')
    ) t) end;
$$;

/** Peut encore consulter ses pièces : accès en cours, ou moins de 3 mois après sa fin. */
create or replace function public.peut_voir_pieces(personne uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.peut_ranger_pieces(personne)
      or coalesce(public.fin_acces_pieces(personne) + interval '3 months' >= current_date, false);
$$;

/** L’administratrice voit les pièces d’un client du suivi, et pendant 3 mois après la fin du suivi. */
create or replace function public.suivi_visible(personne uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.est_admin() and exists (select 1 from public.suivis
    where utilisateur = personne and debut <= current_date and (fin is null or fin + interval '3 months' >= current_date));
$$;

-- 3. Les pièces (une ligne par ticket ou facture) -------------------------------------------------
create table if not exists public.pieces (
  id uuid primary key default gen_random_uuid(),
  utilisateur uuid not null default auth.uid() references auth.users (id) on delete cascade,
  chemin text not null unique,
  nom_fichier text check (nom_fichier is null or char_length(nom_fichier) <= 200),
  type_fichier text not null check (type_fichier in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  taille integer not null check (taille between 1 and 10485760),
  jour date not null check (jour between date '2000-01-01' and current_date + 31),
  montant numeric(12, 2) not null check (montant >= 0 and montant < 100000000),
  categorie text not null check (categorie in (
    'carburant', 'deplacements', 'repas', 'materiel', 'fournitures', 'telephone-internet', 'logiciels',
    'loyer-charges', 'formation', 'publicite', 'assurances', 'frais-bancaires', 'facture-vente', 'autre')),
  fournisseur text check (fournisseur is null or char_length(fournisseur) <= 120),
  note text check (note is null or char_length(note) <= 500),
  compte text not null check (compte in ('pro', 'prive')),
  cree_le timestamptz not null default now(),
  envoye_le timestamptz,
  check (chemin like utilisateur::text || '/%')
);
create index if not exists pieces_utilisateur_jour on public.pieces (utilisateur, jour desc);
-- Petite image du ticket (120 px, quelques ko) affichée dans la liste, sans télécharger la photo entière.
alter table public.pieces add column if not exists miniature text
  check (miniature is null or (char_length(miniature) <= 30000 and miniature ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'));

alter table public.pieces enable row level security;
drop policy if exists "pièces : voir les siennes" on public.pieces;
create policy "pièces : voir les siennes" on public.pieces
  for select using ((utilisateur = auth.uid() and public.peut_voir_pieces(auth.uid())) or public.suivi_visible(utilisateur));
drop policy if exists "pièces : ajouter" on public.pieces;
create policy "pièces : ajouter" on public.pieces
  for insert with check (utilisateur = auth.uid() and public.peut_ranger_pieces(auth.uid()));
drop policy if exists "pièces : modifier les siennes" on public.pieces;
create policy "pièces : modifier les siennes" on public.pieces
  for update using (utilisateur = auth.uid() and public.peut_ranger_pieces(auth.uid()))
  with check (utilisateur = auth.uid());
drop policy if exists "pièces : effacer les siennes" on public.pieces;
create policy "pièces : effacer les siennes" on public.pieces
  for delete using (utilisateur = auth.uid());

-- Une pièce déjà envoyée au comptable ne se modifie plus ; le fichier et le propriétaire ne changent jamais.
create or replace function public.proteger_piece()
returns trigger language plpgsql as $$
begin
  if new.utilisateur <> old.utilisateur or new.chemin <> old.chemin or new.type_fichier <> old.type_fichier
     or new.taille <> old.taille or new.cree_le <> old.cree_le then
    raise exception 'piece_non_modifiable';
  end if;
  if new.envoye_le is distinct from old.envoye_le and not public.est_admin() then
    raise exception 'piece_non_modifiable';
  end if;
  if old.envoye_le is not null and not public.est_admin() then raise exception 'piece_deja_envoyee'; end if;
  return new;
end;
$$;
drop trigger if exists proteger_piece on public.pieces;
create trigger proteger_piece before update on public.pieces for each row execute function public.proteger_piece();

-- Garde-fou : 3 000 pièces au plus par compte.
create or replace function public.limiter_pieces()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.pieces where utilisateur = new.utilisateur) >= 3000 then
    raise exception 'trop_de_pieces';
  end if;
  return new;
end;
$$;
drop trigger if exists limiter_pieces on public.pieces;
create trigger limiter_pieces before insert on public.pieces for each row execute function public.limiter_pieces();

-- Droits sur les tables (les règles d’accès ci-dessus décident ensuite ligne par ligne).
grant select, insert, update, delete on public.suivis to authenticated;
grant select, insert, update, delete on public.pieces to authenticated;
revoke all on public.suivis, public.pieces from anon;

-- 4. Actions de l’administratrice ---------------------------------------------------------------
/** Marque comme envoyées au comptable toutes les pièces d’un mois (« 2026-12 ») d’un client du suivi. */
create or replace function public.marquer_pieces_envoyees(personne uuid, mois text, envoye boolean default true)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.suivi_visible(personne) then raise exception 'reserve_admin'; end if;
  if mois !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'mois_invalide'; end if;
  update public.pieces set envoye_le = case when envoye then now() else null end
    where utilisateur = personne and to_char(jour, 'YYYY-MM') = mois;
  get diagnostics n = row_count;
  return n;
end;
$$;

/** Comptes dont les pièces doivent être effacées (plus de 3 mois après la fin de l’accès). */
create or replace function public.pieces_a_effacer()
returns table (utilisateur uuid, prenom text, nom text, fin_acces date, nb integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.est_admin() then raise exception 'reserve_admin'; end if;
  return query
    select p.utilisateur, pr.prenom, pr.nom, public.fin_acces_pieces(p.utilisateur), count(*)::integer
    from public.pieces p left join public.profils pr on pr.id = p.utilisateur
    where not public.peut_voir_pieces(p.utilisateur)
    group by p.utilisateur, pr.prenom, pr.nom
    order by 4;
end;
$$;

/** Fichiers à effacer du stockage : ceux des comptes ci-dessus, et ceux qui n’ont plus de fiche (compte supprimé). */
create or replace function public.fichiers_pieces_a_effacer()
returns setof text language plpgsql stable security definer set search_path = public, storage as $$
begin
  if not public.est_admin() then raise exception 'reserve_admin'; end if;
  return query
    select p.chemin from public.pieces p where not public.peut_voir_pieces(p.utilisateur)
    union
    select o.name from storage.objects o
      where o.bucket_id = 'pieces' and o.created_at < now() - interval '1 day'
        and not exists (select 1 from public.pieces p where p.chemin = o.name);
end;
$$;

/** Efface les fiches des pièces d’un compte arrivé au terme des 3 mois (les fichiers sont effacés juste avant). */
create or replace function public.effacer_pieces_expirees(personne uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.est_admin() then raise exception 'reserve_admin'; end if;
  if public.peut_voir_pieces(personne) then raise exception 'encore_accessible'; end if;
  delete from public.pieces where utilisateur = personne;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.marquer_pieces_envoyees(uuid, text, boolean) from public, anon;
revoke all on function public.pieces_a_effacer() from public, anon;
revoke all on function public.fichiers_pieces_a_effacer() from public, anon;
revoke all on function public.effacer_pieces_expirees(uuid) from public, anon;
grant execute on function public.marquer_pieces_envoyees(uuid, text, boolean) to authenticated;
grant execute on function public.pieces_a_effacer() to authenticated;
grant execute on function public.fichiers_pieces_a_effacer() to authenticated;
grant execute on function public.effacer_pieces_expirees(uuid) to authenticated;
grant execute on function public.peut_ranger_pieces(uuid) to authenticated;
-- Fonctions appelées par les règles d’accès : la personne connectée doit pouvoir les exécuter.
grant execute on function public.suivi_actif(uuid) to authenticated;
grant execute on function public.membre_pro(uuid) to authenticated;
grant execute on function public.peut_voir_pieces(uuid) to authenticated;
grant execute on function public.suivi_visible(uuid) to authenticated;
grant execute on function public.fin_acces_pieces(uuid) to authenticated;

/** Dossier de stockage que l’administratrice peut lire et vider : client du suivi, ou compte arrivé au terme des 3 mois
    (ou supprimé). Les fichiers des membres Pro en cours ne lui sont jamais accessibles. */
create or replace function public.dossier_pieces_admin(dossier text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare personne uuid;
begin
  if not public.est_admin() then return false; end if;
  begin personne := dossier::uuid; exception when others then return true; end;
  return public.suivi_visible(personne) or not public.peut_voir_pieces(personne);
end;
$$;
grant execute on function public.dossier_pieces_admin(text) to authenticated;

-- 5. Espace de stockage privé « pieces » (fichiers rangés dans <identifiant du compte>/…) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pieces', 'pieces', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "pièces (fichiers) : ajouter les siennes" on storage.objects;
create policy "pièces (fichiers) : ajouter les siennes" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'pieces' and (storage.foldername(name))[1] = auth.uid()::text and public.peut_ranger_pieces(auth.uid()));
drop policy if exists "pièces (fichiers) : lire" on storage.objects;
create policy "pièces (fichiers) : lire" on storage.objects
  for select to authenticated using (
    bucket_id = 'pieces' and (
      ((storage.foldername(name))[1] = auth.uid()::text and public.peut_voir_pieces(auth.uid()))
      or public.dossier_pieces_admin((storage.foldername(name))[1])));
drop policy if exists "pièces (fichiers) : effacer" on storage.objects;
create policy "pièces (fichiers) : effacer" on storage.objects
  for delete to authenticated using (
    bucket_id = 'pieces' and ((storage.foldername(name))[1] = auth.uid()::text
      or public.dossier_pieces_admin((storage.foldername(name))[1])));
