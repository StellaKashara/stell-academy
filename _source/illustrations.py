"""Illustrations des simulateurs : petites scènes SVG (160 × 120) aux couleurs de la charte,
avec des accents doré, sauge, terracotta et bleu doux. Dessins originaux, sans logo ni marque.
Elles s'affichent dans l'en-tête sombre de chaque outil (décoratives, masquées aux lecteurs d'écran).
"""

# Charte
E, M, T, N, B, C = "#2E211A", "#6B4A36", "#A88B74", "#D9B9A0", "#E8DCCB", "#F6F0E6"
# Accents
OR, ORF, SAUGE, SAUGEF, TERRA, TERRAF, BLEU, BLEUF, PEAU = "#E3B455", "#C38F2C", "#A3BC97", "#6E8E66", "#D9825F", "#B0603F", "#94B8CC", "#5F8BA3", "#EDC9A8"
SW = 'stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"'


def fond(halo):
    return (f'<circle cx="80" cy="60" r="50" fill="{halo}" opacity=".30"/>'
            f'<circle cx="80" cy="60" r="38" fill="{halo}" opacity=".22"/>'
            '<ellipse cx="80" cy="105" rx="52" ry="5" fill="#000" opacity=".28"/>')


def etoile(x, y, s=1, c="#F2D9A6"):
    return f'<path transform="translate({x} {y}) scale({s})" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="{c}"/>'


def point(x, y, r=2, c="#F2D9A6"):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'


def piece(cx, cy, r=9, signe="€"):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{OR}" {SW}/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r * 0.68:.1f}" fill="none" stroke="{ORF}" stroke-width="1.3"/>'
            f'<text x="{cx}" y="{cy + r * 0.42:.1f}" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="{r * 1.1:.1f}" fill="{E}">{signe}</text>')


def pile(cx, base, n=3, r=10):
    s = ""
    for i in range(n):
        y = base - i * 5
        s += f'<ellipse cx="{cx}" cy="{y}" rx="{r}" ry="4" fill="{OR}" {SW}/><path d="M{cx - r} {y} v3 a{r} 4 0 0 0 {2 * r} 0 v-3" fill="{ORF}" {SW}/>'
    return s


def papier(x, y, w, h, coin=10):
    return f'<path d="M{x} {y} H{x + w - coin} L{x + w} {y + coin} V{y + h} H{x} Z" fill="{C}" {SW}/><path d="M{x + w - coin} {y} V{y + coin} H{x + w}" fill="{B}" {SW}/>'


def lignes(x, y, largeurs, pas=7, c=T):
    return "".join(f'<path d="M{x} {y + i * pas} h{l}" stroke="{c}" stroke-width="2.4" stroke-linecap="round"/>' for i, l in enumerate(largeurs))


def plante(x, y, s=1):
    return (f'<g transform="translate({x} {y}) scale({s})">'
            f'<path d="M-8 0 H8 L6 14 H-6 Z" fill="{TERRA}" {SW}/>'
            f'<path d="M0 0 C-2 -10 -10 -14 -14 -12 C-12 -6 -6 -2 0 0 Z" fill="{SAUGE}" {SW}/>'
            f'<path d="M0 0 C2 -12 10 -18 15 -15 C13 -8 6 -3 0 0 Z" fill="{SAUGEF}" {SW}/></g>')


def personne(cx, base, haut, tete=PEAU, cheveux=M):
    return (f'<path d="M{cx - 13} {base} V{base - 12} a13 13 0 0 1 26 0 V{base} Z" fill="{haut}" {SW}/>'
            f'<circle cx="{cx}" cy="{base - 31}" r="9" fill="{tete}" {SW}/>'
            f'<path d="M{cx - 9} {base - 32} a9 9 0 0 1 18 0 c-4 -3 -10 -4 -18 0 Z" fill="{cheveux}" {SW}/>')


def loupe(cx, cy, r=13):
    return (f'<path d="M{cx + r * 0.7:.1f} {cy + r * 0.7:.1f} l12 12" stroke="{E}" stroke-width="6" stroke-linecap="round"/>'
            f'<path d="M{cx + r * 0.7:.1f} {cy + r * 0.7:.1f} l12 12" stroke="{M}" stroke-width="3" stroke-linecap="round"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#D6E6EF" {SW}/>'
            f'<path d="M{cx - r * 0.5:.1f} {cy - r * 0.3:.1f} a{r * 0.6:.1f} {r * 0.6:.1f} 0 0 1 {r * 0.45:.1f} -{r * 0.35:.1f}" stroke="{C}" stroke-width="2" fill="none" stroke-linecap="round"/>')


def crayon(x, y, angle=-35, l=40):
    return (f'<g transform="translate({x} {y}) rotate({angle})"><rect x="0" y="-4" width="{l}" height="8" fill="{OR}" {SW}/>'
            f'<rect x="{l - 8}" y="-4" width="8" height="8" fill="{TERRA}" {SW}/><path d="M0 -4 L-9 0 L0 4 Z" fill="{PEAU}" {SW}/><path d="M-9 0 l3 -1.3 v2.6 Z" fill="{E}"/></g>')


def ampoule(cx, cy, r=14):
    return (f'<path d="M{cx - r * 0.45:.1f} {cy + r * 0.9:.1f} C{cx - r * 0.6:.1f} {cy + r * 0.4:.1f} {cx - r} {cy + r * 0.2:.1f} {cx - r} {cy - r * 0.2:.1f} a{r} {r} 0 0 1 {2 * r} 0 c0 {r * 0.4:.1f} -{r * 0.4:.1f} {r * 0.6:.1f} -{r * 0.55:.1f} {r * 1.1:.1f} Z" fill="{OR}" {SW}/>'
            f'<rect x="{cx - r * 0.45:.1f}" y="{cy + r * 0.9:.1f}" width="{r * 0.9:.1f}" height="{r * 0.55:.1f}" rx="2" fill="{T}" {SW}/>'
            f'<path d="M{cx - r * 0.25:.1f} {cy + r * 0.6:.1f} l{r * 0.25:.1f} -{r * 0.5:.1f} {r * 0.25:.1f} {r * 0.5:.1f}" stroke="{ORF}" stroke-width="1.6" fill="none"/>'
            + "".join(f'<path d="M{cx} {cy} m{dx} {dy} l{dx * 0.25:.1f} {dy * 0.25:.1f}" stroke="#F2D9A6" stroke-width="2.4" stroke-linecap="round"/>' for dx, dy in [(0, -r - 6), (r + 5, -r * 0.5), (-r - 5, -r * 0.5)]))


