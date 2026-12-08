-- Les erreurs « ERROR » de ce fichier sont ATTENDUES : elles prouvent que les accès interdits sont bien refusés.
\set ON_ERROR_STOP 0
insert into auth.users (id,email) values ('00000000-0000-0000-0000-00000000000a','a@x'),('00000000-0000-0000-0000-00000000000b','b@x'),('00000000-0000-0000-0000-00000000000c','admin@x');
insert into public.admins values ('00000000-0000-0000-0000-00000000000c');
update public.sessions set places = 1 where id = '2027-02-13-p6-demandes';
-- Visiteur anonyme
set role anon;
select count(*) as sessions_visibles_anon from public.sessions;
select * from public.places_restantes() where session_id like '2027-02-13-p6%';
select public.s_inscrire('2027-02-06-p1-etudes');  -- doit échouer (anon)
reset role;
-- Utilisatrice A sans profil
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select public.s_inscrire('2027-02-06-p1-etudes');  -- profil_incomplet
insert into public.profils (id, prenom, nom, profil) values ('00000000-0000-0000-0000-00000000000a','Awa','Test','etudiant');
select (public.s_inscrire('2027-02-06-p1-etudes')).montant as prix_etudiant_attendu_25;
select (public.s_inscrire('2027-02-13-p6-demandes')).montant as prix_49;
insert into public.inscriptions (session_id, utilisateur) values ('2027-02-07-p2-brunch','00000000-0000-0000-0000-00000000000a'); -- interdit
insert into public.profils (id, prenom, nom, profil) values ('00000000-0000-0000-0000-00000000000b','Pirate','X','independant'); -- interdit
select (public.demander_adhesion('etudiant')).statut;
reset role;
-- Utilisatrice B
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.profils (id, prenom, nom, profil) values ('00000000-0000-0000-0000-00000000000b','Béa','Test','independant');
select count(*) as inscriptions_visibles_par_b from public.inscriptions;   -- 0
select count(*) as profils_visibles_par_b from public.profils;   -- 1
select public.s_inscrire('2027-02-13-p6-demandes');  -- complet
update public.inscriptions set paiement='paye';  -- 0 ligne
reset role;
-- Admin : voit tout, marque payé, active l'adhésion
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as inscriptions_vues_admin from public.inscriptions;
update public.inscriptions set paiement='paye' where session_id='2027-02-06-p1-etudes';
update public.adhesions set statut='active', debut=current_date, fin=current_date+365;
reset role;
-- A est membre : prix membre sur un atelier IA
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select (public.s_inscrire('2027-02-06-p6-premiers-pas')).montant as prix_membre_39;
select (public.s_inscrire('2027-02-07-p2-brunch')).paiement as offert;
select public.annuler_inscription(id) from public.inscriptions where session_id='2027-02-13-p6-demandes';
select statut from public.inscriptions where session_id='2027-02-13-p6-demandes';
select public.supprimer_mon_compte();
reset role;
select count(*) as reste_inscriptions_a from public.inscriptions where utilisateur='00000000-0000-0000-0000-00000000000a';
select count(*) as reste_profil_a from public.profils where id='00000000-0000-0000-0000-00000000000a';
-- Simulations, progression Permis, ressources
insert into auth.users (id,email) values ('00000000-0000-0000-0000-00000000000d','d@x');
insert into public.ressources (titre, lien) values ('Fiche ouverte', 'https://exemple.be/a');
insert into public.ressources (titre, lien, session_id) values ('Support atelier IA', 'https://exemple.be/b', '2027-02-13-p6-demandes');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.simulations (outil, titre, donnees) values ('budget', 'Mon budget', '{"champs":[]}');
select count(*) as simulations_de_b from public.simulations;  -- 1
insert into public.simulations (utilisateur, outil, titre, donnees) values ('00000000-0000-0000-0000-00000000000d', 'budget', 'Pirate', '{}'); -- interdit
insert into public.permis_progression (donnees) values ('{"version":1}');
select titre as ressources_vues_par_b from public.ressources order by titre;  -- seulement la fiche ouverte
reset role;
set role anon; set request.jwt.claim.sub = '';
select count(*) as ressources_vues_anon from public.ressources;  -- 0
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select count(*) as simulations_vues_par_d from public.simulations;  -- 0
select count(*) as permis_vu_par_d from public.permis_progression;  -- 0
reset role;
-- Point de situation et batterie
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.points_situation (reponse) values ('clients');
insert into public.batteries (niveau) values (3);  -- refusé : pas d'accord
update public.profils set accord_batterie = now() where id = '00000000-0000-0000-0000-00000000000b';
insert into public.batteries (niveau) values (2);
insert into public.batteries (niveau) values (9);  -- refusé : niveau invalide
select count(*) as batteries_de_b from public.batteries;  -- 1
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as points_vus_admin_sans_accord from public.points_situation;  -- 0
select count(*) as batteries_vues_admin_sans_partage from public.batteries;  -- 0
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
update public.profils set recontact = true, partage_batterie = true where id = '00000000-0000-0000-0000-00000000000b';
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as points_vus_admin_avec_accord from public.points_situation;  -- 1
select count(*) as batteries_vues_admin_avec_partage from public.batteries;  -- 1
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
delete from public.batteries;
select count(*) as batteries_apres_effacement from public.batteries;  -- 0
reset role;

