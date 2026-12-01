"""Pictogrammes au trait des simulateurs (SVG 48 × 48, sans remplissage).

Dessins simples réalisés pour le site : ils ne reproduisent aucun logo ni élément de marque.
Couleur et épaisseur du trait : CSS (.pictogramme), ce qui les rend compatibles avec le thème sombre.
"""

DOC = '<path d="M12 6 H30 L38 14 V42 H12 Z M30 6 V14 H38"/>'

PICTOGRAMMES = {
    "break-even": '<path d="M8 8 V40 H40"/><path d="M10 37 L40 12"/><path d="M10 27 L40 31"/><circle cx="25.6" cy="29.2" r="2.6"/>',
    "pricing": '<path d="M24 7 H38 a2 2 0 0 1 2 2 V23 L22 41 L7 26 Z"/><circle cx="32" cy="15" r="3"/>',
    "budget": '<circle cx="24" cy="24" r="16"/><path d="M24 8 V24 H40"/><path d="M24 24 L12.7 35.3"/>',
    "saving": '<ellipse cx="24" cy="13" rx="12" ry="4"/><path d="M12 13 V35 a12 4 0 0 0 24 0 V13"/><path d="M12 24 a12 4 0 0 0 24 0"/>',
    "freelance": '<rect x="10" y="11" width="28" height="19" rx="2"/><path d="M5 37 H43"/><path d="M10 30 L5 37 M38 30 L43 37"/>',
    "exam": '<rect x="12" y="6" width="24" height="36" rx="2"/><path d="M17 15 H31 M17 21 H31 M17 27 H25"/><path d="M25 34 l3 3 6-7"/>',
    "start": '<path d="M24 5 C32 11 33 23 28 32 H20 C15 23 16 11 24 5 Z"/><circle cx="24" cy="17" r="3"/><path d="M20 32 L15 40 M28 32 L33 40 M24 34 V43"/>',
    "decision": '<path d="M24 7 V40 M15 40 H33 M9 13 H39"/><path d="M9 13 L4 25 H14 Z M39 13 L34 25 H44 Z"/>',
    "formation": '<path d="M4 18 L24 9 L44 18 L24 27 Z"/><path d="M13 22 V31 C18 36 30 36 35 31 V22"/><path d="M44 18 V28"/>',
    "amortissement": '<path d="M7 40 H41"/><rect x="10" y="10" width="6" height="30"/><rect x="21" y="19" width="6" height="21"/><rect x="32" y="28" width="6" height="12"/>',
    "finance-lab": '<path d="M19 6 H29 M21 6 V18 L10 37 a3 3 0 0 0 3 5 H35 a3 3 0 0 0 3-5 L27 18 V6"/><path d="M15 30 H33"/>',
    "accounting-lab": '<path d="M6 10 H21 a3 3 0 0 1 3 3 V40 a3 3 0 0 0-3-3 H6 Z M42 10 H27 a3 3 0 0 0-3 3 V40 a3 3 0 0 1 3-3 H42 Z"/><path d="M10 18 H19 M10 24 H19 M29 18 H38 M29 24 H38"/>',
    "diagnostic": '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="10"/><circle cx="24" cy="24" r="2.5"/><path d="M24 4 V9 M24 39 V44 M4 24 H9 M39 24 H44"/>',
    "learning": '<path d="M24 14 C18 10 10 10 5 12 V38 C10 36 18 36 24 40 C30 36 38 36 43 38 V12 C38 10 30 10 24 14 Z M24 14 V40"/>',
    "cash-flow": '<path d="M6 17 H37 M31 11 L37 17 L31 23"/><path d="M42 31 H11 M17 25 L11 31 L17 37"/>',
    "credit": '<rect x="5" y="11" width="38" height="26" rx="3"/><path d="M5 19 H43"/><path d="M11 30 H21"/>',
    "invest": '<path d="M6 41 H42"/><path d="M8 34 L18 24 L26 30 L40 14"/><path d="M32 14 H40 V22"/>',
    "leasing": '<circle cx="16" cy="24" r="9"/><circle cx="16" cy="24" r="3"/><path d="M25 24 H43 M37 24 V31 M42 24 V30"/>',
    "business-plan": DOC + '<path d="M18 36 V30 M24 36 V23 M30 36 V27"/>',
    "business-check": '<rect x="10" y="10" width="28" height="32" rx="2"/><rect x="18" y="6" width="12" height="7" rx="1.5"/><path d="M17 27 l5 5 9-10"/>',
    "entrepreneur": '<path d="M4 41 L18 18 L26 30 L32 22 L44 41 Z"/><path d="M18 18 V5 L27 8.5 L18 12"/>',
    "swot": '<rect x="7" y="7" width="15" height="15" rx="1"/><rect x="26" y="7" width="15" height="15" rx="1"/><rect x="7" y="26" width="15" height="15" rx="1"/><rect x="26" y="26" width="15" height="15" rx="1"/>',
    "canvas": '<rect x="5" y="9" width="38" height="30" rx="1"/><path d="M5 29 H43 M14 9 V29 M24 9 V29 M34 9 V29 M24 29 V39"/>',
    "quote": DOC + '<path d="M30 24 a6 6 0 1 0 0 10 M18 27 H28 M18 31 H28"/>',
    "action": '<circle cx="22" cy="26" r="15"/><circle cx="22" cy="26" r="7"/><circle cx="22" cy="26" r="1.5"/><path d="M23 25 L40 8 M33 8 H40 V15"/>',
    "templates": '<rect x="14" y="5" width="25" height="31" rx="2"/><path d="M9 11 V42 H32"/><path d="M19 13 H34 M19 19 H34 M19 25 H29"/>',
    "project": '<rect x="5" y="8" width="38" height="32" rx="2"/><path d="M17.7 8 V40 M30.3 8 V40"/><rect x="8" y="13" width="7" height="5"/><rect x="20.5" y="13" width="7" height="5"/><rect x="20.5" y="21" width="7" height="5"/><rect x="33" y="13" width="7" height="5"/>',
    "market": '<circle cx="20" cy="20" r="12"/><path d="M29 29 L42 42"/><path d="M15 25 V21 M20 25 V15 M25 25 V18"/>',
    "methods": '<path d="M24 5 a12 12 0 0 1 7 21.8 V32 H17 V26.8 A12 12 0 0 1 24 5 Z"/><path d="M18 37 H30 M20 42 H28"/><path d="M24 32 V22 L20 18 M24 22 L28 18"/>',
    "launch": '<path d="M12 43 V5"/><path d="M12 7 H37 L32 14.5 L37 22 H12"/>',
    "calendar": '<rect x="6" y="10" width="36" height="31" rx="2"/><path d="M6 18 H42 M15 6 V13 M33 6 V13"/><path d="M13 25 H17 M22 25 H26 M31 25 H35 M13 32 H17 M22 32 H26"/>',
    "tva": '<path d="M11 5 H37 V43 L32.7 40 L28.3 43 L24 40 L19.7 43 L15.3 40 L11 43 Z"/><path d="M18 30 L30 15"/><circle cx="19" cy="16" r="2.2"/><circle cx="29" cy="29" r="2.2"/>',
    "expenses": '<path d="M7 14 H37 a2 2 0 0 1 2 2 V39 a2 2 0 0 1-2 2 H7 Z M7 14 L32 7 V14"/><path d="M30 23 H43 V32 H30 a4.5 4.5 0 0 1 0-9 Z"/>',
    "hiring": '<circle cx="19" cy="16" r="7.5"/><path d="M5 41 a14 14 0 0 1 28 0"/><path d="M38 15 V29 M31 22 H45"/>',
    "immo": '<path d="M5 22 L24 7 L43 22"/><path d="M10 18 V41 H38 V18"/><path d="M20 41 V29 H28 V41"/><path d="M33 12 V7 H37 V15"/>',
    "auto-finance": '<path d="M5 31 V24 L11 13 H37 L43 24 V31 a2 2 0 0 1-2 2 H39 M9 33 H7 a2 2 0 0 1-2-2 M19 33 H29 M5 24 H43"/><circle cx="14" cy="33" r="4.5"/><circle cx="34" cy="33" r="4.5"/>',
    "status": '<path d="M5 16 L24 6 L43 16 Z"/><path d="M10 20 V36 M18.7 20 V36 M29.3 20 V36 M38 20 V36 M5 41 H43"/>',
    "social": '<path d="M5 24 a19 19 0 0 1 38 0 Z"/><path d="M24 24 V37 a4 4 0 0 1-8 0"/><path d="M24 5 V7"/>',
    "salary": '<rect x="4" y="12" width="40" height="24" rx="2"/><circle cx="24" cy="24" r="5.5"/><path d="M10 18 V30 M38 18 V30"/>',
    "tax": '<path d="M5 41 H43"/><path d="M8 41 V33 H16 V25 H24 V17 H32 V9 H40 V41"/>',
    "dividend": '<circle cx="18" cy="27" r="12"/><path d="M18 15 V27 H30"/><path d="M33 5 a10 10 0 0 1 10 10 H33 Z"/>',
}


def pictogramme(slug):
    """SVG décoratif (masqué aux lecteurs d'écran) ; chaîne vide si l'outil n'a pas de pictogramme."""
    dessin = PICTOGRAMMES.get(slug)
    if not dessin:
        return ""
    return (f'<span class="pictogramme" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false">'
            f'{dessin}</svg></span>')
