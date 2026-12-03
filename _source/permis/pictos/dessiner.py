"""Pictogrammes pédagogiques de la rubrique Permis (illustrations, pas des panneaux officiels).
Chaque pictogramme représente le SUJET d'un point de leçon ; la règle elle-même vient toujours du texte officiel cité.
Lancer : python3 _source/permis/pictos/dessiner.py  ->  écrit assets/permis/pictos/*.svg"""
import pathlib

FOND, TRAIT, ORANGE, BLEU, ROUGE, VERT, JAUNE, GRIS, ROUTE, HERBE, BLANC = "#F4EFE8", "#2E211A", "#D9822B", "#1F5FA8", "#C0392B", "#2E8B57", "#F2C200", "#8A8F96", "#6E6A66", "#9DB58A", "#FFFFFF"

def cadre(contenu, fond=FOND):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect x="1" y="1" width="94" height="94" rx="14" fill="{fond}"/>{contenu}</svg>'

def voiture(x, y, c=BLEU, rot=0, s=1):
    return f'<g transform="translate({x} {y}) rotate({rot}) scale({s})"><rect x="-10" y="-17" width="20" height="34" rx="5" fill="{c}"/><rect x="-7" y="-11" width="14" height="7" rx="2" fill="#fff" opacity=".6"/></g>'

def voiture_profil(x, y, c=BLEU, s=1):
    return f'<g transform="translate({x} {y}) scale({s})"><path d="M-26 6v-9l7-2 8-10h20l9 10h7v11z" fill="{c}"/><circle cx="-14" cy="7" r="6" fill="{TRAIT}"/><circle cx="16" cy="7" r="6" fill="{TRAIT}"/><path d="M-9 -12h8v8h-14zM3 -12h6l6 8h-12z" fill="#fff" opacity=".7"/></g>'

def personne(x, y, c=TRAIT, s=1):
    return f'<g transform="translate({x} {y}) scale({s})" fill="{c}"><circle cx="0" cy="-16" r="5"/><path d="M-5 -9h10l2 14h-4l-1 14h-4l-1-14h-4z"/></g>'

def velo(x, y, c=TRAIT, s=1):
    return f'<g transform="translate({x} {y}) scale({s})" fill="none" stroke="{c}" stroke-width="3" stroke-linecap="round"><circle cx="-11" cy="6" r="8"/><circle cx="11" cy="6" r="8"/><path d="M-11 6l7-13h12M11 6l-4-13M-4 -7l6 13h-13"/><path d="M5 -10h6"/></g>'

def route_h(y=48, h=34):
    return f'<rect x="1" y="{y-h/2}" width="94" height="{h}" fill="{ROUTE}"/>'

