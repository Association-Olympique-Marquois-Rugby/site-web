# Site OMR Association – version complète v8

Site statique hébergé sur GitHub Pages (www.omr-asso.com), avec interface d’administration intégrée (`/admin`).

## Installation complète (remplace la version en ligne)

1. Sur GitHub, ouvrez le dépôt du site.
2. **Supprimez les anciens fichiers et dossiers**, sauf `CNAME` (si vous le supprimez, il est fourni dans ce ZIP).
   Astuce : il est plus simple de supprimer les dossiers `admin`, `assets`, `actualites` puis les fichiers `.html`.
3. Décompressez ce ZIP, puis **Add file → Upload files** : glissez **tout le contenu** du dossier
   (fichiers `.html`, `CNAME`, `.nojekyll`, dossiers `admin`, `assets`, `content`, `documents`, `photos`, `actualites`, `tools`) → **Commit changes**.
   ⚠ Le fichier `.nojekyll` est caché sous Windows : affichez les fichiers cachés (Explorateur → Affichage → Éléments masqués).
4. Vérifiez **Settings → Pages** : branche `main`, dossier `/ (root)`, domaine `www.omr-asso.com`.
5. Après 1 à 2 minutes, ouvrez **www.omr-asso.com/admin/**, actualisez avec Ctrl + F5.
6. Rubrique **Connexion GitHub** : propriétaire `association-olympique-marquois-rugby`, nom du dépôt, clé d’accès → **Tester la connexion**.

## Utilisation
Modifier les contenus → **Aperçu** → **Publier le site** (en ligne en 1 à 2 minutes).
Guides intégrés à l’administration : « Clé d’accès » et « Modifier les images ».

## Contenu
| Élément | Rôle |
|---|---|
| `index.html`, `club.html`, `ecole-de-rugby.html`, `jeunes.html`, `seniors.html`, `cfl.html`, `club-500.html`, `actualites.html`, `agenda.html`, `partenaires.html`, `documents.html`, `contact.html`, `cgu.html`, `merci.html`, `actualites/` | Pages générées – ne pas modifier à la main |
| `content/site.json` | Tous les contenus (modifiés par l’administration) |
| `admin/` | Administration (`index.html`, `admin.js`, `admin.css`) et générateur (`generator.js`) |
| `assets/` | Charte (`styles.css`, `styles-v7.css`), interactions (`main.js`), logo détouré |
| `documents/` | PDF téléchargeables (deux modèles à remplacer) |
| `photos/` | Photos du club envoyées depuis l’administration |
| `CNAME` | Nom de domaine `www.omr-asso.com` – à conserver |
| `.nojekyll` | Indispensable à GitHub Pages |
| `tools/build.js` | Régénération locale facultative (`node tools/build.js`) |

Le fichier `admin/admin-v7.js` des versions précédentes n’est plus utilisé : vous pouvez le supprimer du dépôt.
