// Accès aux données de l’espace membre : la vraie base (Supabase) ou un mode démonstration
// (aperçu privé, rien n’est envoyé ni enregistré ailleurs que dans l’onglet).
import { SUPABASE_URL, SUPABASE_CLE_PUBLIQUE, SUPABASE_JS, estConfigure } from "./config.js";
import { prixPour } from "./logique.js";
import { cheminPiece } from "./pieces-logique.js";

let promesseClient = null;

/** Client Supabase (chargé une seule fois). */
export function client() {
  if (!estConfigure()) return Promise.reject(new Error("non_configure"));
  if (!promesseClient) {
    promesseClient = import(SUPABASE_JS).then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIQUE, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      }));
  }
  return promesseClient;
}

const court = (h) => (h ? String(h).slice(0, 5) : null);
export const normaliser = (s) => ({
  id: s.id, pole: s.pole, date: s.jour, debut: court(s.debut), fin: court(s.fin),
  titre: s.titre, format: s.format, lieu: s.lieu, places: s.places,
  prix: Number(s.prix), prix_membre: s.prix_membre == null ? null : Number(s.prix_membre),
  prix_etudiant: s.prix_etudiant == null ? null : Number(s.prix_etudiant),
  publiee: s.publiee !== false,
});

function verifier({ data, error }) {
  if (error) throw error;
  return data;
}

