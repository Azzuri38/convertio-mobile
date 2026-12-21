# Forma · Outils PDF

PWA autonome en français. Aucune compilation ni dépendance externe à l’exécution. Nolia reste séparé.

## Lancer sur ordinateur

Depuis la racine du dépôt, avec Python 3, exécuter

```sh
python3 -m http.server 8080 --directory public
```

Ouvrir http://localhost:8080/ et laisser finir le premier chargement. Le service worker met en cache les ressources de l’application. Pour publier une nouvelle version, changer la clé dans public/sw.js et actualiser la liste des fichiers si nécessaire.

## Installer sur iPhone

1. Publier uniquement le contenu de **public/** sur un hébergement statique HTTPS, par exemple en déposant le dossier sur [Netlify Drop](https://app.netlify.com/drop). Utiliser une adresse stable, idéalement un domaine dédié. Une adresse HTTP du réseau local ne permet pas le cache hors ligne sur iPhone.
2. Ouvrir l’URL HTTPS dans Safari. Toucher **Partager**, puis **Sur l’écran d’accueil**. Selon iOS, passer par **Modifier les actions** si nécessaire. Activer **Ouvrir comme app web** si proposé et toucher **Ajouter**.
3. Lancer Forma depuis son icône une première fois avec Internet pour initialiser son cache. Fermer puis rouvrir en mode avion pour vérifier. Si iOS purge les données du site, relancer en ligne.
4. Ajouter les photos, utiliser les flèches pour régler l’ordre, la flèche circulaire pour tourner et la corbeille pour retirer. Choisir le nom et la qualité, puis **Créer le PDF**. Toucher **Partager ou enregistrer** → **Enregistrer dans Fichiers**. Le téléchargement reste disponible. Si Safari ouvre un aperçu, utiliser son menu Partager.

Aucun Mac, Xcode, App Store ou compte utilisateur dans l’app. Les sélecteurs dépendent d’iOS. Pour fonctionner en mode avion, les originaux doivent déjà être sur le téléphone.

## Traitement local

Aucune image envoyée. Seule l’application est mise en cache. Les sélections disparaissent au rechargement. Le partage vers un tiers ou un service cloud dépend du choix de l’utilisateur.

Chaque page A4 portrait contient une image entière centrée sur blanc, proportions préservées. Les transparences deviennent blanches. L’image est réencodée en JPEG sans agrandissement du fichier raster. Le grand côté est limité à 1 240 px en Léger, 2 000 en Standard et 3 508 en Haute. Le décodage HEIC dépend du navigateur. En cas d’échec, exporter en JPEG ou PNG.

Le traitement séquentiel utilise un worker avec OffscreenCanvas si disponible, sinon Image et canvas avec pauses entre les pages. Le PDF compressé et les miniatures restent en mémoire. Pour des originaux très lourds ou si iOS ferme l’app, réduire le lot ou la qualité.

## Vérification

Sur Linux avec Chromium dans /usr/bin/chromium, serveur local lancé, dans un environnement Python de test, exécuter

```sh
python3 -m pip install pillow playwright pymupdf
curl -fL https://raw.githubusercontent.com/ianare/exif-samples/master/heic/mobile/iphone_13_pro_max.HEIC -o /tmp/iphone.heic
python3 test.py
```

Le test utilise un [exemple HEIC d’iPhone 13 Pro Max](https://github.com/ianare/exif-samples/tree/master/heic/mobile) et des images synthétiques. Il écrit ses fichiers temporaires dans /tmp. Chromium Linux testé sans décodeur HEIC affiche le message attendu. Sur un navigateur compatible adapter cette assertion.

Validé sous Chromium en vue mobile 390 × 844 avec réseau coupé après installation du service worker et rechargement. Import PNG et JPEG, suppression, déplacement, rotation horaire, EXIF 6, nom du téléchargement, ouverture et contrôle des couleurs et dimensions A4 avec PyMuPDF. Second export de 15 pages en Haute avec répétition d’un JPEG de 12 Mpx. Rendu des trois premières pages aussi inspecté avec Poppler.

À vérifier sur iPhone réel en Safari et en mode installé : installation, redémarrage en mode avion, Photos, Fichiers, caméra, HEIC natif et orientation, partage, enregistrement et limites mémoire avec un lot varié de photos pleine résolution. Le test Linux ne mesure pas la fluidité sur iOS.

## Mettre à jour

Avec Internet, toucher **Réglages** puis **Mettre à jour**. La nouvelle version se charge automatiquement si le document est vide et les réglages inchangés. Sinon, terminer et enregistrer le PDF, puis fermer et rouvrir l’application. Pour obtenir le bouton depuis une ancienne version, ouvrir l’app en ligne, attendre quelques secondes, fermer toutes les fenêtres de Forma et la rouvrir.

## Forma 2.0

- Maintenir la poignée à gauche d’une page pour la déplacer. Les flèches restent disponibles.
- Toucher une miniature ou **Aperçu A4**. Les flèches changent de page et la rotation est immédiate. L’aperçu reproduit le cadrage A4 avec une image réduite à 800 px, sans simuler les artefacts de compression.
- **Recadrer** ouvre la photo originale. Déplacer les coins, puis valider. La rotation s’applique après le recadrage. Réinitialiser puis valider pour retrouver le cadre entier.
- Toucher **Poids cible** pour saisir une limite en Mo (1 Mo = 1 000 000 octets, virgule acceptée). La qualité choisie sert de point de départ. Le budget restant est réparti entre les pages suivantes. La compression réduit progressivement résolution et qualité. En cas de dépassement, un avertissement apparaît et le PDF reste disponible. Vider le champ pour désactiver la limite.
- Ouvrir les réglages en haut à droite pour accéder à **Mettre à jour**. Le poids cible ne persiste pas après rechargement.

Avec les mêmes dépendances et serveur que ci-dessus, lancer `python3 test_v2.py`. Le test utilise des images générées localement. Il vérifie hors ligne dans Chromium les gestes tactiles simulés, le rendu après recadrage et rotation, un export sous 100 Ko et un avertissement pour une cible irréalisable. Les gestes et performances sur Safari iPhone restent à vérifier.

## Forma 2.1.0

L’accueil propose trois outils. **Accueil** conserve les sélections pendant la session. Un rechargement les efface.

- **Images en PDF** reprend les fonctions de la version 2.0. Le poids cible s’applique uniquement à cet outil.
- **Fusionner** accepte au moins deux PDF. Utiliser les flèches pour régler l’ordre puis choisir le nom du fichier. Les dimensions et rotations propres à chaque page sont conservées. Les signets, liens internes et autres éléments interactifs ne sont pas garantis.
- **Compresser** propose trois niveaux. Le traitement optimise la structure, compresse les flux bruts compatibles et réencode les JPEG RVB compatibles si le navigateur le permet. Le texte reste sélectionnable. La netteté des photos peut diminuer. Si le nouveau fichier n’est pas plus petit, l’application conserve l’original sans proposer une copie plus lourde.

Les outils PDF utilisent une copie locale de pdf-lib 1.17.1 (licence MIT dans public/pdf-lib-LICENSE.md), chargée dans un worker. Aucune dépendance réseau à l’exécution après installation. Utiliser des PDF statiques sans protection, signatures ou formulaires. La mémoire disponible sur le téléphone limite la taille des documents.

Exécuter `python3 test_documents.py` dans les mêmes conditions que les autres tests. Vérifications sous Chromium hors ligne avec PDF synthétiques, ordre de fusion, rotation, texte, taille, rendu et refus d’un fichier chiffré. Le partage et les limites mémoire sur Safari iPhone restent à vérifier.

## Forma 2.2.2

- **Signer** permet de tracer une signature manuscrite, de la déplacer sur la page et de régler sa taille. Une signature par page. Le tracé est une image intégrée au PDF, sans certificat numérique ni vérification d’identité.

La fermeture du document efface les signatures en cours après confirmation. Le fichier original reste intact. Utiliser des PDF statiques sans protection, signatures numériques ou formulaires. Les signets, pièces jointes et liens internes ne sont pas garantis.

L’aperçu local utilise PDF.js 4.10.38 (distribution legacy, licence Apache 2.0 dans public/PDFJS-LICENSE). Le cache hors ligne inclut le lecteur et son worker. Certaines polices ou écritures peuvent s’afficher différemment selon les ressources intégrées au document et le navigateur.

Lancer `python3 test_pages.py` dans les conditions indiquées plus haut. Test Chromium hors ligne avec tracé et déplacement au pointeur, contrôle indépendant du rendu des signatures sur quatre orientations et zone recadrée. Restent à valider sur iPhone la précision tactile, le partage et la mémoire disponible pour les gros PDF.

## Forma 2.3.0

- L’accueil conserve quatre outils. Dans les réglages, choisir Automatique (suit le système), Clair ou Sombre. L’apparence s’applique immédiatement et reste sur cet appareil si le stockage local est disponible. Les écrans et commandes s’affichent sans transition ni animation.
- **Recommencer** réinitialise uniquement l’outil ouvert après confirmation. Les originaux et les sélections des autres outils sont préservés.
- La barre indique la progression par étapes de traitement, pas une estimation du temps restant. La durée d’une étape dépend du nombre de pages et du contenu.
- Dans **Compresser**, laisser le poids maximal vide pour utiliser le niveau choisi ou saisir une limite en Mo (0,01 à 1 000, virgule acceptée). Si nécessaire, plusieurs essais repartent du fichier source avec une compression croissante. Les photos peuvent perdre en netteté. Les PDF riches en texte, en graphiques ou en images incompatibles ne peuvent pas toujours atteindre le seuil. La taille réelle est vérifiée avant de proposer le résultat. Si le fichier est déjà sous le seuil ou si la limite est impossible, un message explique le résultat.
- Le navigateur vérifie le service worker à l’ouverture. L’app vérifie aussi au retour du réseau, au retour au premier plan après une minute et toutes les heures au premier plan. Une nouvelle version disponible est signalée dans l’app. Toucher la bannière pour l’appliquer. Si un document est en cours, terminer et enregistrer avant de fermer et rouvrir l’app.

Depuis la racine, lancer `python3 test_release.py` pour simuler une mise à jour sur un serveur temporaire et tester les thèmes, la progression et la remise à zéro. Le test `test_documents.py` vérifie également les limites de poids. Les essais Chromium ne remplacent pas une vérification sur Safari iPhone installé.

## Forma 2.4.2

Convertio devient Forma. L’adresse de lancement et le dépôt restent identiques. La préférence d’apparence existante est conservée. Le logo sans lettre représente deux feuilles translucides. L’accueil apparaît directement, sans animation de démarrage.

Sur iPhone, mettre à jour depuis les réglages. Si iOS conserve l’ancien nom ou l’ancienne icône sur l’écran d’accueil, enregistrer les documents en cours, puis ajouter Forma depuis Safari via Partager et Sur l’écran d’accueil. Vérifier la nouvelle icône avant de retirer l’ancienne.

## Forma 2.4.3

Dans **Compresser**, saisir par exemple **4,00** pour limiter la sortie à 4 000 000 octets. Avec une limite, Forma commence par les réglages les plus doux, indépendamment du niveau manuel. Le traitement conserve le texte et prend aussi en charge certaines images RVB 8 bits FlateDecode sans masque ni prédicteur, jusqu’à 8 millions de pixels.

Si la limite reste dépassée ou si le fichier ne diminue pas, choisir le meilleur fichier disponible ou essayer la **compression maximale**. L’option niveaux de gris est facultative. Ce mode utilise PDF.js en local pour rendre les pages une par une puis recréer un PDF JPEG. Les dimensions visibles et l’orientation sont conservées. Le texte ne sera plus sélectionnable, les liens seront inactifs et le rendu pourra perdre des détails. Vérifier les pages avant de partager. Les originaux ne sont pas modifiés.

Le poids demandé reste un objectif. Si la limite est dépassée, Forma le signale et permet de récupérer le fichier le plus léger, y compris l’original si aucun essai ne l’améliore.

Avec le serveur local lancé, exécuter `python3 test_compression.py`. Ce test utilise deux PDF synthétiques de 4 820 000 octets avec réseau coupé, contrôle le seuil de 4 000 000 octets et vérifie aussi la récupération avec une limite de 10 Ko.
