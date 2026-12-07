"""Génère les modèles d'e-mail de connexion Supabase (Authentication > Emails) aux couleurs de Stell' A-cademy.
Usage : python3 _source/supabase/courriels/generer.py   (écrit les fichiers .html à côté de ce script)
Chaque fichier est à coller tel quel dans le modèle correspondant (onglet « Source » / « Message body »)."""
from pathlib import Path

ICI = Path(__file__).parent
TITRE = "font-family:'Bodoni 72','Bodoni Moda',Didot,'Didot LT STD',Georgia,'Times New Roman',serif;"
TEXTE = "font-family:'Avenir Next',Manrope,'Helvetica Neue',Helvetica,Arial,sans-serif;"

def page(surtitre, titre, intro, bouton, apres, en_titre, en_texte, en_bouton, pied):
    p_apres = "".join(f'<div style="{TEXTE}font-size:14px;line-height:22px;color:#5E4636;padding-top:14px;">{t}</div>' for t in apres)
    return f"""<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>{surtitre}</title></head>
<body style="margin:0;padding:0;background:#F6F0E6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F0E6;">
    <tr><td align="center" style="padding:32px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td align="center" style="background:#2E211A;padding:34px 24px 28px;">
          <div style="{TITRE}font-size:30px;line-height:34px;color:#F6F0E6;">Stell&#8217;&nbsp;A-cademy</div>
          <div style="{TEXTE}font-size:10px;letter-spacing:4px;color:#D9B9A0;padding-top:10px;">EXCEPTION IS YOU</div>
        </td></tr>
        <tr><td style="background:#FFFDF9;padding:38px 34px 30px;border-left:1px solid #E2D6C4;border-right:1px solid #E2D6C4;">
          <div style="{TEXTE}font-size:11px;letter-spacing:2.4px;text-transform:uppercase;color:#6B4A36;">{surtitre}</div>
          <div style="{TITRE}font-size:28px;line-height:34px;color:#2E211A;padding:12px 0 18px;">{titre}</div>
          <div style="{TEXTE}font-size:15px;line-height:24px;color:#4A362A;">{intro}</div>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px;">
            <tr><td style="background:#2E211A;">
              <a href="{{{{ .ConfirmationURL }}}}" style="{TEXTE}display:inline-block;padding:15px 30px;font-size:14px;font-weight:700;letter-spacing:1px;color:#F6F0E6;text-decoration:none;">{bouton}</a>
            </td></tr>
          </table>
          {p_apres}
          <div style="{TITRE}font-size:18px;font-style:italic;color:#6B4A36;padding-top:28px;">Stell&#8217;&nbsp;A-cademy</div>
          <div style="border-top:1px solid #E2D6C4;margin-top:30px;padding-top:20px;">
            <div style="{TEXTE}font-size:11px;letter-spacing:2.4px;text-transform:uppercase;color:#6B4A36;">English</div>
            <div style="{TEXTE}font-size:14px;line-height:22px;color:#5E4636;padding-top:8px;"><b>{en_titre}</b> {en_texte} <a href="{{{{ .ConfirmationURL }}}}" style="color:#6B4A36;">{en_bouton}</a></div>
          </div>
        </td></tr>
        <tr><td align="center" style="background:#E8DCCB;padding:20px 24px;{TEXTE}font-size:12px;line-height:19px;color:#5E4636;">
          {pied}<br>
          <a href="mailto:contact@stellacademy.com" style="color:#6B4A36;">contact@stellacademy.com</a>
          &nbsp;·&nbsp; <a href="https://www.instagram.com/stell_a_cademy/" style="color:#6B4A36;">@stell_a_cademy</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>
"""

