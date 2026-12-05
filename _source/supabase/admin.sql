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