P = {}
# ---------- Équipement et véhicule ----------
P["ceinture"] = cadre(f'<path d="M30 80V40q0-14 18-14t18 14v40z" fill="{GRIS}"/><circle cx="48" cy="20" r="9" fill="{TRAIT}"/><path d="M34 34l30 40" stroke="{ROUGE}" stroke-width="7" stroke-linecap="round"/><path d="M62 34L40 62" stroke="{ROUGE}" stroke-width="5" stroke-linecap="round" opacity=".55"/><rect x="58" y="70" width="12" height="7" rx="2" fill="{TRAIT}"/>')
P["siege-enfant"] = cadre(f'<path d="M26 78h44l-4-12H40V30q0-8-8-8h-2q-6 0-6 8z" fill="{BLEU}"/><circle cx="46" cy="34" r="8" fill="{ORANGE}"/><path d="M40 44h14l4 20H42z" fill="{ORANGE}"/><path d="M38 44l18 18" stroke="{TRAIT}" stroke-width="3"/>')
P["casque"] = cadre(f'<path d="M20 60q0-34 30-34 26 0 28 28H52v10H24q-4 0-4-4z" fill="{ROUGE}"/><path d="M52 44h24q2 0 2 3v7H52z" fill="{TRAIT}" opacity=".85"/><path d="M28 64h28" stroke="{TRAIT}" stroke-width="3"/>')
P["pneu"] = cadre(f'<circle cx="48" cy="48" r="32" fill="{TRAIT}"/><circle cx="48" cy="48" r="16" fill="{GRIS}"/><circle cx="48" cy="48" r="5" fill="{TRAIT}"/>' + "".join(f'<rect x="46" y="17" width="4" height="9" fill="{FOND}" transform="rotate({a} 48 48)"/>' for a in range(0, 360, 30)))
P["accessoires"] = cadre(f'<path d="M14 70l16-28 16 28z" fill="none" stroke="{ROUGE}" stroke-width="5" stroke-linejoin="round"/><rect x="52" y="34" width="12" height="38" rx="5" fill="{ROUGE}"/><rect x="55" y="28" width="6" height="7" fill="{TRAIT}"/><rect x="68" y="50" width="20" height="20" rx="3" fill="{VERT}"/><path d="M78 54v12M72 60h12" stroke="#fff" stroke-width="4"/>')
P["triangle"] = cadre(f'<path d="M48 16L82 76H14z" fill="#fff" stroke="{ROUGE}" stroke-width="7" stroke-linejoin="round"/><path d="M48 36L64 66H32z" fill="none" stroke="{ROUGE}" stroke-width="3" stroke-linejoin="round"/><path d="M22 84h52" stroke="{TRAIT}" stroke-width="3"/>')
P["gilet"] = cadre(f'<path d="M30 20h10l8 10 8-10h10l8 18-6 4v38H28V42l-6-4z" fill="{JAUNE}"/><path d="M28 50h40M28 62h40" stroke="#C9CDD2" stroke-width="5"/>')
P["telephone"] = cadre(f'<rect x="32" y="14" width="32" height="60" rx="6" fill="{TRAIT}"/><rect x="36" y="22" width="24" height="40" fill="#8EC5FF"/><circle cx="48" cy="68" r="3" fill="#fff"/><circle cx="48" cy="48" r="34" fill="none" stroke="{ROUGE}" stroke-width="6"/><path d="M24 24l48 48" stroke="{ROUGE}" stroke-width="6"/>')
P["retroviseur"] = cadre(f'<path d="M18 40q0-12 14-12h34q12 0 12 12v10q0 12-12 12H32q-14 0-14-12z" fill="{TRAIT}"/><path d="M24 42q0-8 10-8h30q8 0 8 8v6q0 8-8 8H34q-10 0-10-8z" fill="#BFE0FF"/>{voiture(56, 46, BLEU, 90, .5)}<path d="M46 62l-4 16h12l-4-16" fill="{TRAIT}"/>')
P["phares"] = cadre(route_h(60, 40) + voiture_profil(30, 62, BLEU, .9) + f'<path d="M56 56l34-12v28z" fill="{JAUNE}" opacity=".7"/>')
P["phares-route"] = cadre(route_h(60, 40) + voiture_profil(30, 62, BLEU, .9) + f'<path d="M56 56l34-22v36z" fill="{JAUNE}" opacity=".8"/><path d="M60 40h28M60 50h28" stroke="{JAUNE}" stroke-width="3"/>')
P["brouillard"] = cadre(route_h(62, 36) + voiture_profil(34, 64, BLEU, .85) + f'<path d="M58 60l30-8v18z" fill="{JAUNE}" opacity=".7"/>' + "".join(f'<path d="M{8+i*14} {22+(i%2)*8}h22" stroke="#B9B3AB" stroke-width="5" stroke-linecap="round"/>' for i in range(6)))
P["clignotant"] = cadre(voiture(48, 50, BLEU, 0, 1.4) + f'<circle cx="33" cy="27" r="6" fill="{ORANGE}"/><circle cx="33" cy="73" r="6" fill="{ORANGE}"/><path d="M18 20l-8-6M18 27h-10M18 34l-8 6" stroke="{ORANGE}" stroke-width="3" stroke-linecap="round"/>')
P["detresse"] = cadre(voiture(48, 50, BLEU, 0, 1.4) + "".join(f'<circle cx="{x}" cy="{y}" r="6" fill="{ORANGE}"/>' for x, y in ((33, 27), (63, 27), (33, 73), (63, 73))) + f'<path d="M48 8l10 17H38z" fill="none" stroke="{ROUGE}" stroke-width="3"/>')
P["klaxon"] = cadre(f'<path d="M20 40h12l22-14v44L32 56H20z" fill="{TRAIT}"/><path d="M62 36q8 12 0 24M70 28q14 20 0 40" fill="none" stroke="{ORANGE}" stroke-width="5" stroke-linecap="round"/>')
P["portiere"] = cadre(route_h(56, 44) + voiture_profil(36, 58, BLEU, .9) + f'<path d="M40 44l20-12v20z" fill="{BLEU}" stroke="#fff" stroke-width="2"/>' + velo(74, 66, TRAIT, .8))
P["remorque"] = cadre(route_h(60, 36) + voiture_profil(64, 62, BLEU, .75) + f'<rect x="10" y="48" width="30" height="16" rx="2" fill="{GRIS}"/><circle cx="25" cy="66" r="5" fill="{TRAIT}"/><path d="M40 58h4" stroke="{TRAIT}" stroke-width="3"/>')
P["remorquage"] = cadre(route_h(60, 36) + voiture_profil(70, 62, BLEU, .7) + voiture_profil(24, 62, GRIS, .7) + f'<path d="M42 60h10" stroke="{TRAIT}" stroke-width="2"/><rect x="44" y="55" width="6" height="5" fill="{ROUGE}"/>')
P["vehicule"] = cadre(route_h(64, 30) + voiture_profil(48, 60, BLEU, 1.2))
P["moteur"] = cadre(voiture_profil(48, 56, BLEU, 1.2) + f'<path d="M70 30q6-8 0-14M80 30q6-8 0-14" fill="none" stroke="{GRIS}" stroke-width="3" stroke-linecap="round"/>')
# ---------- Usagers ----------
P["pieton"] = cadre(route_h(62, 34) + "".join(f'<rect x="{18+i*12}" y="48" width="7" height="28" fill="#fff"/>' for i in range(6)) + personne(48, 40, TRAIT, 1.2))
P["pieton-route"] = cadre(route_h(56, 44) + personne(18, 50, TRAIT, .9) + f'<path d="M30 70h56" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/>' + voiture(66, 52, BLEU, 270, .8))
P["enfants"] = cadre(personne(36, 56, ORANGE, 1.1) + personne(60, 62, BLEU, .85) + f'<path d="M14 82h68" stroke="{TRAIT}" stroke-width="3"/>')
P["velo"] = cadre(velo(48, 52, TRAIT, 1.5))
P["velos-groupe"] = cadre(route_h(56, 44) + velo(30, 48, TRAIT, .8) + velo(54, 48, TRAIT, .8) + velo(30, 68, BLEU, .8) + velo(54, 68, BLEU, .8))
P["cheval"] = cadre(f'<path d="M24 70l4-24q2-10 14-10h20l8-10 6 2-2 10 6 6-4 4-6-2-4 6v18h-5V56H38l-4 14z" fill="{TRAIT}"/><circle cx="48" cy="24" r="6" fill="{ORANGE}"/><path d="M44 30l4 10" stroke="{ORANGE}" stroke-width="4"/>')
P["moto"] = cadre(f'<circle cx="26" cy="62" r="12" fill="none" stroke="{TRAIT}" stroke-width="5"/><circle cx="72" cy="62" r="12" fill="none" stroke="{TRAIT}" stroke-width="5"/><path d="M26 62l18-14h14l14 14M44 48l-4-10h10" stroke="{TRAIT}" stroke-width="5" fill="none" stroke-linejoin="round"/><circle cx="50" cy="26" r="7" fill="{ROUGE}"/>')
P["trottinette"] = cadre(f'<path d="M30 74h36M62 74L54 24h-8" stroke="{TRAIT}" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="30" cy="74" r="7" fill="{TRAIT}"/><circle cx="66" cy="74" r="7" fill="{TRAIT}"/>' + personne(46, 46, BLEU, .9))
P["bus"] = cadre(f'<rect x="12" y="28" width="72" height="38" rx="6" fill="{ORANGE}"/>' + "".join(f'<rect x="{18+i*16}" y="34" width="12" height="12" rx="2" fill="#fff" opacity=".8"/>' for i in range(4)) + f'<circle cx="28" cy="68" r="7" fill="{TRAIT}"/><circle cx="68" cy="68" r="7" fill="{TRAIT}"/><text x="48" y="61" text-anchor="middle" font-family="Arial" font-size="11" font-weight="700" fill="#fff">BUS</text>')
P["bus-scolaire"] = cadre(f'<rect x="12" y="28" width="72" height="38" rx="6" fill="{JAUNE}"/><rect x="34" y="34" width="28" height="24" rx="3" fill="#fff"/>' + personne(43, 54, TRAIT, .5) + personne(53, 55, TRAIT, .45) + f'<circle cx="28" cy="68" r="7" fill="{TRAIT}"/><circle cx="68" cy="68" r="7" fill="{TRAIT}"/>' + "".join(f'<circle cx="{x}" cy="{y}" r="4" fill="{ORANGE}"/>' for x, y in ((16, 32), (80, 32), (16, 62), (80, 62))))
P["tram"] = cadre(f'<rect x="10" y="26" width="76" height="40" rx="8" fill="{JAUNE}"/>' + "".join(f'<rect x="{16+i*18}" y="32" width="12" height="14" rx="2" fill="#fff" opacity=".8"/>' for i in range(4)) + f'<path d="M48 26V12M40 12h16" stroke="{TRAIT}" stroke-width="3"/><path d="M4 76h88M4 82h88" stroke="{TRAIT}" stroke-width="3"/>')
P["camion"] = cadre(route_h(66, 26) + f'<rect x="10" y="34" width="50" height="30" fill="{GRIS}"/><path d="M60 42h16l10 10v12H60z" fill="{BLEU}"/><circle cx="24" cy="66" r="6" fill="{TRAIT}"/><circle cx="74" cy="66" r="6" fill="{TRAIT}"/>')
P["prioritaire"] = cadre(f'<rect x="14" y="40" width="68" height="28" rx="5" fill="#fff" stroke="{ROUGE}" stroke-width="3"/><rect x="40" y="30" width="16" height="10" rx="3" fill="{BLEU}"/><path d="M48 46v16M40 54h16" stroke="{ROUGE}" stroke-width="5"/><circle cx="28" cy="70" r="6" fill="{TRAIT}"/><circle cx="68" cy="70" r="6" fill="{TRAIT}"/><path d="M34 26l-8-8M62 26l8-8M48 24V12" stroke="{BLEU}" stroke-width="3" stroke-linecap="round"/>')
P["agent"] = cadre(personne(48, 60, BLEU, 1.6) + f'<path d="M40 40V14" stroke="{BLEU}" stroke-width="7" stroke-linecap="round"/><rect x="40" y="18" width="16" height="6" fill="{TRAIT}"/>')
P["signaleur"] = cadre(personne(42, 62, TRAIT, 1.5) + f'<path d="M34 46h16v14H34z" fill="{JAUNE}"/><path d="M54 44l18-18" stroke="{TRAIT}" stroke-width="3"/><circle cx="74" cy="24" r="11" fill="#fff" stroke="{ROUGE}" stroke-width="4"/>')
P["animaux"] = cadre(f'<path d="M18 62q0-16 18-16h22q10 0 12-8l8-4 2 8-4 6v14q0 6-6 6h-2v10h-6V68H34v10h-6V66q-10 0-10-4z" fill="{TRAIT}"/>')
# ---------- Route, situations ----------
P["autoroute"] = cadre(f'<path d="M30 92L42 4h12l12 88z" fill="{ROUTE}"/><path d="M48 8v80" stroke="#fff" stroke-width="2" stroke-dasharray="8 6"/><path d="M14 92L34 4M82 92L62 4" stroke="{HERBE}" stroke-width="8"/><rect x="58" y="12" width="28" height="18" rx="3" fill="{VERT}"/><path d="M64 26l8-10 8 10" fill="none" stroke="#fff" stroke-width="3"/>')
P["bau"] = cadre(f'<rect x="1" y="20" width="94" height="56" fill="{ROUTE}"/><path d="M1 38h94" stroke="#fff" stroke-width="2" stroke-dasharray="8 6"/><path d="M1 58h94" stroke="#fff" stroke-width="3"/><rect x="1" y="59" width="94" height="17" fill="#77726C"/>' + voiture(30, 48, BLEU, 90, .7) + f'<path d="M58 68h30" stroke="{ROUGE}" stroke-width="4"/><path d="M60 62l26 12M60 74l26-12" stroke="{ROUGE}" stroke-width="3"/>')
P["couloir"] = cadre(f'<rect x="1" y="14" width="94" height="68" fill="{ROUTE}"/><path d="M1 48h94" stroke="#fff" stroke-width="2" stroke-dasharray="8 6"/>' + voiture(26, 26, BLEU, 90, .6) + voiture(66, 26, GRIS, 90, .6) + voiture(26, 70, ORANGE, 90, .6) + voiture(66, 70, GRIS, 90, .6) + f'<path d="M8 48h80" stroke="{BLEU}" stroke-width="5" stroke-dasharray="4 4"/><path d="M84 42l8 6-8 6" fill="{BLEU}"/>')
P["insertion"] = cadre(f'<rect x="1" y="16" width="94" height="44" fill="{ROUTE}"/><path d="M1 38h94" stroke="#fff" stroke-width="2" stroke-dasharray="8 6"/><path d="M1 60h50l30-0L51 80H1z" fill="{ROUTE}"/><path d="M1 60h56" stroke="#fff" stroke-width="2" stroke-dasharray="4 4"/>' + voiture(22, 70, BLEU, 90, .55) + voiture(62, 48, ORANGE, 90, .55) + f'<path d="M34 70q14 0 18-12" fill="none" stroke="{BLEU}" stroke-width="3" stroke-dasharray="4 3"/>')
P["distance"] = cadre(route_h(56, 36) + voiture(24, 56, BLEU, 90, .65) + voiture(74, 56, ORANGE, 90, .65) + f'<path d="M38 40h22" stroke="{TRAIT}" stroke-width="3"/><path d="M38 34v12M60 34v12" stroke="{TRAIT}" stroke-width="3"/><text x="49" y="30" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="{TRAIT}">?</text>')
P["depassement"] = cadre(f'<rect x="1" y="22" width="94" height="52" fill="{ROUTE}"/><path d="M1 48h94" stroke="#fff" stroke-width="2" stroke-dasharray="8 6"/>' + voiture(60, 62, GRIS, 90, .6) + voiture(30, 62, BLEU, 90, .6) + f'<path d="M42 58q10-22 34-22" fill="none" stroke="{BLEU}" stroke-width="3" stroke-dasharray="4 3"/><path d="M74 31l8 5-8 5" fill="{BLEU}"/>')
P["croisement"] = cadre(f'<rect x="1" y="22" width="94" height="52" fill="{ROUTE}"/><path d="M1 48h94" stroke="#fff" stroke-width="2" stroke-dasharray="8 6"/>' + voiture(30, 62, BLEU, 90, .6) + voiture(66, 34, ORANGE, 270, .6) + f'<path d="M44 62h20M52 34H32" stroke="{TRAIT}" stroke-width="2" stroke-dasharray="3 3"/>')
P["tourner"] = cadre(f'<rect x="34" y="1" width="28" height="94" fill="{ROUTE}"/><rect x="1" y="34" width="94" height="28" fill="{ROUTE}"/>' + voiture(55, 78, BLEU, 0, .55) + f'<path d="M55 64q0-14 16-14h14" fill="none" stroke="{BLEU}" stroke-width="3" stroke-dasharray="4 3"/><path d="M82 45l8 5-8 5" fill="{BLEU}"/>')
P["carrefour"] = cadre(f'<rect x="34" y="1" width="28" height="94" fill="{ROUTE}"/><rect x="1" y="34" width="94" height="28" fill="{ROUTE}"/>' + voiture(55, 78, BLEU, 0, .55) + voiture(80, 41, ORANGE, 270, .55) + f'<path d="M60 26a10 10 0 1 1 2 4" fill="none" stroke="{ROUGE}" stroke-width="0"/>')
P["rond-point"] = cadre(f'<rect x="38" y="1" width="20" height="94" fill="{ROUTE}"/><rect x="1" y="38" width="94" height="20" fill="{ROUTE}"/><circle cx="48" cy="48" r="28" fill="{ROUTE}"/><circle cx="48" cy="48" r="12" fill="{HERBE}" stroke="#fff" stroke-width="2"/><path d="M68 34a24 24 0 0 0-30-8" fill="none" stroke="#fff" stroke-width="3"/><path d="M36 22l2 6 6-3" fill="none" stroke="#fff" stroke-width="3"/>')
P["tirette"] = cadre(f'<rect x="1" y="24" width="94" height="48" fill="{ROUTE}"/><path d="M1 48h56" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/><path d="M58 72L84 48h12v24z" fill="{HERBE}"/>' + voiture(18, 36, GRIS, 90, .5) + voiture(46, 36, GRIS, 90, .5) + voiture(32, 60, BLEU, 90, .5) + f'<path d="M44 60q12 0 16-10" fill="none" stroke="{BLEU}" stroke-width="3" stroke-dasharray="4 3"/>')
P["passage-niveau"] = cadre(f'<rect x="1" y="44" width="94" height="36" fill="{ROUTE}"/><path d="M28 40v44M68 40v44" stroke="{TRAIT}" stroke-width="3"/><path d="M1 52h94M1 72h94" stroke="#555" stroke-width="2"/><rect x="10" y="20" width="40" height="7" fill="#fff" stroke="{ROUGE}" stroke-width="2" transform="rotate(-10 10 24)"/><circle cx="70" cy="18" r="6" fill="{ROUGE}"/><circle cx="84" cy="18" r="6" fill="{ROUGE}" opacity=".35"/>')
P["feu-tricolore"] = cadre(f'<rect x="34" y="8" width="28" height="70" rx="6" fill="{TRAIT}"/><circle cx="48" cy="22" r="8" fill="{ROUGE}"/><circle cx="48" cy="43" r="8" fill="{ORANGE}"/><circle cx="48" cy="64" r="8" fill="{VERT}"/><path d="M48 78v12" stroke="{TRAIT}" stroke-width="4"/>')
P["feu-pieton"] = cadre(f'<rect x="30" y="8" width="36" height="74" rx="6" fill="{TRAIT}"/>' + personne(48, 34, ROUGE, .9) + personne(48, 70, VERT, .9))
P["feux-bandes"] = cadre(f'<rect x="6" y="14" width="84" height="26" rx="3" fill="{TRAIT}"/><path d="M16 20l12 14M28 20L16 34" stroke="{ROUGE}" stroke-width="4"/><path d="M48 20v12M42 28l6 6 6-6" stroke="{VERT}" stroke-width="4" fill="none"/><path d="M68 20l12 12M74 32h6v-6" stroke="{ORANGE}" stroke-width="4" fill="none"/><rect x="6" y="50" width="84" height="40" fill="{ROUTE}"/><path d="M34 50v40M62 50v40" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/>')
P["stationnement"] = cadre(f'<rect x="22" y="12" width="52" height="52" rx="6" fill="{BLEU}"/><text x="48" y="54" text-anchor="middle" font-family="Arial" font-size="44" font-weight="700" fill="#fff">P</text><path d="M48 64v24" stroke="{GRIS}" stroke-width="5"/>')
P["interdit-stationner"] = cadre(route_h(62, 36) + voiture(48, 62, BLEU, 90, .7) + f'<circle cx="48" cy="26" r="17" fill="{BLEU}" stroke="{ROUGE}" stroke-width="5"/><path d="M36 14l24 24" stroke="{ROUGE}" stroke-width="5"/>')
P["disque"] = cadre(f'<rect x="18" y="14" width="60" height="68" rx="6" fill="{BLEU}"/><circle cx="48" cy="52" r="22" fill="#fff"/>' + "".join(f'<path d="M48 32v5" stroke="{TRAIT}" stroke-width="2" transform="rotate({a} 48 52)"/>' for a in range(0, 360, 30)) + f'<path d="M48 52l10-14" stroke="{ROUGE}" stroke-width="3"/><text x="48" y="26" text-anchor="middle" font-family="Arial" font-size="10" font-weight="700" fill="#fff">P</text>')
P["horodateur"] = cadre(f'<rect x="32" y="10" width="32" height="60" rx="5" fill="{GRIS}"/><rect x="37" y="16" width="22" height="14" fill="#BFE0FF"/><rect x="40" y="36" width="16" height="4" fill="{TRAIT}"/><circle cx="42" cy="50" r="3" fill="{TRAIT}"/><circle cx="54" cy="50" r="3" fill="{TRAIT}"/><path d="M48 70v16M38 86h20" stroke="{TRAIT}" stroke-width="4"/>')
P["handicap"] = cadre(f'<rect x="14" y="14" width="68" height="68" rx="8" fill="{BLEU}"/><circle cx="46" cy="28" r="6" fill="#fff"/><path d="M44 36v18h16l6 14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M38 44a14 14 0 1 0 20 22" fill="none" stroke="#fff" stroke-width="4"/>')
P["garage"] = cadre(f'<path d="M14 44L48 18l34 26v40H14z" fill="#C9B9A4"/><rect x="28" y="52" width="40" height="32" fill="{GRIS}"/><path d="M28 60h40M28 68h40M28 76h40" stroke="#fff" stroke-width="2"/>' + voiture(48, 92, BLEU, 90, .55))
P["accident"] = cadre(voiture(34, 54, BLEU, 60, .9) + voiture(62, 46, ORANGE, -40, .9) + f'<path d="M48 20l4 10 9-5-4 10 10 2-9 6" fill="none" stroke="{ROUGE}" stroke-width="3" stroke-linejoin="round"/>')
P["panne"] = cadre(route_h(60, 36) + voiture_profil(56, 60, BLEU, .8) + f'<path d="M20 52l10-17 10 17z" fill="#fff" stroke="{ROUGE}" stroke-width="3"/><path d="M60 30q-6-8 2-14" fill="none" stroke="{GRIS}" stroke-width="3"/>')
P["identite"] = cadre(f'<rect x="12" y="22" width="72" height="50" rx="6" fill="#fff" stroke="{TRAIT}" stroke-width="3"/><circle cx="32" cy="42" r="8" fill="{GRIS}"/><path d="M22 60q10-10 20 0" fill="{GRIS}"/><path d="M50 36h26M50 46h26M50 56h18" stroke="{TRAIT}" stroke-width="3"/>')
P["jeter"] = cadre(voiture_profil(40, 60, BLEU, .9) + f'<path d="M62 46l14 10" stroke="{TRAIT}" stroke-width="2" stroke-dasharray="3 3"/><rect x="74" y="56" width="8" height="8" fill="{ORANGE}" transform="rotate(20 78 60)"/><circle cx="72" cy="30" r="16" fill="none" stroke="{ROUGE}" stroke-width="4"/><path d="M61 19l22 22" stroke="{ROUGE}" stroke-width="4"/>')
P["age"] = cadre(personne(34, 64, BLEU, 1.3) + f'<rect x="52" y="22" width="32" height="26" rx="5" fill="{ORANGE}"/><text x="68" y="41" text-anchor="middle" font-family="Arial" font-size="15" font-weight="700" fill="#fff">âge</text>')
P["prudence"] = cadre(f'<path d="M48 12L86 80H10z" fill="{JAUNE}" stroke="{TRAIT}" stroke-width="4" stroke-linejoin="round"/><path d="M48 34v24" stroke="{TRAIT}" stroke-width="7" stroke-linecap="round"/><circle cx="48" cy="68" r="4" fill="{TRAIT}"/>')
P["regles"] = cadre(f'<rect x="22" y="12" width="52" height="72" rx="4" fill="#fff" stroke="{TRAIT}" stroke-width="3"/><path d="M30 26h36M30 36h36M30 46h36M30 56h24" stroke="{TRAIT}" stroke-width="3"/><path d="M52 66l8 8 14-16" fill="none" stroke="{VERT}" stroke-width="5"/>')
P["zone-calme"] = cadre(f'<path d="M14 50L34 32l20 18v32H14z" fill="#C9B9A4"/><rect x="26" y="62" width="12" height="20" fill="{GRIS}"/>' + personne(68, 66, ORANGE, 1) + f'<circle cx="80" cy="78" r="5" fill="{ROUGE}"/>')
P["voie-ferree"] = cadre(f'<path d="M30 4v88M66 4v88" stroke="{TRAIT}" stroke-width="4"/>' + "".join(f'<rect x="22" y="{8+i*14}" width="52" height="5" fill="#8B6B4A"/>' for i in range(6)) + f'<circle cx="48" cy="48" r="30" fill="none" stroke="{ROUGE}" stroke-width="5"/><path d="M27 27l42 42" stroke="{ROUGE}" stroke-width="5"/>')
P["bande-bus"] = cadre(f'<rect x="1" y="16" width="94" height="64" fill="{ROUTE}"/><path d="M1 52h94" stroke="#fff" stroke-width="5"/><text x="48" y="74" text-anchor="middle" font-family="Arial" font-size="16" font-weight="700" fill="#fff">BUS</text>' + voiture(30, 34, BLEU, 90, .55))
P["chargement"] = cadre(route_h(68, 26) + voiture_profil(48, 62, BLEU, .9) + f'<rect x="30" y="34" width="36" height="12" rx="2" fill="{ORANGE}"/><path d="M30 46l36-12" stroke="{TRAIT}" stroke-width="2"/>')
P["voirie"] = cadre(route_h(56, 44) + f'<path d="M20 50q8-6 16 0t16 0" fill="none" stroke="#4a4642" stroke-width="5"/><circle cx="66" cy="60" r="8" fill="#4a4642"/>' + "")