def horloge(cx, cy, r=14, c=N):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{c}" {SW}/><circle cx="{cx}" cy="{cy}" r="{r * 0.72:.1f}" fill="{C}"/>'
            f'<path d="M{cx} {cy - r * 0.45:.1f} V{cy} L{cx + r * 0.35:.1f} {cy + r * 0.22:.1f}" stroke="{E}" stroke-width="2" stroke-linecap="round" fill="none"/>')


def ecran(x, y, w, h, contenu=""):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="3" fill="{M}" {SW}/><rect x="{x + 4}" y="{y + 4}" width="{w - 8}" height="{h - 8}" rx="1.5" fill="{C}"/>{contenu}'
            f'<path d="M{x - 8} {y + h + 6} H{x + w + 8} L{x + w + 2} {y + h} H{x - 2} Z" fill="{T}" {SW}/>')


def tableau_blanc(x, y, w, h):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="3" fill="{C}" {SW}/><path d="M{x + w * 0.3:.1f} {y + h} l-6 14 M{x + w * 0.7:.1f} {y + h} l6 14" stroke="{M}" stroke-width="3" stroke-linecap="round"/>'


SCENES = {
    "break-even": (BLEU, tableau_blanc(30, 16, 84, 64)
        + f'<path d="M40 70 H106 M40 70 V24" stroke="{T}" stroke-width="1.6"/>'
        + f'<path d="M42 64 L104 30" stroke="{TERRA}" stroke-width="3.2" stroke-linecap="round"/>'
        + f'<path d="M42 46 L104 52" stroke="{BLEUF}" stroke-width="3.2" stroke-linecap="round"/>'
        + f'<circle cx="74.5" cy="49" r="5" fill="{OR}" {SW}/>' + pile(124, 98, 3) + etoile(132, 30) + point(22, 30)),
    "pricing": (TERRA, f'<path d="M58 22 H96 a5 5 0 0 1 5 5 V60 L64 97 L28 61 Z" fill="{OR}" {SW}/>'
        + f'<circle cx="88" cy="35" r="5" fill="{C}" {SW}/>'
        + f'<text x="64" y="72" text-anchor="middle" font-family="Georgia,serif" font-size="26" font-weight="bold" fill="{E}" transform="rotate(-45 64 64)">€</text>'
        + f'<path d="M104 70 H124 a3 3 0 0 1 3 3 V92 L114 100 L100 86 Z" fill="{SAUGE}" {SW}/><circle cx="120" cy="78" r="2.5" fill="{C}" {SW}/>'
        + etoile(126, 40) + point(30, 32)),
    "budget": (SAUGE, f'<circle cx="70" cy="58" r="32" fill="{C}" {SW}/>'
        + f'<path d="M70 58 V26 A32 32 0 0 1 101 66 Z" fill="{SAUGE}" {SW}/>'
        + f'<path d="M70 58 L101 66 A32 32 0 0 1 62 89 Z" fill="{OR}" {SW}/>'
        + f'<path d="M70 58 L62 89 A32 32 0 0 1 40 46 Z" fill="{TERRA}" {SW}/>'
        + f'<rect x="100" y="68" width="34" height="26" rx="4" fill="{M}" {SW}/><path d="M118 76 H134 V88 H118 a6 6 0 0 1 0-12 Z" fill="{N}" {SW}/><circle cx="121" cy="82" r="2" fill="{E}"/>'
        + etoile(124, 30) + point(32, 28)),
    "saving": (OR, f'<path d="M48 40 H100 V92 a6 6 0 0 1-6 6 H54 a6 6 0 0 1-6-6 Z" fill="{BLEU}" fill-opacity=".45" {SW}/>'
        + f'<rect x="44" y="30" width="60" height="10" rx="3" fill="{M}" {SW}/>'
        + pile(66, 92, 3, 10) + pile(84, 92, 2, 10) + piece(74, 66, 9)
        + plante(122, 86, 1.1) + etoile(30, 34) + point(120, 30)),
    "freelance": (BLEU, ecran(38, 30, 64, 44, f'<path d="M48 44 h26 M48 52 h40 M48 60 h18" stroke="{SAUGEF}" stroke-width="3" stroke-linecap="round"/><circle cx="84" cy="60" r="5" fill="{OR}"/>')
        + f'<path d="M110 74 h16 l-2 20 h-12 Z" fill="{TERRA}" {SW}/><path d="M126 78 a5 5 0 0 1 0 10" stroke="{E}" stroke-width="2" fill="none"/><path d="M114 68 c0-4 4-4 4-8 M120 68 c0-4 4-4 4-8" stroke="{C}" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
        + horloge(22, 50, 10, SAUGE) + etoile(128, 28)),
    "exam": (TERRA, papier(42, 16, 58, 80)
        + lignes(52, 36, [30, 36, 24, 34, 28], 8)
        + f'<circle cx="94" cy="78" r="16" fill="{TERRA}" {SW}/><text x="94" y="84" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="15" fill="{C}">A+</text>'
        + crayon(112, 50, -60, 40) + etoile(30, 30) + point(128, 98)),
    "start": (OR, f'<path d="M80 12 C96 26 98 52 90 76 H70 C62 52 64 26 80 12 Z" fill="{C}" {SW}/>'
        + f'<path d="M70 62 L56 80 L70 78 Z M90 62 L104 80 L90 78 Z" fill="{TERRA}" {SW}/>'
        + f'<circle cx="80" cy="44" r="8" fill="{BLEU}" {SW}/>'
        + f'<path d="M72 78 Q80 104 88 78 Z" fill="{OR}" {SW}/><path d="M76 78 Q80 92 84 78 Z" fill="{TERRA}"/>'
        + etoile(118, 30) + etoile(40, 50, 0.7) + point(122, 70) + point(34, 28)),
    "decision": (SAUGE, f'<path d="M80 22 V92" stroke="{E}" stroke-width="3"/><path d="M64 96 H96 L90 90 H70 Z" fill="{M}" {SW}/>'
        + f'<path d="M36 34 H124" stroke="{ORF}" stroke-width="4" stroke-linecap="round"/><circle cx="80" cy="24" r="5" fill="{OR}" {SW}/>'
        + f'<path d="M36 34 L24 62 M36 34 L48 62 M124 34 L112 58 M124 34 L136 58" stroke="{E}" stroke-width="1.4"/>'
        + f'<path d="M20 62 H52 a16 7 0 0 1-32 0 Z" fill="{OR}" {SW}/><path d="M108 58 H140 a16 7 0 0 1-32 0 Z" fill="{OR}" {SW}/>'
        + f'<rect x="28" y="48" width="14" height="14" rx="2" fill="{BLEU}" {SW}/><circle cx="124" cy="50" r="8" fill="{SAUGE}" {SW}/>'
        + etoile(132, 92, 0.8)),
    "formation": (BLEU, f'<rect x="44" y="76" width="72" height="11" rx="2" fill="{TERRA}" {SW}/><rect x="48" y="65" width="64" height="11" rx="2" fill="{BLEU}" {SW}/><rect x="42" y="87" width="76" height="11" rx="2" fill="{SAUGE}" {SW}/>'
        + f'<path d="M80 22 L122 38 L80 54 L38 38 Z" fill="{E}" stroke="{C}" stroke-width="1.6" stroke-linejoin="round"/>'
        + f'<path d="M58 46 V58 C66 64 94 64 102 58 V46 L80 54 Z" fill="{M}" stroke="{C}" stroke-width="1.6" stroke-linejoin="round"/>'
        + f'<path d="M122 38 V58" stroke="{OR}" stroke-width="2.4"/><circle cx="122" cy="61" r="4" fill="{OR}" {SW}/>'
        + etoile(32, 30) + point(132, 26)),
    "amortissement": (SAUGE, ecran(28, 34, 44, 32, f'<circle cx="50" cy="50" r="7" fill="{BLEU}"/>')
        + f'<path d="M84 96 H134" stroke="{E}" stroke-width="2"/>'
        + f'<rect x="86" y="44" width="12" height="52" fill="{SAUGEF}" {SW}/><rect x="102" y="60" width="12" height="36" fill="{SAUGE}" {SW}/><rect x="118" y="76" width="12" height="20" fill="{B}" {SW}/>'
        + f'<path d="M84 30 Q104 28 114 42" stroke="{TERRA}" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M108 43 L118 50 L119 39 Z" fill="{TERRA}" {SW}/>'
        + etoile(30, 26) + point(140, 30)),
    "finance-lab": (BLEU, f'<path d="M68 16 H92 M72 16 V44 L48 88 a6 6 0 0 0 5 9 H107 a6 6 0 0 0 5-9 L88 44 V16" fill="{C}" {SW}/>'
        + f'<path d="M58 70 H102 L111 88 a5 5 0 0 1-4 7 H53 a5 5 0 0 1-4-7 Z" fill="{SAUGE}" {SW}/>'
        + point(72, 80, 3, C) + point(86, 76, 2.2, C) + point(80, 86, 2.6, C)
        + piece(122, 44, 11, "%") + piece(34, 70, 8) + etoile(40, 30) + point(130, 90)),
    "accounting-lab": (TERRA, f'<path d="M80 30 C68 22 46 22 34 26 V92 C46 88 68 88 80 96 Z" fill="{C}" {SW}/><path d="M80 30 C92 22 114 22 126 26 V92 C114 88 92 88 80 96 Z" fill="{B}" {SW}/>'
        + lignes(42, 42, [28, 22, 30, 18], 9, T) + lignes(88, 42, [28, 24, 30, 20], 9, T)
        + f'<path d="M42 78 h10 M88 78 h10" stroke="{TERRA}" stroke-width="2.4"/>'
        + f'<rect x="112" y="60" width="26" height="36" rx="3" fill="{M}" {SW}/><rect x="116" y="64" width="18" height="8" rx="1" fill="{SAUGE}"/>'
        + "".join(f'<rect x="{116 + (i % 3) * 6.5}" y="{76 + (i // 3) * 6}" width="4.5" height="4" rx="1" fill="{N}"/>' for i in range(9))
        + etoile(28, 30) + point(130, 28)),
    "diagnostic": (SAUGE, f'<rect x="34" y="18" width="70" height="80" rx="5" fill="{C}" {SW}/>'
        + f'<path d="M69 34 L91 50 L83 76 L55 76 L47 50 Z" fill="none" stroke="{T}" stroke-width="1.4"/><path d="M69 44 L82 52 L78 68 L60 70 L56 52 Z" fill="none" stroke="{T}" stroke-width="1"/>'
        + f'<path d="M69 38 L87 51 L77 72 L58 68 L54 52 Z" fill="{SAUGE}" fill-opacity=".75" {SW}/>'
        + loupe(112, 66, 13) + etoile(126, 30) + point(28, 34)),
    "learning": (OR, f'<path d="M80 52 C66 44 44 44 30 48 V96 C44 92 66 92 80 100 Z" fill="{C}" {SW}/><path d="M80 52 C94 44 116 44 130 48 V96 C116 92 94 92 80 100 Z" fill="{B}" {SW}/>'
        + lignes(40, 62, [28, 22, 30], 9, T) + lignes(92, 62, [28, 24, 18], 9, T)
        + ampoule(80, 24, 12) + etoile(130, 30) + point(32, 34)),
    "cash-flow": (BLEU, f'<path d="M44 46 A38 38 0 0 1 112 40" stroke="{SAUGEF}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M104 30 L114 42 L100 46 Z" fill="{SAUGEF}" {SW}/>'
        + f'<path d="M116 74 A38 38 0 0 1 48 80" stroke="{TERRA}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M56 90 L46 78 L60 74 Z" fill="{TERRA}" {SW}/>'
        + piece(80, 60, 17) + etoile(132, 96, 0.8) + point(28, 30)),
    "credit": (TERRA, f'<rect x="30" y="34" width="84" height="54" rx="6" fill="{BLEU}" {SW} transform="rotate(-8 72 61)"/>'
        + f'<g transform="rotate(-8 72 61)"><rect x="31.2" y="44" width="81.6" height="9" fill="{E}"/><rect x="40" y="60" width="15" height="11" rx="2" fill="{OR}" {SW}/><path d="M40 80 h34" stroke="{C}" stroke-width="3" stroke-linecap="round"/></g>'
        + pile(124, 98, 3, 11) + piece(126, 58, 9) + etoile(132, 28) + point(26, 30)),
    "invest": (SAUGE, f'<path d="M30 92 H130" stroke="{E}" stroke-width="2"/>'
        + f'<rect x="38" y="72" width="14" height="20" fill="{BLEU}" {SW}/><rect x="58" y="60" width="14" height="32" fill="{SAUGE}" {SW}/><rect x="78" y="48" width="14" height="44" fill="{OR}" {SW}/>'
        + f'<path d="M36 64 L58 48 L76 52 L112 22" stroke="{TERRA}" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M102 20 L114 20 L112 32" stroke="{TERRA}" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
        + plante(118, 78, 1.05) + etoile(34, 28) + point(136, 46)),
    "leasing": (OR, f'<rect x="30" y="44" width="56" height="40" rx="4" fill="{T}" {SW}/><rect x="38" y="32" width="40" height="14" fill="{C}" {SW}/><rect x="36" y="58" width="44" height="18" rx="2" fill="{C}" {SW}/><path d="M42 66 h30" stroke="{T}" stroke-width="2.4"/><circle cx="78" cy="52" r="2.5" fill="{SAUGE}"/>'
        + f'<circle cx="108" cy="50" r="15" fill="{OR}" {SW}/><circle cx="108" cy="50" r="6" fill="{M}" {SW}/><path d="M108 65 V98 M108 86 h8 M108 94 h6" stroke="{E}" stroke-width="5" stroke-linecap="round"/><path d="M108 65 V98 M108 86 h8 M108 94 h6" stroke="{ORF}" stroke-width="2.4" stroke-linecap="round"/>'
        + etoile(132, 30) + point(28, 30)),
    "business-plan": (BLEU, f'<rect x="38" y="20" width="62" height="80" rx="4" fill="{M}" {SW}/><rect x="44" y="26" width="50" height="70" rx="2" fill="{C}"/><rect x="58" y="14" width="22" height="12" rx="3" fill="{T}" {SW}/>'
        + f'<rect x="52" y="64" width="8" height="22" fill="{SAUGE}" {SW}/><rect x="64" y="54" width="8" height="32" fill="{OR}" {SW}/><rect x="76" y="44" width="8" height="42" fill="{TERRA}" {SW}/>'
        + lignes(52, 36, [30], 7, T) + crayon(112, 52, -70, 42) + etoile(30, 30) + point(130, 98)),
    "business-check": (SAUGE, f'<rect x="40" y="20" width="62" height="80" rx="4" fill="{M}" {SW}/><rect x="46" y="26" width="50" height="70" rx="2" fill="{C}"/><rect x="60" y="14" width="22" height="12" rx="3" fill="{T}" {SW}/>'
        + "".join(f'<rect x="52" y="{38 + i * 16}" width="9" height="9" rx="2" fill="{SAUGE if i < 2 else B}" {SW}/><path d="M66 {42.5 + i * 16} h22" stroke="{T}" stroke-width="2.4" stroke-linecap="round"/>' for i in range(4))
        + "".join(f'<path d="M54 {42 + i * 16} l2.5 2.5 4.5-5" stroke="{E}" stroke-width="1.8" fill="none" stroke-linecap="round"/>' for i in range(2))
        + f'<circle cx="112" cy="80" r="15" fill="{SAUGEF}" {SW}/><path d="M105 80 l5 5 9-10" stroke="{C}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
        + etoile(126, 30) + point(30, 30)),
    "entrepreneur": (TERRA, f'<circle cx="118" cy="32" r="10" fill="{OR}" {SW}/>'
        + f'<path d="M22 98 L62 40 L80 64 L94 48 L138 98 Z" fill="{SAUGE}" {SW}/><path d="M62 40 L70 52 L64 50 L58 56 L54 52 Z" fill="{C}" {SW}/>'
        + f'<path d="M62 40 V16" stroke="{E}" stroke-width="2.4"/><path d="M62 16 L80 22 L62 28 Z" fill="{TERRA}" {SW}/>'
        + f'<path d="M30 98 L50 70 L60 82 L74 98 Z" fill="{SAUGEF}" {SW}/>' + etoile(34, 30) + point(140, 60)),
    "swot": (OR, "".join(f'<rect x="{x}" y="{y}" width="34" height="34" rx="5" fill="{c}" {SW}/><text x="{x + 17}" y="{y + 24}" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="20" fill="{E}">{l}</text>'
        for x, y, c, l in [(44, 22, SAUGE, "S"), (82, 22, TERRA, "W"), (44, 60, BLEU, "O"), (82, 60, OR, "T")])
        + etoile(132, 30) + point(28, 32) + point(134, 92)),
    "canvas": (BLEU, tableau_blanc(24, 18, 112, 70)
        + "".join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="2" fill="{c}" {SW} transform="rotate({r} {x + w / 2} {y + h / 2})"/>'
        for x, y, w, h, c, r in [(32, 26, 20, 20, OR, -4), (56, 26, 22, 24, SAUGE, 3), (84, 28, 22, 20, TERRA, -2), (110, 26, 18, 22, BLEU, 4), (36, 54, 30, 24, N, 2), (74, 56, 28, 22, OR, -3), (108, 56, 20, 22, SAUGE, 2)])
        + etoile(140, 20, 0.8)),
    "quote": (OR, papier(40, 16, 62, 82) + lignes(50, 34, [30, 40, 22], 8)
        + f'<path d="M50 66 h40" stroke="{E}" stroke-width="1.4" stroke-dasharray="3 3"/><path d="M50 76 h18 M78 76 h12" stroke="{M}" stroke-width="3" stroke-linecap="round"/>'
        + piece(104, 82, 15) + crayon(118, 36, 120, 36) + etoile(30, 32) + point(132, 28)),
    "action": (TERRA, f'<circle cx="74" cy="62" r="34" fill="{C}" {SW}/><circle cx="74" cy="62" r="24" fill="{TERRA}" {SW}/><circle cx="74" cy="62" r="14" fill="{C}" {SW}/><circle cx="74" cy="62" r="6" fill="{TERRA}" {SW}/>'
        + f'<path d="M80 56 L120 20" stroke="{E}" stroke-width="3.4" stroke-linecap="round"/><path d="M74.5 61.5 L79 50 L86 57 Z" fill="{E}" {SW}/>'
        + f'<path d="M116 24 L118 12 L124 18 Z M116 24 L128 22 L122 16 Z" fill="{OR}" {SW}/>'
        + etoile(30, 30) + point(130, 92)),
    "templates": (SAUGE, f'<g transform="rotate(-12 60 60)">{papier(36, 22, 50, 66)}</g>'
        + f'<rect x="56" y="20" width="50" height="66" rx="2" fill="{BLEU}" {SW} transform="rotate(-2 80 54)"/>'
        + f'<g transform="rotate(9 100 60)"><rect x="74" y="24" width="50" height="66" rx="2" fill="{C}" {SW}/>{lignes(82, 40, [30, 34, 22, 30, 26], 8, TERRA)}</g>'
        + etoile(28, 30) + point(138, 98)),
    "project": (BLEU, f'<rect x="22" y="20" width="116" height="74" rx="4" fill="{C}" {SW}/><path d="M60.7 20 V94 M99.3 20 V94" stroke="{T}" stroke-width="1.6"/><path d="M22 32 H138" stroke="{T}" stroke-width="1.6"/>'
        + "".join(f'<rect x="{x}" y="{y}" width="28" height="14" rx="2" fill="{c}" {SW}/>' for x, y, c in [(27, 38, TERRA), (27, 58, OR), (66, 38, BLEU), (66, 58, OR), (105, 38, SAUGE), (105, 58, SAUGE), (105, 76, SAUGE)])
        + etoile(140, 16, 0.8) + point(20, 104)),
    "market": (TERRA, f'<path d="M30 94 H110" stroke="{E}" stroke-width="2"/><rect x="36" y="64" width="14" height="30" fill="{SAUGE}" {SW}/><rect x="56" y="48" width="14" height="46" fill="{OR}" {SW}/><rect x="76" y="56" width="14" height="38" fill="{TERRA}" {SW}/>'
        + loupe(106, 46, 18) + personne(130, 100, BLEU) + etoile(32, 30)),
    "methods": (OR, ampoule(72, 50, 22)
        + f'<g transform="translate(118 78)"><circle r="13" fill="{SAUGE}" {SW}/><circle r="5" fill="{C}" {SW}/>'
        + "".join(f'<rect x="-3" y="-18" width="6" height="7" rx="1" fill="{SAUGE}" {SW} transform="rotate({a})"/>' for a in range(0, 360, 60))
        + '</g>' + etoile(130, 30) + point(28, 92)),
    "launch": (SAUGE, f'<path d="M40 90 C52 82 50 70 66 67 M78 65 C100 60 110 52 112 40" stroke="{C}" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="0.1 9"/>'
        + f'<circle cx="34" cy="92" r="6" fill="{SAUGE}" {SW}/><circle cx="72" cy="66" r="6" fill="{OR}" {SW}/>'
        + f'<path d="M112 34 V8" stroke="{E}" stroke-width="2.6"/><path d="M112 8 L136 14 L128 20 L136 26 L112 26 Z" fill="{TERRA}" {SW}/><ellipse cx="112" cy="36" rx="9" ry="3" fill="{M}" {SW}/>'
        + etoile(30, 30) + point(140, 60)),
    "calendar": (BLEU, f'<rect x="34" y="24" width="82" height="76" rx="5" fill="{C}" {SW}/><path d="M34 29 a5 5 0 0 1 5-5 H111 a5 5 0 0 1 5 5 V42 H34 Z" fill="{TERRA}" {SW}/>'
        + f'<rect x="50" y="16" width="6" height="16" rx="3" fill="{N}" {SW}/><rect x="94" y="16" width="6" height="16" rx="3" fill="{N}" {SW}/>'
        + "".join(f'<rect x="{42 + c * 16}" y="{49 + r * 15}" width="12" height="10" rx="1.5" fill="{B}"/>' for r in range(3) for c in range(4) if (r, c) not in [(1, 1), (2, 2)])
        + f'<rect x="58" y="64" width="12" height="10" rx="1.5" fill="{SAUGE}" {SW}/><rect x="74" y="79" width="12" height="10" rx="1.5" fill="{OR}" {SW}/>'
        + horloge(120, 84, 16, BLEU) + etoile(26, 34) + point(136, 30)),
    "tva": (OR, f'<path d="M50 14 H102 V100 L95.5 95 L89 100 L82.5 95 L76 100 L69.5 95 L63 100 L56.5 95 L50 100 Z" fill="{C}" {SW}/>'
        + f'<rect x="58" y="24" width="36" height="6" rx="2" fill="{TERRA}"/>' + lignes(58, 40, [28, 22, 30], 8)
        + f'<path d="M58 66 H94" stroke="{E}" stroke-width="1.4" stroke-dasharray="3 3"/><rect x="58" y="72" width="36" height="12" rx="2" fill="{B}"/><path d="M62 78 H76" stroke="{E}" stroke-width="2.4" stroke-linecap="round"/><path d="M82 78 H90" stroke="{SAUGEF}" stroke-width="2.4" stroke-linecap="round"/>'
        + f'<circle cx="112" cy="74" r="20" fill="{OR}" {SW}/><circle cx="112" cy="74" r="14.5" fill="none" stroke="{ORF}" stroke-width="1.4" stroke-dasharray="2 2.5"/><text x="112" y="81" text-anchor="middle" font-family="Georgia,serif" font-size="19" font-weight="bold" fill="{E}">%</text>'
        + f'<rect x="22" y="58" width="26" height="36" rx="3" fill="{BLEUF}" {SW}/><rect x="26" y="62" width="18" height="8" rx="1" fill="{C}"/>'
        + "".join(f'<rect x="{26 + (i % 3) * 6.5}" y="{74 + (i // 3) * 6}" width="4.5" height="4" rx="1" fill="{BLEU}"/>' for i in range(9))
        + etoile(128, 22) + point(34, 30)),
    "expenses": (TERRA, f'<path d="M56 14 H96 V82 L91 78 L86 82 L81 78 L76 82 L71 78 L66 82 L61 78 L56 82 Z" fill="{C}" {SW}/>' + lignes(63, 28, [24, 18, 26, 14], 9)
        + f'<rect x="34" y="56" width="64" height="42" rx="6" fill="{TERRA}" {SW}/><path d="M34 66 H98" stroke="{TERRAF}" stroke-width="2"/><path d="M80 72 H104 V90 H80 a9 9 0 0 1 0-18 Z" fill="{N}" {SW}/><circle cx="84" cy="81" r="3" fill="{OR}" {SW}/>'
        + piece(120, 86, 11) + etoile(124, 34) + point(28, 30)),
    "hiring": (SAUGE, personne(66, 98, BLEU) + personne(104, 98, TERRA, cheveux=E)
        + f'<circle cx="124" cy="36" r="13" fill="{SAUGEF}" {SW}/><path d="M124 29 V43 M117 36 H131" stroke="{C}" stroke-width="3" stroke-linecap="round"/>'
        + etoile(36, 34) + point(28, 70)),
    "immo": (SAUGE, f'<rect x="122" y="76" width="3" height="26" fill="{M}"/><circle cx="123.5" cy="68" r="13" fill="{SAUGE}" {SW}/><circle cx="116" cy="76" r="8" fill="{SAUGEF}" {SW}/>'
        + f'<rect x="46" y="54" width="62" height="48" fill="{C}" {SW}/><path d="M38 58 L77 26 L116 58 Z" fill="{TERRA}" {SW}/><rect x="96" y="30" width="8" height="16" fill="{T}" {SW}/>'
        + f'<rect x="70" y="74" width="16" height="28" rx="1.5" fill="{BLEUF}" {SW}/><circle cx="82" cy="89" r="1.4" fill="{OR}"/>'
        + "".join(f'<rect x="{x}" y="64" width="12" height="12" fill="{BLEU}" {SW}/><path d="M{x + 6} 64 V76 M{x} 70 H{x + 12}" stroke="{E}" stroke-width="1"/>' for x in (52, 92))
        + f'<rect x="17" y="66" width="2.6" height="36" fill="{M}"/><rect x="6" y="58" width="25" height="17" rx="2" fill="{OR}" {SW}/><text x="18.5" y="71" text-anchor="middle" font-family="Georgia,serif" font-size="12" font-weight="bold" fill="{E}">€</text>'
        + etoile(134, 24) + point(30, 28)),
    "auto-finance": (TERRA, f'<path d="M22 82 V70 L34 50 H96 L114 68 L132 72 a6 6 0 0 1 4 6 V82 Z" fill="{TERRA}" {SW}/>'
        + f'<path d="M40 54 H64 V68 H32 Z M70 54 H92 L104 68 H70 Z" fill="{BLEU}" {SW}/><path d="M128 74 h6" stroke="{OR}" stroke-width="3" stroke-linecap="round"/>'
        + f'<circle cx="48" cy="84" r="10" fill="{E}"/><circle cx="48" cy="84" r="4.5" fill="{B}"/><circle cx="112" cy="84" r="10" fill="{E}"/><circle cx="112" cy="84" r="4.5" fill="{B}"/>'
        + piece(118, 34, 12) + etoile(34, 30) + point(140, 50)),
    "status": (OR, f'<path d="M36 40 L80 16 L124 40 Z" fill="{OR}" {SW}/><rect x="40" y="40" width="80" height="8" fill="{C}" {SW}/>'
        + "".join(f'<rect x="{x}" y="50" width="9" height="36" fill="{C}" {SW}/>' for x in (46, 64, 87, 105))
        + f'<rect x="34" y="86" width="92" height="7" fill="{T}" {SW}/><rect x="28" y="93" width="104" height="7" fill="{M}" {SW}/><circle cx="80" cy="30" r="4" fill="{C}" {SW}/>'
        + etoile(134, 30) + point(24, 34)),
    "social": (BLEU, f'<path d="M30 52 a50 34 0 0 1 100 0 Q117 44 105 52 Q92 44 80 52 Q68 44 55 52 Q43 44 30 52 Z" fill="{TERRA}" {SW}/>'
        + f'<path d="M55 52 Q68 44 80 52 Q80 30 80 19 Q60 26 55 52 Z" fill="{OR}" stroke="{E}" stroke-width="1.6" stroke-linejoin="round"/><path d="M80 52 Q92 44 105 52 Q100 26 80 19 Z" fill="{BLEU}" stroke="{E}" stroke-width="1.6" stroke-linejoin="round"/>'
        + f'<path d="M80 18 V14" stroke="{E}" stroke-width="2.4"/><path d="M80 52 V86 a6 6 0 0 1-12 0" stroke="{E}" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
        + personne(108, 100, SAUGE) + pile(50, 98, 2, 10) + etoile(132, 24, 0.8) + point(24, 70)),
    "salary": (SAUGE, papier(34, 18, 52, 70) + lignes(42, 36, [28, 34, 20, 30], 9)
        + f'<rect x="62" y="56" width="70" height="40" rx="4" fill="{SAUGE}" {SW} transform="rotate(-6 97 76)"/>'
        + f'<g transform="rotate(-6 97 76)"><rect x="68" y="62" width="58" height="28" rx="2" fill="none" stroke="{SAUGEF}" stroke-width="1.6"/><circle cx="97" cy="76" r="9" fill="{C}" {SW}/><text x="97" y="80.5" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="11" fill="{E}">€</text></g>'
        + etoile(130, 30) + point(24, 30)),
    "tax": (TERRA, f'<path d="M24 98 H136" stroke="{E}" stroke-width="2"/>'
        + "".join(f'<rect x="{28 + i * 22}" y="{82 - i * 14}" width="20" height="{16 + i * 14}" fill="{c}" {SW}/>' for i, c in enumerate([B, SAUGE, BLEU, OR, TERRA]))
        + f'<circle cx="46" cy="40" r="15" fill="{OR}" {SW}/><text x="46" y="46" text-anchor="middle" font-family="Georgia,serif" font-size="16" font-weight="bold" fill="{E}">%</text>'
        + etoile(132, 20, 0.8) + point(26, 22)),
    "dividend": (OR, f'<circle cx="66" cy="62" r="30" fill="{C}" {SW}/><path d="M66 62 V32 A30 30 0 0 1 95 70 Z" fill="{BLEU}" {SW}/><path d="M66 62 L95 70 A30 30 0 0 1 48 86 Z" fill="{SAUGE}" {SW}/>'
        + f'<path d="M80 50 V20 A30 30 0 0 1 104 36 Z" fill="{OR}" {SW} transform="translate(14 -2)"/>'
        + pile(122, 98, 3, 11) + piece(126, 62, 9) + etoile(32, 30) + point(30, 96)),
}


