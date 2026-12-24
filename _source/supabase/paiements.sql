-- Stell’ A-cademy — paiement en ligne (Stripe). À coller une fois après pieces.sql (peut être rejoué).
-- Les paiements sont créés et confirmés UNIQUEMENT par les fonctions Supabase « creer-paiement » et
-- « stripe-webhook », avec la clé de service (jamais depuis le navigateur). Chaque personne voit ses paiements ;
-- l’administratrice les voit tous. Aucune donnée de carte n’est stockée : Stripe s’en charge.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end $$;

-- 1. Paiements --------------------------------------------------------------------
create table if not exists public.paiements (
  id uuid primary key default gen_random_uuid(),
  utilisateur uuid not null references auth.users (id) on delete cascade,
  objet text not null check (objet in ('inscription', 'adhesion', 'offre_outil')),
  reference uuid,                      -- inscription ou adhésion concernée
  offre text,                          -- pour une offre des simulateurs (voir assets/js/outils-offres.js)
  outil text,                          -- pour un rapport : l’outil concerné
  libelle text not null,
  montant numeric(8, 2) not null check (montant > 0),
  stripe_session text unique,
  statut text not null default 'en_attente' check (statut in ('en_attente', 'paye', 'echoue', 'rembourse')),
  cree_le timestamptz not null default now(),
  paye_le timestamptz
);
create index if not exists paiements_utilisateur on public.paiements (utilisateur);

-- 2. Accès payants aux simulateurs -------------------------------------------------
create table if not exists public.acces_outils (
  id uuid primary key default gen_random_uuid(),
  utilisateur uuid not null references auth.users (id) on delete cascade,
  offre text not null,
  portee text not null,                -- 'tous', 'business-plan' ou l’identifiant d’un outil
  debut timestamptz not null default now(),
  fin timestamptz not null,
  paiement uuid references public.paiements (id) on delete set null
);
create index if not exists acces_outils_utilisateur on public.acces_outils (utilisateur, fin);

alter table public.paiements enable row level security;
alter table public.acces_outils enable row level security;
drop policy if exists "paiements : lire les siens" on public.paiements;
create policy "paiements : lire les siens" on public.paiements for select using (utilisateur = auth.uid() or public.est_admin());
drop policy if exists "accès outils : lire les siens" on public.acces_outils;
create policy "accès outils : lire les siens" on public.acces_outils for select using (utilisateur = auth.uid() or public.est_admin());
revoke all on public.paiements, public.acces_outils from anon;
grant select on public.paiements, public.acces_outils to authenticated;
grant all on public.paiements, public.acces_outils to service_role;
-- Les fonctions de paiement (creer-paiement, stripe-webhook) lisent les inscriptions, adhésions, sessions et profils
-- avec le rôle « service_role ». Ce projet n’accorde pas les tables automatiquement : on le fait ici.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;

-- 3. L’accès à un outil est-il ouvert pour la personne connectée ? ----------------
create or replace function public.a_acces_outil(outil_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.acces_outils
    where utilisateur = auth.uid() and fin > now() and (portee = 'tous' or portee = outil_id)
  ) or public.est_admin();  -- l’administratrice voit tous les outils en entier
$$;
revoke all on function public.a_acces_outil(text) from public, anon;
grant execute on function public.a_acces_outil(text) to authenticated;

-- 4. Confirmation d’un paiement réussi (appelée par « stripe-webhook », jamais par le navigateur) --
-- Idempotente : un même paiement confirmé deux fois ne fait rien de plus.
create or replace function public.confirmer_paiement(session_stripe text, duree_jours integer default null, portee_acces text default null)
returns public.paiements
language plpgsql security definer set search_path = public as $$
declare
  p public.paiements;
  a public.adhesions;
begin
  select * into p from public.paiements where stripe_session = session_stripe for update;
  if not found then raise exception 'paiement_inconnu'; end if;
  if p.statut = 'paye' then return p; end if;
  update public.paiements set statut = 'paye', paye_le = now() where id = p.id returning * into p;

  if p.objet = 'inscription' then
    update public.inscriptions set paiement = 'paye' where id = p.reference and utilisateur = p.utilisateur;
  elsif p.objet = 'adhesion' then
    select * into a from public.adhesions where id = p.reference and utilisateur = p.utilisateur;
    if found then
      update public.adhesions
      set statut = 'active', paiement = 'paye', debut = current_date,
          fin = current_date + case when a.rythme = 'mensuel' then interval '1 month' else interval '12 months' end - interval '1 day'
      where id = a.id;
    end if;
  elsif p.objet = 'offre_outil' then
    if duree_jours is null or portee_acces is null then raise exception 'offre_incomplete'; end if;
    insert into public.acces_outils (utilisateur, offre, portee, fin, paiement)
    values (p.utilisateur, p.offre, portee_acces, now() + make_interval(days => duree_jours), p.id);
  end if;
  return p;
end;
$$;
revoke all on function public.confirmer_paiement(text, integer, text) from public, anon, authenticated;
grant execute on function public.confirmer_paiement(text, integer, text) to service_role;