# ---------- Marquages (d'après la description des textes) ----------
def marquage(contenu, route=True):
    return cadre((f'<rect x="1" y="14" width="94" height="68" fill="{ROUTE}"/>' if route else "") + contenu)
P["ligne-continue"] = marquage(f'<path d="M1 48h94" stroke="#fff" stroke-width="4"/>' + voiture(26, 64, BLEU, 90, .55) + voiture(70, 32, ORANGE, 270, .55))
P["ligne-discontinue"] = marquage(f'<path d="M1 48h94" stroke="#fff" stroke-width="4" stroke-dasharray="12 9"/>' + voiture(26, 64, BLEU, 90, .55) + voiture(70, 32, ORANGE, 270, .55))
P["lignes-juxtaposees"] = marquage(f'<path d="M1 45h94" stroke="#fff" stroke-width="3"/><path d="M1 51h94" stroke="#fff" stroke-width="3" stroke-dasharray="12 9"/>' + voiture(26, 66, BLEU, 90, .55))
P["ligne-annonce"] = marquage(f'<path d="M1 48h40" stroke="#fff" stroke-width="4" stroke-dasharray="12 9"/><path d="M41 48h30" stroke="#fff" stroke-width="4" stroke-dasharray="6 4"/><path d="M71 48h24" stroke="#fff" stroke-width="4"/>')
P["ligne-jaune"] = marquage(f'<rect x="1" y="74" width="94" height="8" fill="#CFC6B8"/><path d="M1 72h94" stroke="{JAUNE}" stroke-width="4" stroke-dasharray="10 7"/><path d="M1 48h94" stroke="#fff" stroke-width="2" stroke-dasharray="12 9"/>')
P["ligne-jaune-continue"] = marquage(f'<rect x="1" y="74" width="94" height="8" fill="#CFC6B8"/><path d="M1 72h94" stroke="{JAUNE}" stroke-width="4"/><path d="M1 48h94" stroke="#fff" stroke-width="2" stroke-dasharray="12 9"/>')
P["bord-fictif"] = marquage(f'<path d="M1 64h94" stroke="#fff" stroke-width="6"/><path d="M1 34h94" stroke="#fff" stroke-width="2" stroke-dasharray="12 9"/>' + voiture(30, 74, GRIS, 90, .45) + voiture(64, 74, GRIS, 90, .45))
P["piste-cyclable-marquage"] = marquage(f'<path d="M1 60h94M1 76h94" stroke="#fff" stroke-width="3" stroke-dasharray="8 6"/>' + velo(48, 68, "#fff", .55) + f'<path d="M1 40h94" stroke="#fff" stroke-width="2" stroke-dasharray="12 9"/>')
P["ligne-arret"] = marquage(f'<path d="M52 14v68" stroke="#fff" stroke-width="6"/>' + voiture(30, 64, BLEU, 90, .55) + f'<path d="M1 48h50" stroke="#fff" stroke-width="2" stroke-dasharray="10 7"/>')
P["triangles-blancs"] = marquage("".join(f'<path d="M66 {18+i*12}l-10 5 10 5z" fill="#fff"/>' for i in range(6)) + voiture(30, 64, BLEU, 90, .55))
P["passage-pietons"] = marquage("".join(f'<rect x="38" y="{18+i*11}" width="22" height="6" fill="#fff"/>' for i in range(6)))
P["passage-cyclistes"] = marquage("".join(f'<rect x="{32 if j else 58}" y="{18+i*10}" width="6" height="6" fill="#fff"/>' for i in range(7) for j in range(2)))
P["hachures"] = marquage(f'<path d="M20 48L48 30h40v36H48z" fill="none" stroke="#fff" stroke-width="2"/>' + "".join(f'<path d="M{40+i*8} {62}l10-28" stroke="#fff" stroke-width="3"/>' for i in range(6)))
P["fleches-selection"] = marquage(f'<path d="M1 48h94" stroke="#fff" stroke-width="2" stroke-dasharray="12 9"/><path d="M20 30h36l-6-6M56 30l-6 6" fill="none" stroke="#fff" stroke-width="4"/><path d="M20 66h30q8 0 8 8v4M52 74l6 6 6-6" fill="none" stroke="#fff" stroke-width="4"/>')
P["fleche-rabattement"] = marquage(f'<path d="M1 48h94" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/><path d="M30 66l30-14M60 52h-10M60 52l-4 9" fill="none" stroke="#fff" stroke-width="4"/>')
P["zigzag"] = marquage(f'<path d="M10 74l8-8 8 8 8-8 8 8 8-8 8 8 8-8 8 8 8-8" fill="none" stroke="#fff" stroke-width="3"/><text x="48" y="58" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#fff">BUS</text>')
P["damier"] = marquage("".join(f'<rect x="{12+j*12}" y="{34+i*12}" width="12" height="12" fill="#fff"/>' for i in range(3) for j in range(6) if (i + j) % 2 == 0))
P["sas-velo"] = marquage(f'<path d="M30 14v68M62 14v68" stroke="#fff" stroke-width="5"/>' + velo(46, 48, "#fff", .7) + voiture(14, 64, BLEU, 90, .45))
P["marques-travaux"] = marquage(f'<path d="M1 48h94" stroke="#fff" stroke-width="3" opacity=".35"/><path d="M1 56q46 0 94-20" fill="none" stroke="{ORANGE}" stroke-width="5"/><path d="M1 58q46 0 94-20" fill="none" stroke="{JAUNE}" stroke-width="2" stroke-dasharray="4 4"/>' + f'<path d="M70 66l6-12 6 12z" fill="{ORANGE}"/>')
P["catadioptres"] = cadre(f'<rect x="20" y="1" width="56" height="94" fill="{ROUTE}"/>' + "".join(f'<rect x="10" y="{12+i*24}" width="6" height="10" fill="{ROUGE}"/><rect x="80" y="{12+i*24}" width="6" height="10" fill="#fff" stroke="{TRAIT}"/>' for i in range(4)))
P["places-t"] = marquage(f'<path d="M1 60h94" stroke="#fff" stroke-width="2"/>' + "".join(f'<path d="M{20+i*26} 60v14" stroke="#fff" stroke-width="3"/>' for i in range(3)) + voiture(33, 70, BLEU, 90, .4))

