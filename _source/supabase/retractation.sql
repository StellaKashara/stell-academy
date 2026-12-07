-- Stell’ A-cademy — « Renoncer au contrat ici » (art. VI.61/2 du Code de droit économique, en vigueur depuis le 14/08/2026).
-- À coller une fois dans Supabase (SQL Editor > New query > Run), après schema.sql et admin.sql. Peut être rejoué.
-- Ne contient aucun secret.
--
-- Une rétractation est une preuve : elle est gardée même si le compte est supprimé (utilisateur mis à vide).
-- La personne ne peut que déclarer sa propre rétractation, dans les 14 jours (heure de Bruxelles) ;
-- l’inscription ou l’adhésion concernée est alors annulée. L’administratrice suit le remboursement.

create table if not exists public.retractations (
  id uuid primary key default gen_random_uuid(),
  utilisateur uuid references auth.users (id) on delete set null,
  sorte text not null check (sorte in ('inscription', 'adhesion')),
  cible uuid not null,
  libelle text not null check (char_length(libelle) <= 300),
  nom text not null check (char_length(nom) between 1 and 160),
  email text not null check (char_length(email) <= 200),
  conclu_le timestamptz not null,
  recue_le timestamptz not null default now(),
  accuse_envoye_le timestamptz,
  statut text not null default 'recue' check (statut in ('recue', 'remboursee', 'traitee')),
  note_admin text check (note_admin is null or char_length(note_admin) <= 2000),
  unique (sorte, cible)
);

alter table public.retractations enable row level security;
drop policy if exists "retractations : les siennes" on public.retractations;
create policy "retractations : les siennes" on public.retractations
  for select using (utilisateur = auth.uid() or public.est_admin());
drop policy if exists "retractations : suivi (admin)" on public.retractations;
create policy "retractations : suivi (admin)" on public.retractations
  for update using (public.est_admin()) with check (public.est_admin());
-- Pas d’insertion directe : uniquement par la fonction ci-dessous. Pas de suppression (preuve).
revoke insert, delete on public.retractations from anon, authenticated;
grant select, update on public.retractations to authenticated;

-- Dernier jour du délai : jour de la conclusion (à Bruxelles) + 14 jours.
create or replace function public.fin_delai_retractation(conclu timestamptz)
returns date language sql immutable as $$
  select ((conclu at time zone 'Europe/Brussels')::date + 14);
$$;

create or replace function public.renoncer_contrat(sorte_contrat text, contrat uuid, nom_declare text)
returns public.retractations
language plpgsql security definer set search_path = public as $$
declare
  moi uuid := auth.uid();
  mon_email text;
  conclu timestamptz;
  texte text;
  existante public.retractations;
  resultat public.retractations;
  aujourdhui date := (now() at time zone 'Europe/Brussels')::date;
begin
  if moi is null then raise exception 'connexion_requise'; end if;
  if nom_declare is null or char_length(trim(nom_declare)) = 0 then raise exception 'nom_requis'; end if;

  select * into existante from public.retractations r where r.sorte = sorte_contrat and r.cible = contrat;
  if found then
    if existante.utilisateur = moi then return existante; end if;
    raise exception 'contrat_inconnu';
  end if;

  if sorte_contrat = 'inscription' then
    select i.cree_le, 'Inscription : « ' || s.titre || ' » · ' || to_char(s.jour, 'DD/MM/YYYY')
      into conclu, texte
      from public.inscriptions i join public.sessions s on s.id = i.session_id
      where i.id = contrat and i.utilisateur = moi and i.statut = 'inscrite';
  elsif sorte_contrat = 'adhesion' then
    select a.cree_le,
           'Adhésion Membre ' || case a.formule when 'etudiant' then 'Étudiant' when 'professionnel' then 'Professionnel' else 'Entreprise' end
           || case a.rythme when 'mensuel' then ' · au mois' else ' · à l’année' end
      into conclu, texte
      from public.adhesions a
      where a.id = contrat and a.utilisateur = moi and a.statut in ('demandee', 'active');
  else
    raise exception 'contrat_inconnu';
  end if;
  if conclu is null then raise exception 'contrat_inconnu'; end if;
  if aujourdhui > public.fin_delai_retractation(conclu) then raise exception 'delai_depasse'; end if;

  select email into mon_email from auth.users where id = moi;

  insert into public.retractations (utilisateur, sorte, cible, libelle, nom, email, conclu_le)
  values (moi, sorte_contrat, contrat, left(texte, 300), left(trim(nom_declare), 160), coalesce(mon_email, ''), conclu)
  returning * into resultat;

  if sorte_contrat = 'inscription' then
    update public.inscriptions set statut = 'annulee' where id = contrat;
  else
    update public.adhesions set statut = 'annulee' where id = contrat;
  end if;
  return resultat;
end;
$$;

revoke all on function public.renoncer_contrat(text, uuid, text) from public, anon;
grant execute on function public.renoncer_contrat(text, uuid, text) to authenticated;

-- Note l’heure d’envoi de l’accusé (appelée par la fonction « accuse-retractation », avec la connexion de la personne).
create or replace function public.noter_accuse_envoye(retractation uuid)
returns void language sql security definer set search_path = public as $$
  update public.retractations set accuse_envoye_le = now()
  where id = retractation and (utilisateur = auth.uid() or public.est_admin());
$$;
revoke all on function public.noter_accuse_envoye(uuid) from public, anon;
grant execute on function public.noter_accuse_envoye(uuid) to authenticated;
