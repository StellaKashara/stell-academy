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
      const [comptes, sessions, inscriptions, adhesions, points, batteries, demandes, messages, reponsesTypes, retractations] = await Promise.all([
        sb.rpc("admin_comptes").then(verifier),
        sb.from("sessions").select("*").order("jour").then(verifier),
        sb.from("inscriptions").select("*").order("cree_le", { ascending: false }).then(verifier),
        sb.from("adhesions").select("*").order("cree_le", { ascending: false }).then(verifier),
        sb.from("points_situation").select("utilisateur, reponse, cree_le").order("cree_le", { ascending: false }).limit(500).then(verifier),
        sb.from("batteries").select("utilisateur, niveau, cree_le").order("cree_le", { ascending: false }).limit(500).then(verifier),
        sb.from("demandes").select("*").order("cree_le", { ascending: false }).limit(500).then(verifier),
        sb.from("messages").select("*").order("cree_le", { ascending: false }).limit(2000).then(verifier),
        sb.from("reponses_types").select("*").order("ordre").order("titre").then(verifier).catch(() => []),
        sb.from("retractations").select("*").order("recue_le", { ascending: false }).then(verifier).catch(() => []),
      ]);
      // Tickets et factures (pieces.sql) : seulement les clients du suivi ; tableau vide si le fichier n’est pas encore installé.
      const [suivis, pieces, aEffacer] = await Promise.all([
        sb.from("suivis").select("*").then(verifier).catch(() => null),
        sb.from("pieces").select("*").order("jour", { ascending: false }).limit(5000).then(verifier).catch(() => []),
        sb.rpc("pieces_a_effacer").then(verifier).catch(() => []),
      ]);
      return { comptes, sessions: sessions.map(normaliser), inscriptions, adhesions, points, batteries, demandes, messages, reponsesTypes, retractations, suivis, pieces, aEffacer };
    },
    async activerSuivi(utilisateur, debut) {
      verifier(await sb.from("suivis").upsert({ utilisateur, debut, fin: null, modifie_le: new Date().toISOString() }));
    },
    async arreterSuivi(utilisateur, fin) {
      verifier(await sb.from("suivis").update({ fin, modifie_le: new Date().toISOString() }).eq("utilisateur", utilisateur));
    },
    async majSuivi(utilisateur, champs) {
      verifier(await sb.from("suivis").update({ ...champs, modifie_le: new Date().toISOString() }).eq("utilisateur", utilisateur));
    },
    async fichierPiece(piece) { return verifier(await sb.storage.from("pieces").download(piece.chemin)); },
    async marquerEnvoye(utilisateur, mois, envoye = true) {
      return verifier(await sb.rpc("marquer_pieces_envoyees", { personne: utilisateur, mois, envoye }));
    },
    /** Efface les fichiers arrivés au terme des 3 mois (et ceux des comptes supprimés), puis leurs fiches. */
    async menagePieces(comptes) {
      const chemins = verifier(await sb.rpc("fichiers_pieces_a_effacer")) || [];
      const liste = chemins.map((c) => (typeof c === "string" ? c : c.fichiers_pieces_a_effacer));
      for (let i = 0; i < liste.length; i += 100) verifier(await sb.storage.from("pieces").remove(liste.slice(i, i + 100)));
      for (const u of comptes) verifier(await sb.rpc("effacer_pieces_expirees", { personne: u }));
      return liste.length;
    },
    async majInscription(id, champs) { verifier(await sb.from("inscriptions").update(champs).eq("id", id)); },
    async majDemande(id, champs) { verifier(await sb.from("demandes").update(champs).eq("id", id)); },
    async majRetractation(id, champs) { verifier(await sb.from("retractations").update(champs).eq("id", id)); },
    async renvoyerAccuse(id) {
      const { data, error } = await sb.functions.invoke("accuse-retractation", { body: { id } });
      if (error || !data?.envoye_le) throw error || new Error("envoi_impossible");
    },
    async repondre(utilisateur, texte) {
      return verifier(await sb.from("messages").insert({ utilisateur, texte, de_admin: true }).select().single());
    },
    async enregistrerReponseType({ id, titre, texte, ordre }) {
      if (id) verifier(await sb.from("reponses_types").update({ titre, texte, ordre }).eq("id", id));
      else verifier(await sb.from("reponses_types").insert({ titre, texte, ordre }));
    },
    async supprimerReponseType(id) { verifier(await sb.from("reponses_types").delete().eq("id", id)); },
    async marquerLus(utilisateur) { verifier(await sb.rpc("marquer_messages_lus", { conversation: utilisateur })); },
    /** Nouveaux messages en direct (toutes les conversations). */
    ecouter(rappel) {
      const canal = sb.channel("messages-admin")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (charge) => rappel(charge.new))
        .subscribe();
      return () => sb.removeChannel(canal);
    },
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
  const msg = (id, utilisateur, n, de_admin, texte, extra = {}) => ({ id, utilisateur, cree_le: new Date(Date.now() - n * 36e5).toISOString(), de_admin, texte, lu: de_admin || n > 30, outil: null, simulation: null, ...extra });
  let messages = [
    msg("m1", "a1", 50, false, "Bonjour, est-ce que l’atelier du 6 février est adapté si je suis en première année ?"),
    msg("m2", "a1", 48, true, "Bonjour Amina ! Oui, tout à fait : il est pensé pour les étudiants de toutes les années. À bientôt !"),
    msg("m3", "a1", 2, false, "Ma question sur ma simulation « Budget de février » : je ne comprends pas pourquoi mon reste à vivre est négatif.", {
      outil: "Stell’ Budget", simulation: { titre: "Budget de février", resume: [["Revenus", "850 €"], ["Dépenses", "910 €"], ["Reste", "−60 €"]] } }),
    msg("m4", "a2", 5, false, "Pouvez-vous m’expliquer comment utiliser l’outil « Simulateur de crédit » ?\nCe que je cherche à calculer : le coût total pour un utilitaire.", { outil: "Simulateur de crédit" }),
    msg("m5", "a4", 80, false, "Merci pour la formation, c’était top !"),
    msg("m6", "a4", 79, true, "Merci beaucoup Marc, au plaisir de vous revoir !"),
  ];
  let retractations = [{ id: "ret1", utilisateur: "a2", sorte: "inscription", cible: "x", libelle: "Inscription : « Premiers pas avec l’IA » · 06/02/2027", nom: "Exemple Démo", email: "exemple@demo.be", conclu_le: jours(3), recue_le: jours(1), accuse_envoye_le: jours(1), statut: "recue" }];
  const ecouteurs = [];
  let reponsesTypes = [
    { id: "r1", titre: "Merci pour votre message", ordre: 10, texte: "Bonjour {prenom},\n\nMerci pour votre message ! Je reviens vers vous très vite avec une réponse complète.\n\nBelle journée,\nStell’ A-cademy" },
    { id: "r2", titre: "S’inscrire à un atelier", ordre: 20, texte: "Bonjour {prenom},\n\nPour vous inscrire à un atelier, rien de plus simple :\n1. Ouvrez la page du pôle concerné et choisissez la date dans le tableau « Prochaines sessions ».\n2. Touchez « S’inscrire » : votre inscription apparaît ensuite dans « Mon espace ».\n3. Vous recevez les informations pratiques avant la session.\n\nN’hésitez pas si vous avez la moindre question !\nStell’ A-cademy" },
    { id: "r3", titre: "Infos sur l’adhésion", ordre: 30, texte: "Bonjour {prenom},\n\nL’adhésion au réseau Stell’ A-cademy existe en trois formules :\n- Étudiant : 50 € par an ou 5 € par mois ;\n- Professionnel : 150 € par an ou 15 € par mois ;\n- Entreprise : 450 € par an.\n\nElle donne accès au tarif membre sur les ateliers, aux rencontres réseau et aux supports des ateliers. Vous pouvez la demander depuis « Mon espace » ; elle est activée dès réception de votre paiement.\n\nAu plaisir de vous compter parmi nous !\nStell’ A-cademy" },
    { id: "r4", titre: "Aide sur un outil", ordre: 40, texte: "Bonjour {prenom},\n\nMerci pour votre question sur l’outil. Voici comment procéder :\n\n\nSi vous bloquez à une étape, dites-moi laquelle et je vous guide.\nStell’ A-cademy" },
    { id: "r5", titre: "Question qui demande un rendez-vous", ordre: 50, texte: "Bonjour {prenom},\n\nMerci pour votre question. Elle dépend de votre situation personnelle : pour vous répondre correctement, il faut la regarder en détail, ce qui n’est pas possible par message.\n\nJe vous propose de commencer par une consultation découverte gratuite de 30 minutes. Si une analyse plus poussée est utile ensuite, elle se fait lors d’un rendez-vous payant, dont le tarif vous est communiqué à l’avance.\n\nÀ très vite,\nStell’ A-cademy" },
  ];
  let suivis = [{ utilisateur: "a2", debut: jours(60).slice(0, 10), fin: null, modifie_le: jours(60) }];
  const moisPasse = new Date(); moisPasse.setDate(1); moisPasse.setMonth(moisPasse.getMonth() - 1);
  const jourDe = (d, j) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
  const maintenant = new Date();
  let pieces = [
    ["pc1", jourDe(maintenant, 2), 52.3, "carburant", "pro", "Station Total", "image/jpeg", null],
    ["pc2", jourDe(maintenant, 5), 18.9, "fournitures", "pro", "Papeterie du Centre", "application/pdf", null],
    ["pc3", jourDe(moisPasse, 12), 39.0, "telephone-internet", "pro", "Proximus", "application/pdf", jours(3)],
    ["pc4", jourDe(moisPasse, 20), 650, "facture-vente", "pro", "Client : Atelier Lumière", "application/pdf", jours(3)],
    ["pc5", jourDe(moisPasse, 26), 24.5, "repas", "prive", "Brasserie", "image/jpeg", null],
  ].map(([id, jour, montant, categorie, compte, fournisseur, type_fichier, envoye_le]) => ({
    id, utilisateur: "a2", chemin: `a2/${jour.slice(0, 7)}/${id}`, jour, montant, categorie, compte, fournisseur, type_fichier, taille: 120000, note: null, cree_le: jours(1), envoye_le,
  }));
  const aEffacer = [];
  const pause = () => new Promise((r) => setTimeout(r, 200));
  return {
    demo: true,
    async activerSuivi(utilisateur, debut) { await pause(); const avant = suivis.find((x) => x.utilisateur === utilisateur); suivis = [...suivis.filter((x) => x.utilisateur !== utilisateur), { ...avant, utilisateur, debut, fin: null }]; },
    async arreterSuivi(utilisateur, fin) { await pause(); suivis = suivis.map((x) => (x.utilisateur === utilisateur ? { ...x, fin } : x)); },
    async majSuivi(utilisateur, champs) { await pause(); suivis = suivis.map((x) => (x.utilisateur === utilisateur ? { ...x, ...champs } : x)); },
    async fichierPiece(piece) { return new Blob([`Démonstration : pièce « ${piece.fournisseur} » du ${piece.jour}.`], { type: "text/plain" }); },
    async marquerEnvoye(utilisateur, mois, envoye = true) {
      await pause();
      pieces = pieces.map((x) => (x.utilisateur === utilisateur && x.jour.slice(0, 7) === mois ? { ...x, envoye_le: envoye ? new Date().toISOString() : null } : x));
    },
    async menagePieces() { await pause(); return 0; },
    async utilisateur() { return { id: "admin-demo", email: "contact@stellacademy.com" }; },
    async estAdmin() { return true; },
    async tout() {
      return { comptes, sessions: [...sessions], inscriptions: [...inscriptions], adhesions: [...adhesions], points, batteries, demandes: [...demandes], messages: [...messages], reponsesTypes: [...reponsesTypes].sort((a, b) => a.ordre - b.ordre), retractations: [...retractations], suivis: [...suivis], pieces: [...pieces], aEffacer };
    },
    async majInscription(id, champs) { await pause(); inscriptions = inscriptions.map((i) => (i.id === id ? { ...i, ...champs } : i)); },
    async repondre(utilisateur, texte) {
      await pause();
      const ligne = { id: `m${Date.now()}`, utilisateur, cree_le: new Date().toISOString(), de_admin: true, texte, lu: false, outil: null, simulation: null };
      messages = [ligne, ...messages];
      return ligne;
    },
    async enregistrerReponseType(l) {
      await pause();
      if (l.id) reponsesTypes = reponsesTypes.map((r) => (r.id === l.id ? { ...r, ...l } : r));
      else reponsesTypes = [...reponsesTypes, { ...l, id: `r${Date.now()}` }];
    },
    async supprimerReponseType(id) { await pause(); reponsesTypes = reponsesTypes.filter((r) => r.id !== id); },
    async marquerLus(utilisateur) { messages = messages.map((m) => (m.utilisateur === utilisateur && !m.de_admin ? { ...m, lu: true } : m)); },
    ecouter(rappel) { ecouteurs.push(rappel); return () => {}; },
    async majDemande(id, champs) { await pause(); demandes = demandes.map((d) => (d.id === id ? { ...d, ...champs } : d)); },
    async majRetractation(id, champs) { await pause(); retractations = retractations.map((x) => (x.id === id ? { ...x, ...champs } : x)); },
    async renvoyerAccuse(id) { await pause(); retractations = retractations.map((x) => (x.id === id ? { ...x, accuse_envoye_le: new Date().toISOString() } : x)); },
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
