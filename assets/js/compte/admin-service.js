// Espace admin : accès aux données (vraie base Supabase) ou démonstration avec des personnes fictives.
// La base vérifie elle-même que la personne connectée est administratrice (schema.sql, admin.sql) :
// ce fichier ne fait qu’afficher ce que la base accepte de montrer.
import { client, normaliser } from "./service.js";

function verifier({ data, error }) {
  if (error) throw error;
  return data;
}

/** Données « base » d’une session à partir des champs du formulaire (verifierSession). */
const versBase = (l) => {
  const ligne = { ...l };
  if (ligne.debut) ligne.debut = ligne.debut.slice(0, 5);
  if (ligne.fin) ligne.fin = ligne.fin.slice(0, 5);
  return ligne;
};

export async function adminSupabase() {
  const sb = await client();
  return {
    demo: false,
    async utilisateur() {
      const { data } = await sb.auth.getSession();
      return data.session ? { id: data.session.user.id, email: data.session.user.email } : null;
    },
    async estAdmin() {
      const { data, error } = await sb.rpc("est_admin");
      return !error && data === true;
    },
    async tout() {
      const [comptes, sessions, inscriptions, adhesions, points, batteries, demandes] = await Promise.all([
        sb.rpc("admin_comptes").then(verifier),
        sb.from("sessions").select("*").order("jour").then(verifier),
        sb.from("inscriptions").select("*").order("cree_le", { ascending: false }).then(verifier),
        sb.from("adhesions").select("*").order("cree_le", { ascending: false }).then(verifier),
        sb.from("points_situation").select("utilisateur, reponse, cree_le").order("cree_le", { ascending: false }).limit(500).then(verifier),
        sb.from("batteries").select("utilisateur, niveau, cree_le").order("cree_le", { ascending: false }).limit(500).then(verifier),
        sb.from("demandes").select("*").order("cree_le", { ascending: false }).limit(500).then(verifier),
      ]);
      return { comptes, sessions: sessions.map(normaliser), inscriptions, adhesions, points, batteries, demandes };
    },
    async majInscription(id, champs) { verifier(await sb.from("inscriptions").update(champs).eq("id", id)); },
    async majDemande(id, champs) { verifier(await sb.from("demandes").update(champs).eq("id", id)); },
    async majAdhesion(id, champs) { verifier(await sb.from("adhesions").update(champs).eq("id", id)); },
    async majSession(id, ligne) { verifier(await sb.from("sessions").update(versBase(ligne)).eq("id", id)); },
    async creerSession(ligne) { verifier(await sb.from("sessions").insert(versBase(ligne))); },
  };
}

