"""Choix de l'illustration d'un point de leçon (ordre : situation dessinée, panneau officiel, vitesse, sujet).
Les règles par mots-clés ne choisissent qu'une IMAGE ; le contenu vient toujours de la question publiée."""
import re

VITESSES = {20, 25, 30, 40, 45, 50, 60, 70, 75, 90, 100, 120}

# (expression, pictogramme, chapitres où la règle s'applique ou None = partout). Ordre = priorité.
REGLES = [
    (r"zig-?zag", "zigzag", None), (r"damier", "damier", None),
    (r"hachur|lignes parallèles obliques|lignes obliques|zones? d.évitement|îlots? directionnel", "hachures", None),
    (r"zone avancée|zone vélo|entre deux lignes d.arrêt|vélo dessiné", "sas-velo", None),
    (r"rabattement", "fleche-rabattement", None), (r"flèches? de sélection|direction indiquée sur (sa|ma) bande", "fleches-selection", None),
    (r"triangles blancs|triangles", "triangles-blancs", ["marquages"]), (r"ligne d.arrêt|ligne blanche continue tracée en travers", "ligne-arret", ["marquages"]),
    (r"jaune.{0,40}continue|continue.{0,20}jaune", "ligne-jaune-continue", None), (r"ligne jaune|jaune discontinu", "ligne-jaune", None),
    (r"clous (orange|jaune)|marques? (provisoires|temporaires)|lignes orange|marques? orange|chantier.{0,30}(jaune|orange)|(jaune|orange).{0,30}chantier", "marques-travaux", None),
    (r"juxtapos|côte à côte.{0,40}ligne|ligne.{0,40}côte à côte", "lignes-juxtaposees", None),
    (r"traits.{0,20}plus courts|traits qui se rapprochent|annoncent l.approche d.une ligne continue", "ligne-annonce", None),
    (r"bord fictif|large ligne", "bord-fictif", None), (r"marques en .?t|en coin|font partie de la chaussée", "places-t", ["marquages"]),
    (r"passages? pour cyclistes|carrés|parallélogrammes", "passage-cyclistes", ["marquages"]),
    (r"passages? pour piétons|rectangles blancs|bandes blanches", "passage-pietons", ["marquages"]),
    (r"piste cyclable|deux lignes blanches discontinues parallèles|deux lignes discontinues parallèles", "piste-cyclable-marquage", ["marquages"]),
    (r"bande bus", "bande-bus", None), (r"voie centrale|bandes? latérales?", "bord-fictif", ["marquages", "arret-stationnement"]),
    (r"réfléchissants? .{0,20}(rouge|orange|blanc)|dispositifs réfléchissants", "catadioptres", None),
    (r"ligne (blanche )?continue|franchir.{0,30}ligne", "ligne-continue", ["marquages", "croisements-depassements"]),
    (r"discontinue", "ligne-discontinue", ["marquages"]),
    (r"signaleur", "signaleur", None), (r"canne blanche|personne aveugle", "pieton", None),
    (r"dépanneuse|remorquage|remorquer|remorqué|remorquez|remorquant|attache", "remorquage", None), (r"remorques?\b", "remorque", None),
    (r"roue de secours", "pneu", None), (r"horodateur|parcomètre|payant", "horodateur", None),
    (r"passage à niveau|barrières|feu blanc lunaire|feux rouges clignot", "passage-niveau", None),
    (r"ambulance|véhicule prioritaire|véhicules prioritaires|feux bleus|sirène|avertisseur sonore spécial|couloir de secours.{0,30}prioritaire", "prioritaire", None),
    (r"bras levé|bras tendus|balance.{0,20}feu rouge|injonctions?|agent qualifié (vous|lève|tend|balance|demande|exige|ordonne)|un agent vous|l.agent l.emporte|obéir immédiatement", "agent", None),
    (r"arrêts? (d.autobus|de bus|d.autocar)", "bus", None),
    (r"veste|gilet", "gilet", None),
    (r"siège enfant|dispositif de retenue|135 cm|enfants? de moins de|airbag|dos à la route", "siege-enfant", None),
    (r"ceinture", "ceinture", None), (r"casque|gants|bottes|bottillons", "casque", None),
    (r"pneu|rainures|chaînes", "pneu", None), (r"extincteur|trousse|accessoires", "accessoires", None),
    (r"triangle de danger|le triangle", "triangle", None),
    (r"smartphone|téléphone|appareil électronique|écran", "telephone", None), (r"rétroviseur|vision indirecte", "retroviseur", None),
    (r"bus scolaire|transport scolaire", "bus-scolaire", ["transports-en-commun", "usagers-vulnerables", "feux"]),
    (r"détresse|tous (ses|les) (feux )?(clignotants|indicateurs)", "detresse", None),
    (r"brouillard", "brouillard", None), (r"feux? de route|appel de phares|ébloui", "phares-route", None),
    (r"feux? de croisement|feux? de position|feux? de stationnement|feux? rouges? arrière|éclairage|feu blanc|feux? avant|feux? (permanents?|allumés?)|moto.{0,40}feu", "phares", ["feux", "conditions-difficiles", "vehicule"]),
    (r"au-dessus d.une bande|au-dessus des bandes|croix rouge|flèche verte, pointe|flèche (orange|jaune-orange) oblique", "feux-bandes", None),
    (r"feux? pour piétons|feu piéton|silhouette|vert piéton|feu combiné", "feu-pieton", None),
    (r"flèche.{0,25}clignot|feu.{0,25}clignot|clignot.{0,10}(jaune|orange)", "feu-tricolore", None),
    (r"feux? (tricolores?|rouges?|verts?|oranges?|jaune-orange)|signaux lumineux|flèche (rouge|verte)|feu (vélo|pour vélos)|feux? clignotants?|feux? en panne", "feu-tricolore", None),
    (r"klaxon|avertisseur sonore|avertissements sonores", "klaxon", None), (r"portière", "portiere", None),
    (r"chargement", "chargement", None),
    (r"point mort|vrombi|accélérations répétées", "moteur", None),
    (r"camion\b|camions|plus de 3,5 t|plus de 7,5 t|3,5 tonnes|7,5 tonnes|marchandises|poids lourds?", "camion", None),
    (r"tram|véhicules? sur rails", "tram", None), (r"autobus|autocar|\bbus\b", "bus", None),
    (r"couloir de secours", "couloir", None), (r"bande d.arrêt d.urgence", "bau", None),
    (r"bretelle|accède à la voie principale|s.insérer|insertion", "insertion", None),
    (r"trottinette|engins? de déplacement", "trottinette", None),
    (r"\bmoto", "moto", None),
    (r"cavalier|cheval|chevaux|galop", "cheval", None), (r"animaux|bétail|bestiaux|troupeau|gibier", "animaux-route", None),
    (r"groupe.{0,40}(cycl|vélo)|(cycl|vélo).{0,40}groupe|à deux de front", "velos-groupe", None),
    (r"cycliste|vélo|bicyclette|piste cyclable", "velo", None),
    (r"zone de rencontre|zone résidentielle|rue réservée au jeu|zone piétonne|chemin réservé|rues? scolaires?", "zone-calme", None),
    (r"enfant|écol", "enfants", None),
    (r"piéton.{0,60}(chaussée|bord|à gauche|route sans trottoir)|(chaussée|bord).{0,40}piéton", "pieton-route", None),
    (r"piéton|passage pour piétons", "pieton", None),
    (r"autoroute|route pour automobiles|routes pour automobiles", "autoroute", None),
    (r"cyclomot", "moto", None),
    (r"tirette|rétrécissement|s.intercaler", "tirette", None),
    (r"voies? ferrées?", "voie-ferree", None),
    (r"rond-point|giratoire", "rond-point", None),
    (r"dépass", "depassement", None), (r"\bcrois(e|er|ement)", "croisement", None),
    (r"distance|intervalle", "distance", None),
    (r"disque", "disque", None),
    (r"handicap|carte spéciale", "handicap", None), (r"garage|accès carrossable", "garage", None),
    (r"(interdit|interdiction).{0,40}(stationn|arrêt)|(stationn|arrêt).{0,40}interdit|ne (pas )?stationner", "interdit-stationner", None),
    (r"stationn|garer|garé|ranger|rangé|carte communale|riverain", "stationnement", None),
    (r"clignotant|indicateurs? de direction", "clignotant", None),
    (r"tourn|changement de direction|change de direction|demi-tour|marche arrière|manœuvre", "tourner", None),
    (r"carrefour|priorité|céder le passage|céder la priorité|de droite", "carrefour", None),
    (r"accident|blessé|constat|police", "accident", None), (r"panne", "panne", None),
    (r"carte d.identité|identité", "identite", None), (r"jet(er|é)|objets|débris", "jeter", None),
    (r"\bâge\b|\bans\b", "age", None), (r"neige|verglas", "neige", None), (r"pluie|précipitations|averse", "pluie", None),
    (r"nuit|tombée du jour", "nuit", None), (r"dégâts|voirie", "voirie", None),
    (r"vitesse", "vitesse-generale", None), (r"prudence|danger|vulnérables", "prudence", None),
]
DEFAUT = {"bases": "regles", "signalisation": "prudence", "feux": "phares", "marquages": "ligne-discontinue", "priorites": "carrefour",
          "vitesse": "vitesse-generale", "position": "regles", "croisements-depassements": "depassement", "arret-stationnement": "stationnement",
          "manoeuvres": "tourner", "autoroutes": "autoroute", "usagers-vulnerables": "pieton", "transports-en-commun": "bus",
          "distances": "distance", "conditions-difficiles": "pluie", "comportement": "prudence", "vehicule": "vehicule",
          "documents": "identite", "accidents": "accident", "conduite-responsable": "prudence"}

