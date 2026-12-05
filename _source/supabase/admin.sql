-- Stell’ A-cademy — espace admin (à coller une fois dans Supabase : SQL Editor > New query > Run).
-- Ne contient aucun secret. Peut être rejoué sans risque.
--
-- Les règles d’accès de schema.sql permettent déjà à l’administratrice de lire et modifier
-- sessions, inscriptions et adhésions. Ce fichier ajoute seulement la liste des comptes
-- (adresse e-mail comprise), que le site ne peut pas lire directement.

create or replace function public.admin_comptes()
returns table (
  id uuid, email text, cree_le timestamptz, derniere_connexion timestamptz, confirme boolean,
  prenom text, nom text, profil text, domaine text, metier text, telephone text,
  newsletter boolean, recontact boolean, partage_batterie boolean
)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.est_admin() then raise exception 'reserve_admin'; end if;
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
           p.prenom, p.nom, p.profil, p.domaine, p.metier, p.telephone,
           coalesce(p.newsletter, false), coalesce(p.recontact, false), coalesce(p.partage_batterie, false)
    from auth.users u
    left join public.profils p on p.id = u.id
    order by u.created_at desc;
end;
$$;

revoke all on function public.admin_comptes() from public, anon;
grant execute on function public.admin_comptes() to authenticated;
grant execute on function public.est_admin() to authenticated;

-- Demandes envoyées par les formulaires du site (contact, devis, consultation, aide sur un outil).
-- Tout le monde peut en envoyer ; seule l’administratrice peut les lire et les traiter.
create table if not exists public.demandes (
  id uuid primary key default gen_random_uuid(),
  cree_le timestamptz not null default now(),
  sorte text not null default 'contact' check (sorte in ('contact', 'devis', 'consultation', 'outil')),
  pole text check (pole is null or pole ~ '^([1-6]|autre)$'),
  nom text not null check (char_length(nom) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  activite text check (activite is null or char_length(activite) <= 200),
  message text not null check (char_length(message) between 1 and 5000),
  outil text check (outil is null or char_length(outil) <= 120),
  page text check (page is null or char_length(page) <= 200),
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'en_cours', 'traitee')),
  note_admin text check (note_admin is null or char_length(note_admin) <= 5000)
);
alter table public.demandes enable row level security;
drop policy if exists "demandes : envoyer" on public.demandes;
create policy "demandes : envoyer" on public.demandes
  for insert to anon, authenticated with check (statut = 'nouvelle' and note_admin is null);
drop policy if exists "demandes : gérer (admin)" on public.demandes;
create policy "demandes : gérer (admin)" on public.demandes
  for all using (public.est_admin()) with check (public.est_admin());
grant insert on public.demandes to anon, authenticated;
grant select, update, delete on public.demandes to authenticated;

-- Anti-abus : 5 demandes par heure et par adresse, 100 par heure au total.
create or replace function public.limiter_demandes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.demandes where lower(email) = lower(new.email) and cree_le > now() - interval '1 hour') >= 5
     or (select count(*) from public.demandes where cree_le > now() - interval '1 hour') >= 100 then
    raise exception 'trop_de_demandes';
  end if;
  return new;
end;
$$;
drop trigger if exists demandes_limite on public.demandes;
create trigger demandes_limite before insert on public.demandes
  for each row execute function public.limiter_demandes();