/** Démonstration (aperçu privé) : personnes et inscriptions inventées, rien n’est enregistré. */
export function adminDemo(sessionsPage = []) {
  const jours = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const comptes = [
    ["a1", "Amina", "Diallo", "etudiant", "comptabilite", true, 1],
    ["a2", "Lucas", "Peeters", "independant", null, false, 3],
    ["a3", "Sofia", "Benali", "etudiant", "droit", true, 4],
    ["a4", "Marc", "Dubois", "entreprise", null, true, 9],
    ["a5", "Nadia", "Kabongo", "particulier", null, false, 12],
    ["a6", null, null, null, null, false, 0],
  ].map(([id, prenom, nom, profil, domaine, newsletter, n]) => ({
    id, prenom, nom, profil, domaine, newsletter, cree_le: jours(n), derniere_connexion: jours(Math.max(n - 1, 0)),
    confirme: id !== "a6", email: prenom ? `${prenom.toLowerCase()}.${nom.toLowerCase()}@exemple.be` : "nouveau@exemple.be",
    telephone: id === "a1" ? "0470 00 00 00" : null, metier: null, recontact: id === "a3", partage_batterie: id === "a3",
  }));
  const s = (i) => sessionsPage[i]?.id;
  let inscriptions = [
    ["i1", s(0), "a1", "a_payer", 25], ["i2", s(0), "a3", "paye", 25], ["i3", s(0), "a5", "a_payer", 45],
    ["i4", s(3), "a2", "paye", 15], ["i5", s(3), "a4", "a_payer", 15], ["i6", s(6), "a4", "a_payer", 39],
    ["i7", s(1), "a1", "offert", 0],
  ].filter((l) => l[1]).map(([id, session_id, utilisateur, paiement, montant], k) => ({
    id, session_id, utilisateur, statut: "inscrite", paiement, montant, cree_le: jours(k + 1),
  }));
  let adhesions = [
    { id: "h1", utilisateur: "a2", formule: "professionnel", rythme: "annuel", statut: "demandee", paiement: "a_payer", debut: null, fin: null, cree_le: jours(2) },
    { id: "h2", utilisateur: "a3", formule: "etudiant", rythme: "mensuel", statut: "demandee", paiement: "a_payer", debut: null, fin: null, cree_le: jours(1) },
    { id: "h3", utilisateur: "a4", formule: "entreprise", rythme: "annuel", statut: "active", paiement: "paye", debut: jours(8).slice(0, 10), fin: "2027-12-01", cree_le: jours(9) },
  ];
  let sessions = sessionsPage.map((x) => ({ ...x, publiee: true })).sort((a, b) => a.date.localeCompare(b.date));
  const points = [{ utilisateur: "a3", reponse: "reorientation", cree_le: jours(1) }];
  const batteries = [{ utilisateur: "a3", niveau: 2, cree_le: jours(0) }];
  let demandes = [
    { id: "d1", cree_le: jours(0), sorte: "outil", pole: "3", nom: "Lucas Peeters", email: "lucas.peeters@exemple.be", activite: "Graphiste indépendant",
      outil: "Stell’ Budget", message: "J’aimerais qu’on me montre comment utiliser l’outil « Stell’ Budget ».\nCe que je cherche à calculer : mon budget mensuel avec des revenus irréguliers.\nMes disponibilités (visio ou téléphone) : mardi après-midi", statut: "nouvelle", note_admin: null, page: "/contact/" },
    { id: "d2", cree_le: jours(1), sorte: "outil", pole: "3", nom: "Amina Diallo", email: "amina.diallo@exemple.be", activite: null,
      outil: "Simulateur de crédit", message: "J’hésite entre deux résultats avec l’outil « Simulateur de crédit » et j’aimerais de l’aide pour les comparer.\nMes deux options : 10 ans à 3,2 % ou 15 ans à 3,6 %.\nMes questions : laquelle coûte le moins au total ?", statut: "en_cours", note_admin: "Rendez-vous proposé jeudi 10 h.", page: "/contact/" },
    { id: "d3", cree_le: jours(3), sorte: "devis", pole: "6", nom: "Marc Dubois", email: "marc.dubois@exemple.be", activite: "Agence immobilière (8 personnes)",
      outil: null, message: "Nous voudrions une formation IA pour toute l’équipe, en mars si possible.", statut: "nouvelle", note_admin: null, page: "/demander-un-devis/" },
    { id: "d4", cree_le: jours(6), sorte: "contact", pole: "autre", nom: "Nadia Kabongo", email: "nadia.kabongo@exemple.be", activite: null,
      outil: null, message: "Bonjour, proposez-vous des ateliers le samedi ?", statut: "traitee", note_admin: "Répondu par e-mail.", page: "/contact/" },
  ];
  const pause = () => new Promise((r) => setTimeout(r, 200));
  return {
    demo: true,
    async utilisateur() { return { id: "admin-demo", email: "contact@stellacademy.com" }; },
    async estAdmin() { return true; },
    async tout() {
      return { comptes, sessions: [...sessions], inscriptions: [...inscriptions], adhesions: [...adhesions], points, batteries, demandes: [...demandes] };
    },
    async majInscription(id, champs) { await pause(); inscriptions = inscriptions.map((i) => (i.id === id ? { ...i, ...champs } : i)); },
    async majDemande(id, champs) { await pause(); demandes = demandes.map((d) => (d.id === id ? { ...d, ...champs } : d)); },
    async majAdhesion(id, champs) { await pause(); adhesions = adhesions.map((a) => (a.id === id ? { ...a, ...champs } : a)); },
    async majSession(id, ligne) {
      await pause();
      sessions = sessions.map((x) => (x.id === id ? { ...x, ...ligne, date: ligne.jour ?? x.date } : x));
    },
    async creerSession(ligne) {
      await pause();
      if (sessions.some((x) => x.id === ligne.id)) throw Object.assign(new Error("duplicate key"), { code: "23505" });
      sessions = [...sessions, { ...ligne, date: ligne.jour }].sort((a, b) => a.date.localeCompare(b.date));
    },
  };
}
