-- Généré par generer_sessions.py depuis _source/sessions.json : ne pas modifier à la main.
insert into public.sessions (id, pole, titre, format, lieu, jour, debut, fin, places, prix, prix_membre, prix_etudiant) values
  ('2027-02-06-p1-etudes', 1, 'Organiser ses études et gérer son temps', 'Atelier collectif', 'En ligne', '2027-02-06', '10:00', '13:00', 12, 45, 36, 25),
  ('2027-02-13-p1-budget', 1, 'Gérer son budget d’étudiant', 'Atelier collectif', 'En ligne', '2027-02-13', '10:00', '13:00', 12, 45, 36, 25),
  ('2027-02-20-p1-individuel', 1, 'Méthodes de travail et préparation aux examens', 'Formation individuelle', 'En ligne ou sur place', '2027-02-20', null, null, 6, 60, 48, null),
  ('2027-02-07-p2-brunch', 2, 'Brunch réseau des indépendants', 'Rencontre réseau', null, '2027-02-07', '10:30', '13:00', 30, 15, 0, null),
  ('2027-02-14-p2-pitch', 2, 'Atelier pitch & speed networking', 'Rencontre réseau', null, '2027-02-14', '10:30', '13:00', 30, 15, 0, null),
  ('2027-02-21-p2-etudiants-entreprises', 2, 'Rencontre étudiants & entreprises', 'Événement partenaire', null, '2027-02-21', '14:00', '17:00', 40, 15, 0, null),
  ('2027-02-06-p6-premiers-pas', 6, 'Premiers pas avec l’IA', 'Atelier collectif', 'En ligne', '2027-02-06', '14:00', '17:00', 12, 49, 39, null),
  ('2027-02-13-p6-demandes', 6, 'Bien formuler ses demandes à une IA', 'Atelier collectif', 'En ligne', '2027-02-13', '14:00', '17:00', 12, 49, 39, null),
  ('2027-02-20-p6-individuel', 6, 'Gagner du temps avec l’IA dans votre activité', 'Accompagnement individuel', 'En ligne ou sur place', '2027-02-20', null, null, 6, 95, 76, null)
on conflict (id) do update set pole = excluded.pole, titre = excluded.titre, format = excluded.format, lieu = excluded.lieu, jour = excluded.jour, debut = excluded.debut, fin = excluded.fin, places = excluded.places, prix = excluded.prix, prix_membre = excluded.prix_membre, prix_etudiant = excluded.prix_etudiant;