def illustration(slug):
    """SVG décoratif de l'outil (masqué aux lecteurs d'écran) ; chaîne vide si absent."""
    scene = SCENES.get(slug)
    if not scene:
        return ""
    halo, dessin = scene
    return (f'<span class="illustration-outil" aria-hidden="true"><svg viewBox="0 0 160 120" focusable="false">'
            f'{fond(halo)}{dessin}</svg></span>')


# Outils des pôles 2, 4 et 6 (décembre 2026)
SCENES.update({
    "maturite-numerique": ("#94B8CC", '<rect x="34" y="26" width="92" height="58" rx="4" fill="#6B4A36" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="40" y="32" width="80" height="46" rx="2" fill="#F6F0E6"/><path d="M26 92 H134 L126 84 H34 Z" fill="#A88B74" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M56 68 A24 24 0 0 1 104 68" fill="none" stroke="#E8DCCB" stroke-width="7"/><path d="M56 68 A24 24 0 0 1 94 49" fill="none" stroke="#6E8E66" stroke-width="7"/><path d="M80 68 L94 52" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="80" cy="68" r="4" fill="#2E211A"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "niveau-ia": ("#D9B9A0", '<path d="M30 30 H104 a6 6 0 0 1 6 6 V70 a6 6 0 0 1 -6 6 H58 L44 88 V76 H36 a6 6 0 0 1 -6 -6 V36 a6 6 0 0 1 6 -6 Z" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="44" y="58" width="10" height="10" rx="1.5" fill="#E3B455" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="60" y="50" width="10" height="18" rx="1.5" fill="#E3B455" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="76" y="42" width="10" height="26" rx="1.5" fill="#E8DCCB" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="92" y="36" width="10" height="32" rx="1.5" fill="#E8DCCB" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path transform="translate(122 72) scale(1.6)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#6B4A36" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "temps-gagne": ("#A3BC97", '<circle cx="74" cy="60" r="34" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="74" cy="60" r="27" fill="none" stroke="#E8DCCB" stroke-width="2"/><path d="M74 38 V60 L90 70" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none"/><circle cx="74" cy="60" r="3.5" fill="#2E211A"/><rect x="66" y="18" width="16" height="8" rx="2" fill="#A88B74" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="118" cy="80" r="16" fill="#6E8E66" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M110 80 h14 M118 73 l7 7 -7 7" stroke="#F6F0E6" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "prompt": ("#E3B455", '<rect x="26" y="24" width="108" height="70" rx="5" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 36 H134" stroke="#A88B74" stroke-width="1.6"/><circle cx="34" cy="30" r="2" fill="#D9825F"/><circle cx="41" cy="30" r="2" fill="#E3B455"/><circle cx="48" cy="30" r="2" fill="#A3BC97"/><rect x="36" y="44" width="58" height="12" rx="6" fill="#E8DCCB" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="66" y="62" width="58" height="12" rx="6" fill="#6B4A36" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="36" y="80" width="80" height="8" rx="2" fill="#FFFFFF" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M42 84 h30" stroke="#A88B74" stroke-width="2" stroke-linecap="round"/><path d="M76 81 v6" stroke="#2E211A" stroke-width="2"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "panorama-ia": ("#C9AE97", '<rect x="30" y="24" width="30" height="30" rx="6" fill="#94B8CC" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="66" y="24" width="30" height="30" rx="6" fill="#E3B455" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="30" y="60" width="30" height="30" rx="6" fill="#A3BC97" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="66" y="60" width="30" height="30" rx="6" fill="#D9825F" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path transform="translate(45 39) scale(1)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F6F0E6"/><circle cx="118" cy="62" r="16" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M129 73 L140 84" stroke="#2E211A" stroke-width="5" stroke-linecap="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "pitch": ("#D9825F", '<rect x="54" y="20" width="22" height="40" rx="11" fill="#6B4A36" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M44 50 a21 21 0 0 0 42 0" fill="none" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M65 71 V86 M54 88 H76" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M96 34 q10 6 0 14 M104 28 q18 12 0 26" fill="none" stroke="#2E211A" stroke-width="2.4" stroke-linecap="round"/><rect x="26" y="66" width="22" height="14" rx="3" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M31 73 h12" stroke="#A88B74" stroke-width="2" stroke-linecap="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "mon-reseau": ("#A3BC97", '<path d="M80 60 L44 34 M80 60 L118 36 M80 60 L40 84 M80 60 L120 86 M80 60 L80 22" stroke="#A88B74" stroke-width="2.4"/><circle cx="80" cy="60" r="15" fill="#6B4A36" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="44" cy="34" r="10" fill="#E3B455" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="118" cy="36" r="10" fill="#94B8CC" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="40" cy="84" r="10" fill="#D9825F" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="120" cy="86" r="10" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="80" cy="22" r="8" fill="#A3BC97" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "contacts": ("#94B8CC", '<rect x="34" y="22" width="70" height="80" rx="5" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="28" y="30" width="10" height="6" rx="2" fill="#A88B74" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="28" y="56" width="10" height="6" rx="2" fill="#A88B74" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="28" y="82" width="10" height="6" rx="2" fill="#A88B74" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="58" cy="48" r="9" fill="#E8DCCB" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M44 74 c3 -12 25 -12 28 0" fill="#E8DCCB" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M78 44 h16 M78 54 h12" stroke="#A88B74" stroke-width="2.4" stroke-linecap="round"/><circle cx="114" cy="78" r="15" fill="#E3B455" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M114 70 V79 L120 83" fill="none" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "locaux": ("#C9AE97", '<path d="M30 54 L80 22 L130 54" fill="none" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="40" y="52" width="80" height="48" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="72" y="72" width="16" height="28" fill="#6B4A36" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="50" y="62" width="14" height="12" fill="#94B8CC" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="96" y="62" width="14" height="12" fill="#94B8CC" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="124" cy="84" r="14" fill="#6E8E66" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M117 84 l5 5 9 -10" stroke="#F6F0E6" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "maintenance": ("#E3B455", '<rect x="28" y="28" width="74" height="66" rx="4" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 42 H102" stroke="#2E211A" stroke-width="2"/><rect x="40" y="22" width="5" height="12" rx="2" fill="#2E211A"/><rect x="85" y="22" width="5" height="12" rx="2" fill="#2E211A"/><rect x="38" y="52" width="12" height="10" fill="#E8DCCB"/><rect x="58" y="52" width="12" height="10" fill="#D9825F"/><rect x="78" y="52" width="12" height="10" fill="#E8DCCB"/><rect x="38" y="70" width="12" height="10" fill="#E8DCCB"/><rect x="58" y="70" width="12" height="10" fill="#E8DCCB"/><rect x="78" y="70" width="12" height="10" fill="#A3BC97"/><path d="M112 58 l18 18 a6 6 0 0 1 -8 8 l-18 -18 a14 14 0 0 1 -12 -18 l8 8 6 -2 2 -6 -8 -8 a14 14 0 0 1 18 12 z" fill="#6B4A36" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "demenagement": ("#D9B9A0", '<rect x="24" y="48" width="44" height="40" fill="#C9A47A" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 60 H68 M46 48 V60" stroke="#2E211A" stroke-width="2"/><rect x="74" y="34" width="38" height="34" fill="#C9A47A" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M74 46 H112 M93 34 V46" stroke="#2E211A" stroke-width="2"/><rect x="72" y="72" width="44" height="18" fill="#C9A47A" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M118 52 h16 l-6 -6 M134 52 l-6 6" stroke="#2E211A" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
    "contrats": ("#A3BC97", '<rect x="26" y="24" width="48" height="66" rx="3" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="84" y="24" width="48" height="66" rx="3" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M34 38 h32 M34 48 h26 M34 58 h30 M92 38 h32 M92 48 h26 M92 58 h30" stroke="#A88B74" stroke-width="2.2" stroke-linecap="round"/><rect x="34" y="70" width="18" height="12" rx="2" fill="#E8DCCB" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><rect x="92" y="70" width="18" height="12" rx="2" fill="#6E8E66" stroke="#2E211A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M96 76 l4 4 6 -7" stroke="#F6F0E6" stroke-width="2.4" fill="none" stroke-linecap="round"/><path transform="translate(132 22) scale(0.9)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F2D9A6"/><circle cx="26" cy="28" r="2" fill="#F2D9A6"/>'),
})

SCENES.update({
    # Stell’ Dettes : une pile de factures qui diminue, et une flèche vers la sortie
    "dettes": ("#D9B9A0", '<rect x="30" y="70" width="56" height="14" rx="3" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><rect x="34" y="54" width="48" height="14" rx="3" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><rect x="38" y="38" width="40" height="14" rx="3" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><path d="M44 45 h20 M40 61 h28 M36 77 h36" stroke="#A88B74" stroke-width="2" stroke-linecap="round"/><path d="M98 42 q18 -4 28 12 q8 14 -2 28" fill="none" stroke="#2E211A" stroke-width="2.5" stroke-linecap="round"/><path d="M118 80 l6 4 l4 -7" fill="none" stroke="#2E211A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="128" cy="30" r="10" fill="#6E8E66" stroke="#2E211A" stroke-width="2"/><path d="M123 30 l4 4 l7 -8" fill="none" stroke="#F6F0E6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'),
    # Stell’ Partage : trois pièces partagées entre trois cercles
    "partage": ("#A3BC97", '<circle cx="80" cy="56" r="18" fill="#F2D9A6" stroke="#2E211A" stroke-width="2"/><text x="80" y="62" text-anchor="middle" font-size="16" font-weight="700" fill="#2E211A" font-family="sans-serif">€</text><circle cx="34" cy="30" r="11" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><circle cx="126" cy="30" r="11" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><circle cx="80" cy="100" r="11" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><path d="M64 46 L44 36 M96 46 L116 36 M80 74 L80 88" stroke="#2E211A" stroke-width="2" stroke-linecap="round" stroke-dasharray="3 4"/>'),
})

SCENES.update({
    "boussole": ("#A3BC97", '<circle cx="80" cy="60" r="36" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><circle cx="80" cy="60" r="28" fill="none" stroke="#E8DCCB" stroke-width="2"/><path d="M80 30 L88 60 L80 90 L72 60 Z" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round"/><path d="M80 30 L88 60 L72 60 Z" fill="#C8553D"/><circle cx="80" cy="60" r="3.5" fill="#2E211A"/><text x="80" y="22" text-anchor="middle" font-size="10" font-weight="700" fill="#2E211A" font-family="sans-serif">N</text>'),
    "meditation": ("#E8C9B1", '<circle cx="80" cy="34" r="12" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><path d="M80 46 v22" stroke="#2E211A" stroke-width="2" stroke-linecap="round"/><path d="M80 52 q-14 8 -22 18 M80 52 q14 8 22 18" fill="none" stroke="#2E211A" stroke-width="2" stroke-linecap="round"/><path d="M50 84 q30 -14 60 0 q-30 10 -60 0 z" fill="#A3BC97" stroke="#2E211A" stroke-width="2" stroke-linejoin="round"/><path d="M40 28 l3 -6 l3 6 l-3 6 z M118 40 l3 -6 l3 6 l-3 6 z" fill="#F6F0E6" stroke="#2E211A" stroke-width="1.5"/>'),
    "respiration": ("#D9B9A0", '<circle cx="80" cy="60" r="38" fill="none" stroke="#F6F0E6" stroke-width="2" stroke-dasharray="3 5"/><circle cx="80" cy="60" r="26" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><circle cx="80" cy="60" r="14" fill="#A3BC97" stroke="#2E211A" stroke-width="2"/><path d="M30 92 q12 -10 24 0 t24 0" fill="none" stroke="#2E211A" stroke-width="2" stroke-linecap="round"/><path d="M84 96 q12 -10 24 0 t24 0" fill="none" stroke="#2E211A" stroke-width="2" stroke-linecap="round"/>'),
    "vide-tete": ("#E8DCCB", '<path d="M52 82 c-14 0 -22 -12 -18 -24 c-6 -14 8 -28 22 -24 c6 -12 28 -12 34 0 c14 -4 26 10 20 24 c4 12 -4 24 -18 24 Z" fill="#F6F0E6" stroke="#2E211A" stroke-width="2" stroke-linejoin="round"/><rect x="46" y="90" width="20" height="16" rx="2" fill="#A3BC97" stroke="#2E211A" stroke-width="2"/><rect x="70" y="90" width="20" height="16" rx="2" fill="#D9B9A0" stroke="#2E211A" stroke-width="2"/><rect x="94" y="90" width="20" height="16" rx="2" fill="#F2D9A6" stroke="#2E211A" stroke-width="2"/><path d="M62 56 h36 M66 66 h28" stroke="#A88B74" stroke-width="2" stroke-linecap="round"/>'),
    "trousse": ("#F2D9A6", '<rect x="40" y="40" width="80" height="54" rx="10" fill="#F6F0E6" stroke="#2E211A" stroke-width="2"/><path d="M64 40 v-8 a6 6 0 0 1 6 -6 h20 a6 6 0 0 1 6 6 v8" fill="none" stroke="#2E211A" stroke-width="2"/><path d="M80 54 c-6 -8 -18 -2 -12 8 l12 12 l12 -12 c6 -10 -6 -16 -12 -8 Z" fill="#C8553D" stroke="#2E211A" stroke-width="2" stroke-linejoin="round"/><path transform="translate(130 30) scale(0.8)" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#F6F0E6"/>'),
})