-- Espace admin : liste des comptes réservée à l’administratrice
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) >= 3 as admin_voit_les_comptes, bool_or(email is not null) as admin_voit_les_emails from public.admin_comptes();
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select 'ERREUR ATTENDUE (non admin) :' as test; select count(*) from public.admin_comptes();
reset role;
set role anon; set request.jwt.claim.sub = '';
select 'ERREUR ATTENDUE (anonyme) :' as test; select count(*) from public.admin_comptes();
reset role;
-- L’administratrice valide une adhésion et marque une inscription payée
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select statut, paiement from public.s_inscrire('2027-02-06-p1-etudes');
select statut from public.demander_adhesion('professionnel', 'annuel');
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select (select count(*) from public.adhesions) as adhesions_total, (select count(*) from public.inscriptions) as inscriptions_total;
update public.adhesions set statut = 'active', paiement = 'paye', debut = current_date, fin = current_date + 365 where statut = 'demandee';
select count(*) as adhesions_activees_par_admin from public.adhesions where statut = 'active';
update public.inscriptions set paiement = 'paye' where paiement = 'a_payer';
select count(*) as inscriptions_payees from public.inscriptions where paiement = 'paye';
update public.sessions set prix = 50, places = 15 where id = '2027-02-06-p1-etudes';
select prix, places from public.sessions where id = '2027-02-06-p1-etudes';
reset role;
-- Un compte ordinaire ne peut pas marquer « payé » ni changer un prix
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.inscriptions set paiement = 'offert';
update public.sessions set prix = 1;
reset role;
select count(*) filter (where paiement = 'offert' and montant > 0) as offerts_par_non_admin, (select prix from public.sessions where id = '2027-02-06-p1-etudes') as prix_inchange from public.inscriptions;

-- Demandes : tout le monde peut envoyer, seule l’administratrice lit
set role anon; set request.jwt.claim.sub = '';
insert into public.demandes (sorte, nom, email, message, outil) values ('outil', 'Amina', 'amina@exemple.be', 'Pouvez-vous me montrer ?', 'Budget');
select count(*) as demandes_vues_par_anonyme from public.demandes;
select 'ERREUR ATTENDUE (statut imposé) :' as test;
insert into public.demandes (nom, email, message, statut) values ('X', 'x@exemple.be', 'm', 'traitee');
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select count(*) as demandes_vues_par_non_admin from public.demandes;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
update public.demandes set statut = 'traitee', note_admin = 'Rappelée' where email = 'amina@exemple.be';
select count(*) as demandes_traitees_par_admin from public.demandes where statut = 'traitee';
reset role;
set role anon; set request.jwt.claim.sub = '';
insert into public.demandes (nom, email, message) select 'Spam', 'spam@exemple.be', 'm' from generate_series(1, 5);
select 'ERREUR ATTENDUE (6e demande en une heure) :' as test;
insert into public.demandes (nom, email, message) values ('Spam', 'spam@exemple.be', 'm');
reset role;