# ---------- Météo / visibilité / nuit ----------
P["nuit"] = cadre(f'<rect x="1" y="1" width="94" height="94" rx="14" fill="#1E2A44"/><circle cx="70" cy="24" r="10" fill="#F4EFE8"/><circle cx="66" cy="20" r="10" fill="#1E2A44"/>' + route_h(70, 26) + voiture_profil(30, 70, BLEU, .7) + f'<path d="M52 66l38-8v18z" fill="{JAUNE}" opacity=".7"/>', fond="#1E2A44")
P["pluie"] = cadre(f'<path d="M24 40q0-14 16-14 6-10 18-6 14 0 14 14 8 2 6 10H22q-4-2 2-4z" fill="{GRIS}"/>' + "".join(f'<path d="M{28+i*10} 54l-4 12" stroke="{BLEU}" stroke-width="3" stroke-linecap="round"/>' for i in range(5)) + route_h(82, 14))
P["neige"] = cadre("".join(f'<g transform="translate({x} {y})" stroke="{BLEU}" stroke-width="2.5"><path d="M0-8V8M-7-4l14 8M-7 4l14-8"/></g>' for x, y in ((28, 28), (60, 22), (44, 50), (72, 54), (24, 62))) + route_h(84, 12))
P["animaux-route"] = cadre(route_h(66, 30) + f'<path d="M30 62q0-10 12-10h14q6 0 8-5l5-2 1 5-2 4v8q0 4-4 4h-1v6h-4v-6H40v6h-4v-6q-6 0-6-3z" fill="{TRAIT}"/>' + voiture(80, 66, BLEU, 270, .5))
P["vitesse-generale"] = cadre(f'<path d="M14 66a34 34 0 0 1 68 0" fill="none" stroke="{TRAIT}" stroke-width="6"/><path d="M48 66l18-24" stroke="{ROUGE}" stroke-width="5" stroke-linecap="round"/><circle cx="48" cy="66" r="6" fill="{TRAIT}"/>' + "".join(f'<path d="M48 34v6" stroke="{TRAIT}" stroke-width="3" transform="rotate({a} 48 66)"/>' for a in range(-80, 81, 32)))