/** Service branché sur Supabase. */
export async function serviceSupabase() {
  const sb = await client();
  return {
    demo: false,
    async utilisateur() {
      const { data } = await sb.auth.getSession();
      return data.session ? { id: data.session.user.id, email: data.session.user.email } : null;
    },
    surChangement(rappel) {
      sb.auth.onAuthStateChange((evenement) => {
        if (evenement === "PASSWORD_RECOVERY") rappel("recuperation");
        else if (evenement === "SIGNED_IN" || evenement === "SIGNED_OUT") rappel(evenement);
      });
    },
    async connexionMotDePasse(email, mdp) {
      verifier(await sb.auth.signInWithPassword({ email: email.trim(), password: mdp }));
    },
    /** Crée le compte ; renvoie true si l’adresse doit d’abord être confirmée par e-mail. */
    async creerCompte(email, mdp, retour) {
      const data = verifier(await sb.auth.signUp({ email: email.trim(), password: mdp, options: { emailRedirectTo: retour } }));
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error("User already registered");
      }
      return !data.session;
    },
    async motDePasseOublie(email, retour) {
      verifier(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: retour }));
    },
    async changerMotDePasse(mdp) { verifier(await sb.auth.updateUser({ password: mdp })); },
    async envoyerLien(email, retour) {
      verifier(await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: retour } }));
    },
    async deconnexion() { await sb.auth.signOut(); },
    async profil() {
      const u = await this.utilisateur();
      return verifier(await sb.from("profils").select("*").eq("id", u.id).maybeSingle());
    },
    async enregistrerProfil(donnees) {
      const u = await this.utilisateur();
      const ligne = { id: u.id, ...donnees, modifie_le: new Date().toISOString() };
      verifier(await sb.from("profils").upsert(ligne));
    },
    async sessions() {
      return verifier(await sb.from("sessions").select("*").eq("publiee", true).order("jour")).map(normaliser);
    },
    async placesRestantes() {
      const lignes = verifier(await sb.rpc("places_restantes"));
      return Object.fromEntries(lignes.map((l) => [l.session_id, l.restantes]));
    },
    async mesInscriptions() {
      return verifier(await sb.from("inscriptions").select("*").order("cree_le", { ascending: false }));
    },
    async sInscrire(sessionId) { return verifier(await sb.rpc("s_inscrire", { session: sessionId })); },
    async annuler(inscriptionId) { verifier(await sb.rpc("annuler_inscription", { inscription: inscriptionId })); },
    async monAdhesion() {
      const lignes = verifier(await sb.from("adhesions").select("*").order("cree_le", { ascending: false }).limit(1));
      return lignes[0] || null;
    },
    async demanderAdhesion(formule, rythme) {
      return verifier(await sb.rpc("demander_adhesion", { choix: formule, rythme_choisi: rythme }));
    },
    async mesSimulations() {
      return verifier(await sb.from("simulations").select("id, outil, titre, resume, cree_le").order("cree_le", { ascending: false }));
    },
    async simulation(id) {
      return verifier(await sb.from("simulations").select("*").eq("id", id).maybeSingle());
    },
    async enregistrerSimulation(ligne) {
      return verifier(await sb.from("simulations").insert(ligne).select("id").single());
    },
    async supprimerSimulation(id) { verifier(await sb.from("simulations").delete().eq("id", id)); },
    async permis() {
      return verifier(await sb.from("permis_progression").select("donnees, modifie_le").maybeSingle());
    },
    async enregistrerPermis(donnees) {
      const u = await this.utilisateur();
      verifier(await sb.from("permis_progression").upsert({ utilisateur: u.id, donnees, modifie_le: new Date().toISOString() }));
    },
    async ressources() {
      return verifier(await sb.from("ressources").select("id, titre, description, lien, pole, session_id").order("cree_le", { ascending: false }));
    },
    async monPoint() {
      const l = verifier(await sb.from("points_situation").select("reponse, cree_le").order("cree_le", { ascending: false }).limit(1));
      return l[0] || null;
    },
    async enregistrerPoint(reponse) { verifier(await sb.from("points_situation").insert({ reponse })); },
    async mesBatteries() {
      return verifier(await sb.from("batteries").select("niveau, cree_le").order("cree_le", { ascending: false }).limit(30));
    },
    async enregistrerBatterie(niveau) { verifier(await sb.from("batteries").insert({ niveau })); },
    async effacerBatteries() {
      const u = await this.utilisateur();
      verifier(await sb.from("batteries").delete().eq("utilisateur", u.id));
    },
    /** Met à jour les accords (recontact, accord_batterie, partage_batterie) du profil. */
    async majAccords(accords) {
      const u = await this.utilisateur();
      verifier(await sb.from("profils").update({ ...accords, modifie_le: new Date().toISOString() }).eq("id", u.id));
    },
    async supprimerCompte() {
      // Les fichiers des tickets et factures d’abord (la suppression du compte efface les fiches, pas les fichiers).
      try {
        const chemins = (await this.mesPieces()).map((p) => p.chemin);
        for (let i = 0; i < chemins.length; i += 100) await sb.storage.from("pieces").remove(chemins.slice(i, i + 100));
      } catch { /* l’administratrice fait le ménage des fichiers restants */ }
      verifier(await sb.rpc("supprimer_mon_compte"));
      await sb.auth.signOut();
    },
    async estAdmin() {
      try { return (await sb.rpc("est_admin")).data === true; } catch { return false; }
    },
    async mesMessages() {
      return verifier(await sb.from("messages").select("*").order("cree_le").limit(500));
    },
    async envoyerMessage({ texte, outil = null, simulation = null }) {
      const u = await this.utilisateur();
      return verifier(await sb.from("messages").insert({ utilisateur: u.id, texte, outil, simulation }).select().single());
    },
    async marquerMessagesLus() { await sb.rpc("marquer_messages_lus"); },
    async nbMessagesNonLus() {
      const { count, error } = await sb.from("messages").select("id", { count: "exact", head: true }).eq("de_admin", true).eq("lu", false);
      return error ? 0 : count || 0;
    },
    /** Nouveaux messages en direct (réponses de Stell’ A-cademy). Renvoie une fonction pour arrêter. */
    async ecouterMessages(rappel) {
      const u = await this.utilisateur();
      if (!u) return () => {};
      const canal = sb.channel(`messages-${u.id}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `utilisateur=eq.${u.id}` }, (charge) => rappel(charge.new))
        .subscribe();
      return () => sb.removeChannel(canal);
    },
    async mesRetractations() {
      return verifier(await sb.from("retractations").select("*").order("recue_le", { ascending: false }));
    },
    /** « Renoncer au contrat ici » : enregistre la déclaration (et annule le contrat) côté base. */
    async renoncer(sorte, id, nom) {
      return verifier(await sb.rpc("renoncer_contrat", { sorte_contrat: sorte, contrat: id, nom_declare: nom }));
    },
    /** Demande l’envoi immédiat de l’accusé de réception par e-mail. */
    async envoyerAccuse(id) {
      const { data, error } = await sb.functions.invoke("accuse-retractation", { body: { id } });
      if (error || !data?.envoye_le) throw error || new Error("envoi_impossible");
      return data;
    },
    /** Paiement en ligne : demande une page de paiement Stripe (le montant est calculé côté serveur). */
    async payerEnLigne(objet, id, extra = {}) {
      const { data, error } = await sb.functions.invoke("creer-paiement", { body: { objet, id, ...extra } });
      if (error) {
        // Lit le code renvoyé par la fonction (« stripe_refus », « connexion_requise »…), sinon le statut HTTP.
        let code = "";
        try { code = (await error.context.clone().json())?.erreur || ""; } catch { /* réponse sans JSON */ }
        if (!code && error.context?.status) code = `paiement_http_${error.context.status}`;
        throw new Error(code || "paiement_reseau");
      }
      if (!data?.url) throw new Error(data?.erreur || "paiement_impossible");
      return data.url;
    },
    /** L’accès payant à ce simulateur est-il ouvert (achat de l’outil ou pass en cours) ? */
    async accesOutil(slug) {
      try { return Boolean(verifier(await sb.rpc("a_acces_outil", { outil_id: slug }))); } catch { return false; }
    },
    // « Mes tickets et factures »
    async monSuivi() {
      try { return verifier(await sb.from("suivis").select("debut, fin").maybeSingle()); } catch { return null; }
    },
    async mesPieces() {
      try { return verifier(await sb.from("pieces").select("*").order("jour", { ascending: false }).limit(3000)); } catch { return []; }
    },
    /** Range une pièce : le fichier dans l’espace privé, puis sa fiche (le fichier est retiré si la fiche est refusée). */
    async ajouterPiece(fichier, infos, nomFichier = "", miniature = null) {
      const u = await this.utilisateur();
      const id = crypto.randomUUID();
      const type = fichier.type || "image/jpeg";
      const chemin = cheminPiece(u.id, id, type, infos.jour);
      verifier(await sb.storage.from("pieces").upload(chemin, fichier, { contentType: type, upsert: false }));
      const ligne = { id, chemin, nom_fichier: String(nomFichier).slice(0, 200) || null, type_fichier: type, taille: fichier.size, ...infos };
      try {
        try {
          return verifier(await sb.from("pieces").insert({ ...ligne, ...(miniature ? { miniature } : {}) }).select().single());
        } catch (e) {
          // Base pas encore mise à jour (colonne « miniature » absente) : on range la pièce sans miniature.
          if (miniature && /miniature/i.test(String(e?.message))) return verifier(await sb.from("pieces").insert(ligne).select().single());
          throw e;
        }
      } catch (e) {
        await sb.storage.from("pieces").remove([chemin]);
        throw e;
      }
    },
    async modifierPiece(id, infos) { return verifier(await sb.from("pieces").update(infos).eq("id", id).select().single()); },
    async supprimerPiece(piece) {
      verifier(await sb.storage.from("pieces").remove([piece.chemin]));
      verifier(await sb.from("pieces").delete().eq("id", piece.id));
    },
    /** Le fichier d’une pièce (Blob). */
    async fichierPiece(piece) { return verifier(await sb.storage.from("pieces").download(piece.chemin)); },
    async nbDemandesNouvelles() {
      const { count, error } = await sb.from("demandes").select("id", { count: "exact", head: true }).eq("statut", "nouvelle");
      return error ? 0 : count || 0;
    },
  };
}

/** Mode démonstration : mêmes écrans, données gardées seulement dans cet onglet. */
export function serviceDemo(sessionsPage = [], { racine = "../" } = {}) {
  const CLE = "stell-academy-demo-espace";
  const lire = () => {
    try { return JSON.parse(sessionStorage.getItem(CLE)) || {}; } catch { return etatMemoire; }
  };
  let etatMemoire = {};
  const ecrire = (etat) => {
    etatMemoire = etat;
    try { sessionStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* onglet sans stockage */ }
  };
  const etat = () => ({ utilisateur: null, profil: null, inscriptions: [], adhesion: null, ...lire() });
  const maj = (f) => { const e = etat(); f(e); ecrire(e); };
  const pause = () => new Promise((r) => setTimeout(r, 250));
  const erreur = (code) => Object.assign(new Error(code), { message: code });
  const rappels = [];
  const ecouteurs = [];
  const fichiersDemo = new Map();
  const occupees = { "2027-02-06-p6-premiers-pas": 9, "2027-02-07-p2-brunch": 18, "2027-02-06-p1-etudes": 7 };

  return {
    demo: true,
    async utilisateur() { return etat().utilisateur; },
    surChangement(rappel) { rappels.push(rappel); },
    async envoyerLien(email) {
      await pause();
      maj((e) => { e.utilisateur = { id: "demo", email: email.trim() }; });
    },
    async deconnexion() { maj((e) => { e.utilisateur = null; }); },
    async connexionMotDePasse(email, mdp) {
      await pause();
      const e = etat();
      if (!e.compte || e.compte.email !== email.trim() || e.compte.mdp !== mdp) throw erreur("Invalid login credentials");
      maj((x) => { x.utilisateur = { id: "demo", email: email.trim() }; });
    },
    async creerCompte(email, mdp) {
      await pause();
      if (etat().compte?.email === email.trim()) throw erreur("User already registered");
      maj((x) => { x.compte = { email: email.trim(), mdp }; x.utilisateur = { id: "demo", email: email.trim() }; });
      return false;
    },
    async motDePasseOublie() { await pause(); },
    async changerMotDePasse(mdp) {
      await pause();
      maj((x) => { x.compte = { email: x.utilisateur?.email, mdp }; });
    },
    async profil() { return etat().profil; },
    async enregistrerProfil(donnees) { await pause(); maj((e) => { e.profil = { ...e.profil, ...donnees }; }); },
    async sessions() { return sessionsPage; },
    async placesRestantes() {
      const e = etat();
      return Object.fromEntries(sessionsPage.map((s) => {
        const miennes = e.inscriptions.filter((i) => i.session_id === s.id && i.statut === "inscrite").length;
        return [s.id, Math.max(s.places - (occupees[s.id] || 0) - miennes, 0)];
      }));
    },
    async mesInscriptions() { return etat().inscriptions; },
    async sInscrire(sessionId) {
      await pause();
      const e = etat();
      if (!e.profil) throw erreur("profil_incomplet");
      const s = sessionsPage.find((x) => x.id === sessionId);
      if (!s) throw erreur("session_inconnue");
      const restantes = (await this.placesRestantes())[s.id];
      const deja = e.inscriptions.find((i) => i.session_id === s.id);
      if (deja && deja.statut === "inscrite") return deja;
      if (restantes <= 0) throw erreur("complet");
      const membre = e.adhesion?.statut === "active";
      const montant = prixPour(s, { profil: e.profil.profil, membre });
      const ligne = {
        id: deja?.id || `demo-${Date.now()}`, session_id: s.id, statut: "inscrite",
        paiement: montant === 0 ? "offert" : "a_payer", montant, cree_le: new Date().toISOString(),
      };
      maj((x) => { x.inscriptions = [ligne, ...x.inscriptions.filter((i) => i.session_id !== s.id)]; });
      return ligne;
    },
    async annuler(inscriptionId) {
      await pause();
      maj((e) => { e.inscriptions = e.inscriptions.map((i) => (i.id === inscriptionId ? { ...i, statut: "annulee" } : i)); });
    },
    async monAdhesion() { return etat().adhesion; },
    async demanderAdhesion(formule, rythme) {
      await pause();
      if (etat().adhesion && ["demandee", "active"].includes(etat().adhesion.statut)) throw erreur("adhesion_existante");
      const ligne = { id: `demo-adh-${Date.now()}`, formule, rythme, statut: "demandee", paiement: "a_payer", cree_le: new Date().toISOString() };
      maj((e) => { e.adhesion = ligne; });
      return ligne;
    },
    async mesSimulations() {
      return (etat().simulations || []).map(({ donnees, ...reste }) => reste);
    },
    async simulation(id) { return (etat().simulations || []).find((x) => x.id === id) || null; },
    async enregistrerSimulation(ligne) {
      await pause();
      if ((etat().simulations || []).length >= 50) throw erreur("limite_simulations");
      const nouvelle = { id: `demo-sim-${Date.now()}`, cree_le: new Date().toISOString(), ...ligne };
      maj((e) => { e.simulations = [nouvelle, ...(e.simulations || [])]; });
      return { id: nouvelle.id };
    },
    async supprimerSimulation(id) { maj((e) => { e.simulations = (e.simulations || []).filter((x) => x.id !== id); }); },
    async permis() { return etat().permis || null; },
    async enregistrerPermis(donnees) { maj((e) => { e.permis = { donnees, modifie_le: new Date().toISOString() }; }); },
    async ressources() {
      // Démonstration : une vraie page du site, ouverte à tous les comptes.
      return [{ id: "demo-res-1", titre: "Modèles prêts à remplir", description: "Budget, planning, check-lists : des modèles Word et Excel avec une notice.", lien: `${racine}outils/templates/`, pole: null, session_id: null }];
    },
    async monPoint() { return (etat().points || [])[0] || null; },
    async enregistrerPoint(reponse) {
      await pause();
      maj((e) => { e.points = [{ reponse, cree_le: new Date().toISOString() }, ...(e.points || [])]; });
    },
    async mesBatteries() { return (etat().batteries || []).slice(0, 30); },
    async enregistrerBatterie(niveau) {
      await pause();
      if (!etat().profil?.accord_batterie) throw erreur("accord_requis");
      maj((e) => { e.batteries = [{ niveau, cree_le: new Date().toISOString() }, ...(e.batteries || [])]; });
    },
    async effacerBatteries() { maj((e) => { e.batteries = []; }); },
    async majAccords(accords) { maj((e) => { e.profil = { ...e.profil, ...accords }; }); },
    async supprimerCompte() { await pause(); ecrire({}); },
    async estAdmin() { return false; },
    async nbDemandesNouvelles() { return 0; },
    async mesMessages() { return etat().messages || []; },
    async envoyerMessage({ texte, outil = null, simulation = null }) {
      await pause();
      const ligne = { id: `demo-msg-${Date.now()}`, cree_le: new Date().toISOString(), utilisateur: "demo", de_admin: false, texte, outil, simulation, lu: false };
      maj((e) => { e.messages = [...(e.messages || []), ligne]; });
      // Démonstration : réponse automatique de Stell’ A-cademy quelques secondes plus tard.
      setTimeout(() => {
        const reponse = { id: `demo-msg-${Date.now()}`, cree_le: new Date().toISOString(), utilisateur: "demo", de_admin: true, lu: false, outil: null, simulation: null,
          texte: "Bonjour ! (Réponse de démonstration.) Merci pour votre message : nous vous répondons ici, dans votre espace, et la réponse apparaît en direct." };
        maj((e) => { e.messages = [...(e.messages || []), reponse]; });
        ecouteurs.forEach((f) => f(reponse));
      }, 2500);
      return ligne;
    },
    async marquerMessagesLus() { maj((e) => { e.messages = (e.messages || []).map((m) => (m.de_admin ? { ...m, lu: true } : m)); }); },
    async nbMessagesNonLus() { return (etat().messages || []).filter((m) => m.de_admin && !m.lu).length; },
    async ecouterMessages(rappel) { ecouteurs.push(rappel); return () => {}; },
    async mesRetractations() { return etat().retractations || []; },
    async renoncer(sorte, id, nom) {
      await pause();
      const e = etat();
      const deja = (e.retractations || []).find((r) => r.sorte === sorte && r.cible === id);
      if (deja) return deja;
      const contrat = sorte === "inscription" ? e.inscriptions.find((i) => i.id === id && i.statut === "inscrite")
        : (e.adhesion?.id === id && ["demandee", "active"].includes(e.adhesion.statut) ? e.adhesion : null);
      if (!contrat) throw erreur("contrat_inconnu");
      const s = sorte === "inscription" ? sessionsPage.find((x) => x.id === contrat.session_id) : null;
      const libelle = sorte === "inscription"
        ? `Inscription : « ${s?.titre || "session"} » · ${s?.date ? s.date.split("-").reverse().join("/") : ""}`
        : `Adhésion ${contrat.formule} (${contrat.rythme})`;
      const ligne = {
        id: `demo-ret-${Date.now()}`, sorte, cible: id, libelle, nom: String(nom).trim(), email: e.utilisateur?.email || "",
        conclu_le: contrat.cree_le, recue_le: new Date().toISOString(), accuse_envoye_le: null, statut: "recue",
      };
      maj((x) => {
        x.retractations = [ligne, ...(x.retractations || [])];
        if (sorte === "inscription") x.inscriptions = x.inscriptions.map((i) => (i.id === id ? { ...i, statut: "annulee" } : i));
        else x.adhesion = { ...x.adhesion, statut: "annulee" };
      });
      return ligne;
    },
    // « Mes tickets et factures » (démonstration : les fichiers restent en mémoire, le temps de la visite)
    async monSuivi() {
      const e = etat();
      return e.profil?.profil === "independant" ? { debut: "2026-01-01", fin: null } : null;
    },
    async mesPieces() { return etat().pieces || []; },
    async ajouterPiece(fichier, infos, nomFichier = "", miniature = null) {
      await pause();
      const id = `demo-piece-${Date.now()}`;
      const type = fichier.type || "image/jpeg";
      fichiersDemo.set(id, fichier);
      const ligne = { id, chemin: cheminPiece("demo", id, type, infos.jour), nom_fichier: nomFichier, type_fichier: type, taille: fichier.size, ...infos, miniature, cree_le: new Date().toISOString(), envoye_le: null };
      maj((x) => { x.pieces = [ligne, ...(x.pieces || [])]; });
      return ligne;
    },
    async modifierPiece(id, infos) {
      await pause();
      maj((x) => { x.pieces = (x.pieces || []).map((p) => (p.id === id ? { ...p, ...infos } : p)); });
    },
    async supprimerPiece(piece) {
      await pause();
      fichiersDemo.delete(piece.id);
      maj((x) => { x.pieces = (x.pieces || []).filter((p) => p.id !== piece.id); });
    },
    async fichierPiece(piece) {
      const f = fichiersDemo.get(piece.id);
      if (f) return f;
      return new Blob([`Démonstration : le fichier « ${piece.nom_fichier || piece.id} » n’est plus en mémoire (page rechargée).`], { type: "text/plain" });
    },
    async payerEnLigne() {
      await pause();
      throw erreur("demo_paiement");
    },
    async accesOutil() { return false; },
    async envoyerAccuse(id) {
      await pause();
      const envoye_le = new Date().toISOString();
      maj((x) => { x.retractations = (x.retractations || []).map((r) => (r.id === id ? { ...r, accuse_envoye_le: envoye_le } : r)); });
      return { envoye_le };
    },
  };
}