-- Messagerie : chacun sa conversation, l’administratrice répond
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.messages (utilisateur, texte, outil) values ('00000000-0000-0000-0000-00000000000b', 'Comment lire mon budget ?', 'Budget');
select 'ERREUR ATTENDUE (écrire dans la conversation d’un autre) :' as test;
insert into public.messages (utilisateur, texte) values ('00000000-0000-0000-0000-00000000000c', 'intrus');
select 'ERREUR ATTENDUE (se faire passer pour l’admin) :' as test;
insert into public.messages (utilisateur, texte, de_admin) values ('00000000-0000-0000-0000-00000000000b', 'faux', true);
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select count(*) as messages_vus_par_un_autre from public.messages;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select public.marquer_messages_lus('00000000-0000-0000-0000-00000000000b');
insert into public.messages (utilisateur, texte, de_admin) values ('00000000-0000-0000-0000-00000000000b', 'Bonjour, voici comment faire…', true);
select count(*) filter (where de_admin) as reponses_admin, count(*) filter (where not de_admin and lu) as lus_par_admin from public.messages;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select count(*) as ma_conversation from public.messages;
select public.marquer_messages_lus();
select count(*) filter (where de_admin and lu) as reponses_lues from public.messages;
select 'ERREUR ATTENDUE (non admin lit une autre conversation) :' as test;
select public.marquer_messages_lus('00000000-0000-0000-0000-00000000000a');
reset role;

-- Réponses types : réservées à l’administratrice
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select count(*) as reponses_types_vues_par_non_admin from public.reponses_types;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as reponses_types_de_depart from public.reponses_types;
insert into public.reponses_types (titre, texte) values ('Test', 'Bonjour {prenom}');
select count(*) as apres_ajout from public.reponses_types;
reset role;

-- Renoncer au contrat ici (rétractation dans les 14 jours)
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000e', 'e@x');
insert into public.inscriptions (session_id, utilisateur, montant) values
  ('2027-02-13-p1-budget', '00000000-0000-0000-0000-00000000000e', 25),
  ('2027-02-20-p1-individuel', '00000000-0000-0000-0000-00000000000e', 60);
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select 'ERREUR ATTENDUE (insertion directe interdite) :' as test;
insert into public.retractations (utilisateur, sorte, cible, libelle, nom, email, conclu_le)
  values ('00000000-0000-0000-0000-00000000000e', 'inscription', gen_random_uuid(), 'x', 'x', 'x', now());
select (public.renoncer_contrat('inscription', (select id from public.inscriptions where statut = 'inscrite' limit 1), 'Eve Test')).statut as retractation_recue;
select count(*) filter (where statut = 'annulee') >= 1 as inscription_annulee from public.inscriptions;
select (public.renoncer_contrat('inscription', (select cible from public.retractations limit 1), 'Eve Test')).statut as deuxieme_fois_meme_preuve;
select count(*) as mes_retractations from public.retractations;
reset role;
-- Délai dépassé : une inscription vieille de 20 jours
update public.inscriptions set cree_le = now() - interval '20 days', statut = 'inscrite'
  where id = (select id from public.inscriptions where utilisateur = '00000000-0000-0000-0000-00000000000e'
              and id not in (select cible from public.retractations) limit 1);
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select 'ERREUR ATTENDUE (délai dépassé) :' as test;
select public.renoncer_contrat('inscription', (select id from public.inscriptions where cree_le < now() - interval '15 days' limit 1), 'Eve Test');
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select count(*) as retractations_vues_par_un_autre from public.retractations;
select 'ERREUR ATTENDUE (renoncer au contrat d’un autre) :' as test;
select public.renoncer_contrat('inscription', (select id from public.inscriptions where utilisateur = '00000000-0000-0000-0000-00000000000e' limit 1), 'Intrus');
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as retractations_vues_par_admin from public.retractations;
update public.retractations set statut = 'remboursee';
select statut from public.retractations;
reset role;
select public.fin_delai_retractation('2026-12-07 23:30:00+00') as fin_pour_conclusion_le_8_a_bruxelles;
insert into public.adhesions (utilisateur, formule, rythme) values ('00000000-0000-0000-0000-00000000000e', 'etudiant', 'mensuel');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select (public.renoncer_contrat('adhesion', (select id from public.adhesions limit 1), 'Eve Test')).libelle as libelle_adhesion;
select statut as adhesion_annulee from public.adhesions;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select public.noter_accuse_envoye((select id from public.retractations order by recue_le limit 1));
select count(*) filter (where accuse_envoye_le is not null) as accuses_notes from public.retractations;
reset role;
-- Présence : seule l’administratrice peut la noter
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
update public.inscriptions set present = true;
select count(*) filter (where present) as presences_par_la_personne_elle_meme from public.inscriptions;
reset role;