# Corrections au cas par cas, après relecture (identifiant de question -> pictogramme).
CORRECTIONS = {
    "BEL-B-BASES-100001": "regles", "BEL-B-BASES-100006": "piste-cyclable-marquage", "BEL-B-BASES-996009": "regles",
    "BEL-B-COMPORT-600003": "vehicule", "BEL-B-STAT-996016": "stationnement", "BEL-B-STAT-996212": "stationnement",
    "BEL-B-STAT-600019": "carrefour", "BEL-B-STAT-600018": "passage-pietons", "BEL-B-AUTOR-800006": "autoroute",
    "BEL-B-POSIT-960006": "bau", "BEL-B-POSIT-950001": "regles", "BEL-B-FEUX-991011": "phares",
    "BEL-B-VULN-998002": "velos-groupe", "BEL-B-VULN-940001": "zone-calme", "BEL-B-VULN-940003": "zone-calme",
    "BEL-B-VULN-996023": "pieton-route", "BEL-B-VITESSE-993008": "vitesse-generale", "BEL-B-COND-900009": "phares-route",
}


def pictogramme_quiz(q):
    """Version pour les exercices et examens : l'image ne doit JAMAIS trahir la réponse.
    On ne regarde que l'énoncé (ni la bonne réponse, ni l'astuce, ni l'explication) ; pour la vitesse, toujours le compteur général."""
    if q["chapter"] == "vitesse":
        return "vitesse-pas" if re.search(r"allure du pas|au pas\b", q["question"].lower()) and "?" not in q["question"] else "vitesse-generale"
    texte = q["question"].lower()
    # Questions sur l'ASPECT (couleur, marquage, position d'un feu, feux à utiliser, accessoires) : une image du sujet montrerait la réponse.
    if re.search(r"où se trouve|comment (on )?(reconna|est marqu|se reconna)|que délimit|de quelle couleur|quel feu apparaît|lequel de ces accessoires|quels feux", texte):
        return "nuit" if "nuit" in texte else "regles"
    if q["id"] in CORRECTIONS:
        return CORRECTIONS[q["id"]]
    for motif, picto, chapitres in REGLES:
        if (chapitres is None or q["chapter"] in chapitres) and re.search(motif, texte):
            return picto
    return DEFAUT.get(q["chapter"], "regles")


def pictogramme(q):
    """Nom du pictogramme pour une question publiée (jamais vide).
    On cherche d'abord dans la question et l'astuce (le sujet), puis dans l'explication."""
    if q["id"] in CORRECTIONS:
        return CORRECTIONS[q["id"]]
    principal = " ".join([q.get("tip") or "", q["question"]]).lower()
    texte = principal + " " + q["explanation"].lower()
    if q["chapter"] == "vitesse":
        if re.search(r"allure du pas|vitesse du pas|au pas\b", texte):
            return "vitesse-pas"
        bonne = " ".join(o["text"] for o in q["options"] if o["isCorrect"]).lower() + " " + (q.get("tip") or "").lower()
        for source in (bonne, texte):
            for n in re.findall(r"(\d+)\s?km/h", source):
                if int(n) in VITESSES:
                    return f"vitesse-{n}"
    for source in (principal, texte):
        for motif, picto, chapitres in REGLES:
            if (chapitres is None or q["chapter"] in chapitres) and re.search(motif, source):
                return picto
    return DEFAUT.get(q["chapter"], "regles")