def vitesse(n):
    """Compteur + valeur : illustre une limite sans imiter un panneau officiel."""
    t = str(n)
    return cadre(f'<path d="M16 58a32 32 0 0 1 64 0" fill="none" stroke="{TRAIT}" stroke-width="5"/>' + "".join(f'<path d="M48 28v6" stroke="{TRAIT}" stroke-width="3" transform="rotate({a} 48 58)"/>' for a in range(-80, 81, 32)) +
                 f'<path d="M48 58l16-20" stroke="{ROUGE}" stroke-width="4" stroke-linecap="round"/><circle cx="48" cy="58" r="5" fill="{TRAIT}"/><rect x="20" y="66" width="56" height="22" rx="5" fill="{TRAIT}"/><text x="48" y="83" text-anchor="middle" font-family="Arial" font-size="15" font-weight="700" fill="#fff">{t} km/h</text>')
for n in (20, 25, 30, 40, 45, 50, 60, 70, 75, 90, 100, 120):
    P[f"vitesse-{n}"] = vitesse(n)
P["vitesse-pas"] = cadre(personne(48, 50, TRAIT, 1.4) + f'<rect x="16" y="66" width="64" height="22" rx="5" fill="{TRAIT}"/><text x="48" y="82" text-anchor="middle" font-family="Arial" font-size="13" font-weight="700" fill="#fff">au pas</text>')
P["interdit-stationner"] = cadre(route_h(62, 36) + voiture(48, 62, BLEU, 90, .7) + f'<path d="M30 14l36 36M66 14L30 50" stroke="{ROUGE}" stroke-width="7" stroke-linecap="round"/>')

if __name__ == "__main__":
    dest = pathlib.Path(__file__).resolve().parents[3] / "assets" / "permis" / "pictos"
    dest.mkdir(parents=True, exist_ok=True)
    for k, v in P.items():
        (dest / f"{k}.svg").write_text(v, encoding="utf-8")
    print(len(P), "pictogrammes")
