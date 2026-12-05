// Connexion à la base Supabase de Stell’ A-cademy.
// Seules l’adresse du projet et la clé PUBLIQUE (« publishable » ou « anon ») vont ici :
// elles sont faites pour être visibles dans le navigateur. La sécurité repose sur les règles
// de la base (_source/supabase/schema.sql). Ne jamais mettre ici la clé « secret » / « service_role ».
//
// Tant que ces deux valeurs sont vides, l’espace membre affiche « bientôt disponible »
// (et un mode démonstration dans l’aperçu privé).
export const SUPABASE_URL = "https://fseqcgpfuzrvrwfsbhnb.supabase.co";
export const SUPABASE_CLE_PUBLIQUE = "sb_publishable_ANxdwuXlQmKJXlAxbUnj_g_YFl89Uz5";

// Bibliothèque officielle Supabase, chargée seulement quand la connexion est configurée.
export const SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

export const estConfigure = () => Boolean(SUPABASE_URL && SUPABASE_CLE_PUBLIQUE);
