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
-- ===== Mes tickets et factures (pieces.sql) =====
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'pro@x'), ('00000000-0000-0000-0000-0000000000a9', 'suivi@x');
insert into public.profils (id, prenom, nom, profil) values ('00000000-0000-0000-0000-0000000000f1', 'Fanny', 'Pro', 'independant'), ('00000000-0000-0000-0000-0000000000a9', 'Gaby', 'Suivi', 'independant');
insert into public.adhesions (utilisateur, formule, statut, debut, fin) values ('00000000-0000-0000-0000-0000000000f1', 'professionnel', 'active', current_date - 10, current_date + 355);
-- L’administratrice active le suivi de Gaby
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into public.suivis (utilisateur, debut) values ('00000000-0000-0000-0000-0000000000a9', current_date - 30);
reset role;
-- Sans suivi ni adhésion Pro : refusé
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select 'ERREUR ATTENDUE (pièce sans accès) :' as test;
insert into public.pieces (chemin, type_fichier, taille, jour, montant, categorie, compte) values ('00000000-0000-0000-0000-00000000000a/1.jpg', 'image/jpeg', 1000, current_date, 12.5, 'repas', 'pro');
select 'ERREUR ATTENDUE (fichier sans accès) :' as test;
insert into storage.objects (bucket_id, name) values ('pieces', '00000000-0000-0000-0000-00000000000a/1.jpg');
reset role;
-- Gaby (suivi) et Fanny (Pro) ajoutent chacune une pièce
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a9';
insert into storage.objects (bucket_id, name) values ('pieces', '00000000-0000-0000-0000-0000000000a9/p1.jpg');
insert into public.pieces (chemin, type_fichier, taille, jour, montant, categorie, compte, fournisseur) values ('00000000-0000-0000-0000-0000000000a9/p1.jpg', 'image/jpeg', 120000, current_date, 45.9, 'carburant', 'pro', 'Station');
select 'ERREUR ATTENDUE (chemin d’un autre compte) :' as test;
insert into public.pieces (chemin, type_fichier, taille, jour, montant, categorie, compte) values ('00000000-0000-0000-0000-0000000000f1/x.jpg', 'image/jpeg', 1000, current_date, 1, 'autre', 'pro');
select count(*) as pieces_vues_par_gaby from public.pieces;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
insert into storage.objects (bucket_id, name) values ('pieces', '00000000-0000-0000-0000-0000000000f1/p2.pdf');
insert into public.pieces (chemin, type_fichier, taille, jour, montant, categorie, compte) values ('00000000-0000-0000-0000-0000000000f1/p2.pdf', 'application/pdf', 50000, current_date, 300, 'facture-vente', 'pro');
select count(*) as pieces_vues_par_fanny from public.pieces;
reset role;
-- L’administratrice : seulement les pièces et fichiers du client du suivi
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select count(*) as pieces_vues_par_admin_attendu_1 from public.pieces;
select count(*) as fichiers_vus_par_admin_attendu_1 from storage.objects where bucket_id = 'pieces';
select public.marquer_pieces_envoyees('00000000-0000-0000-0000-0000000000a9', to_char(current_date, 'YYYY-MM')) as pieces_marquees;
select 'ERREUR ATTENDUE (marquer les pièces d’un membre Pro) :' as test;
select public.marquer_pieces_envoyees('00000000-0000-0000-0000-0000000000f1', to_char(current_date, 'YYYY-MM'));
reset role;
-- Gaby ne peut plus modifier une pièce envoyée, ni la marquer elle-même
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a9';
select 'ERREUR ATTENDUE (pièce déjà envoyée) :' as test;
update public.pieces set montant = 1;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select 'ERREUR ATTENDUE (marquer soi-même envoyé) :' as test;
update public.pieces set envoye_le = now();
update public.pieces set note = 'ok' returning note as note_modifiee_par_fanny;
select 'ERREUR ATTENDUE (lire les fichiers d’un autre) :' as test;
select count(*) as fichiers_autres_attendu_0 from storage.objects where name like '00000000-0000-0000-0000-0000000000a9/%';
reset role;
-- Fin du suivi il y a un mois : lecture seule
update public.suivis set fin = current_date - 30 where utilisateur = '00000000-0000-0000-0000-0000000000a9';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a9';
select count(*) as gaby_voit_encore_attendu_1 from public.pieces;
select public.fin_acces_pieces('00000000-0000-0000-0000-0000000000a9') = current_date - 30 as fin_acces_correcte;
select 'ERREUR ATTENDUE (ajout après la fin du suivi) :' as test;
insert into public.pieces (chemin, type_fichier, taille, jour, montant, categorie, compte) values ('00000000-0000-0000-0000-0000000000a9/p3.jpg', 'image/jpeg', 1000, current_date, 1, 'autre', 'pro');
reset role;
-- Plus de 3 mois après : invisible, à effacer par l’administratrice
update public.suivis set debut = current_date - 200, fin = current_date - 100 where utilisateur = '00000000-0000-0000-0000-0000000000a9';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a9';
select count(*) as gaby_voit_attendu_0 from public.pieces;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select prenom, nb from public.pieces_a_effacer();
select * from public.fichiers_pieces_a_effacer();
delete from storage.objects where name = '00000000-0000-0000-0000-0000000000a9/p1.jpg' returning name as fichier_efface_par_admin;
select public.effacer_pieces_expirees('00000000-0000-0000-0000-0000000000a9') as fiches_effacees;
select 'ERREUR ATTENDUE (effacer un compte encore actif) :' as test;
select public.effacer_pieces_expirees('00000000-0000-0000-0000-0000000000f1');
reset role;
-- Réservé aux indépendants : un salarié membre Pro ou une formule Entreprise n’ont pas accès
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b7', 'salarie@x'), ('00000000-0000-0000-0000-0000000000b8', 'entreprise@x');
insert into public.profils (id, prenom, nom, profil) values ('00000000-0000-0000-0000-0000000000b7', 'Sam', 'Salarié', 'salarie'), ('00000000-0000-0000-0000-0000000000b8', 'Eva', 'Entreprise', 'independant');
insert into public.adhesions (utilisateur, formule, statut, debut, fin) values ('00000000-0000-0000-0000-0000000000b7', 'professionnel', 'active', current_date - 5, current_date + 360), ('00000000-0000-0000-0000-0000000000b8', 'entreprise', 'active', current_date - 5, current_date + 360);
select public.peut_ranger_pieces('00000000-0000-0000-0000-0000000000b7') as salarie_pro_attendu_f,
       public.peut_ranger_pieces('00000000-0000-0000-0000-0000000000b8') as entreprise_attendu_f,
       public.peut_ranger_pieces('00000000-0000-0000-0000-0000000000f1') as independant_pro_attendu_t;