NB = "&nbsp;"
MARQUE = '<span style="white-space:nowrap;">Stell’&nbsp;A-cademy</span>'
MODELES = {
    "1-confirmer-inscription": dict(
        sujet="Bienvenue chez Stell’ A-cademy — confirmez votre adresse",
        surtitre="Création de votre compte", titre="Bienvenue <i>chez nous.</i>",
        intro=f"Merci d’avoir créé votre compte Stell’{NB}A-cademy. Il ne reste qu’une étape{NB}: confirmer votre adresse e-mail.",
        bouton="Confirmer mon adresse",
        apres=["Vous pourrez ensuite garder vos simulations, suivre votre progression au Permis, vous inscrire aux sessions et nous écrire depuis votre espace.",
               f"Vous n’avez pas créé de compte{NB}? Ignorez simplement cet e-mail."],
        en_titre="Welcome!", en_texte="Please confirm your e-mail address to activate your Stell’ A-cademy account:", en_bouton="Confirm my address",
        pied="Vous recevez cet e-mail parce qu’un compte a été créé avec cette adresse sur le site Stell’ A-cademy."),
    "2-lien-de-connexion": dict(
        sujet="Votre lien de connexion — Stell’ A-cademy",
        surtitre="Connexion", titre="Votre lien <i>de connexion.</i>",
        intro="Touchez le bouton ci-dessous pour vous connecter à votre espace, sans mot de passe.",
        bouton="Me connecter",
        apres=["Ce lien ne fonctionne qu’une fois et pendant un temps limité.",
               f"Vous n’avez rien demandé{NB}? Ignorez cet e-mail{NB}: personne ne peut se connecter sans ce lien."],
        en_titre="Your sign-in link.", en_texte="Tap the link to sign in to your Stell’ A-cademy space (single use, time-limited):", en_bouton="Sign in",
        pied="Vous recevez cet e-mail parce qu’une connexion a été demandée avec cette adresse."),
    "3-mot-de-passe-oublie": dict(
        sujet="Choisir un nouveau mot de passe — Stell’ A-cademy",
        surtitre="Mot de passe oublié", titre="Un nouveau <i>mot de passe.</i>",
        intro="Vous avez demandé à changer votre mot de passe. Touchez le bouton ci-dessous pour en choisir un nouveau (8 caractères au minimum).",
        bouton="Choisir un nouveau mot de passe",
        apres=["Ce lien ne fonctionne qu’une fois et pendant un temps limité.",
               f"Vous n’avez rien demandé{NB}? Ignorez cet e-mail{NB}: votre mot de passe actuel reste valable."],
        en_titre="Reset your password.", en_texte="Tap the link to choose a new password (at least 8 characters):", en_bouton="Choose a new password",
        pied="Vous recevez cet e-mail parce qu’un nouveau mot de passe a été demandé pour cette adresse."),
    "4-changement-adresse": dict(
        sujet="Confirmez votre nouvelle adresse — Stell’ A-cademy",
        surtitre="Changement d’adresse e-mail", titre="Votre nouvelle <i>adresse.</i>",
        intro="Vous avez demandé à remplacer {{ .Email }} par {{ .NewEmail }} pour votre compte Stell’&nbsp;A-cademy. Confirmez ce changement{NB}:".replace("{NB}", NB),
        bouton="Confirmer le changement",
        apres=[f"Vous n’avez rien demandé{NB}? Ignorez cet e-mail et écrivez-nous."],
        en_titre="Confirm your new address.", en_texte="Tap the link to confirm the change of e-mail address:", en_bouton="Confirm the change",
        pied="Vous recevez cet e-mail parce qu’un changement d’adresse a été demandé pour votre compte."),
}

if __name__ == "__main__":
    sujets = []
    for nom, m in MODELES.items():
        sujet = m.pop("sujet")
        html = page(**m).replace("Stell’&nbsp;A-cademy", MARQUE).replace("Stell’ A-cademy", MARQUE)
        (ICI / f"{nom}.html").write_text(html, encoding="utf-8")
        sujets.append(f"{nom} : {sujet}")
    (ICI / "sujets.txt").write_text("\n".join(sujets) + "\n", encoding="utf-8")
    print("\n".join(sujets))