-- Paiement en ligne (paiements.sql) ------------------------------------------------
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'payeur@x'), ('00000000-0000-0000-0000-0000000000e2', 'autre@x');
insert into public.profils (id, prenom, nom, profil) values ('00000000-0000-0000-0000-0000000000e1', 'Paul', 'Payeur', 'independant'), ('00000000-0000-0000-0000-0000000000e2', 'Olga', 'Autre', 'etudiant');
insert into public.inscriptions (id, session_id, utilisateur, montant) values ('00000000-0000-0000-0000-0000000000f9', '2027-02-06-p1-etudes', '00000000-0000-0000-0000-0000000000e1', 45);
insert into public.adhesions (id, utilisateur, formule, rythme) values ('00000000-0000-0000-0000-0000000000fa', '00000000-0000-0000-0000-0000000000e1', 'professionnel', 'mensuel');
insert into public.paiements (utilisateur, objet, reference, libelle, montant, stripe_session) values
  ('00000000-0000-0000-0000-0000000000e1', 'inscription', '00000000-0000-0000-0000-0000000000f9', 'Atelier', 45, 'cs_test_1'),
  ('00000000-0000-0000-0000-0000000000e1', 'adhesion', '00000000-0000-0000-0000-0000000000fa', 'Membre Pro', 15, 'cs_test_2');
insert into public.paiements (utilisateur, objet, offre, libelle, montant, stripe_session) values
  ('00000000-0000-0000-0000-0000000000e1', 'offre_outil', 'pass7', 'Pass 7 jours', 6.90, 'cs_test_3');
-- Le navigateur ne peut pas confirmer un paiement
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select 'ERREUR ATTENDUE (confirmer depuis le navigateur) :' as test;
select public.confirmer_paiement('cs_test_1');
select public.a_acces_outil('budget') as acces_avant_attendu_f;
reset role;
set role service_role;
select (public.confirmer_paiement('cs_test_1')).statut as inscription_payee;
select (public.confirmer_paiement('cs_test_1')).statut as deuxieme_fois_sans_effet;
select (public.confirmer_paiement('cs_test_2')).statut as adhesion_payee;
select (public.confirmer_paiement('cs_test_3', 7, 'tous')).statut as pass_paye;
reset role;
select paiement as inscription_attendu_paye from public.inscriptions where id = '00000000-0000-0000-0000-0000000000f9';
select statut, paiement, fin - debut between 27 and 30 as un_mois from public.adhesions where id = '00000000-0000-0000-0000-0000000000fa';
select count(*) as acces_crees_attendu_1 from public.acces_outils where utilisateur = '00000000-0000-0000-0000-0000000000e1';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select public.a_acces_outil('budget') as acces_apres_attendu_t;
select count(*) as paiements_vus_par_paul_attendu_3 from public.paiements;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e2';
select count(*) as paiements_vus_par_olga_attendu_0 from public.paiements;
select public.a_acces_outil('budget') as acces_olga_attendu_f;
select 'ERREUR ATTENDUE (créer un paiement depuis le navigateur) :' as test;
insert into public.paiements (utilisateur, objet, libelle, montant) values ('00000000-0000-0000-0000-0000000000e2', 'offre_outil', 'x', 1);
reset role;
