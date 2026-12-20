# Convertio · Images en PDF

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
3. Lancer Convertio depuis son icône une première fois avec Internet pour initialiser son cache. Fermer puis rouvrir en mode avion pour vérifier. Si iOS purge les données du site, relancer en ligne.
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

Avec Internet, toucher **Réglages** puis **Mettre à jour**. La nouvelle version se charge automatiquement si le document est vide et les réglages inchangés. Sinon, terminer et enregistrer le PDF, puis fermer et rouvrir l’application. Pour obtenir le bouton depuis une ancienne version, ouvrir l’app en ligne, attendre quelques secondes, fermer toutes les fenêtres de Convertio et la rouvrir.

## Convertio 2.0

- Maintenir la poignée à gauche d’une page pour la déplacer. Les flèches restent disponibles.
- Toucher une miniature ou **Aperçu A4**. Les flèches changent de page et la rotation est immédiate. L’aperçu reproduit le cadrage A4 avec une image réduite à 800 px, sans simuler les artefacts de compression.
- **Recadrer** ouvre la photo originale. Déplacer les coins, puis valider. La rotation s’applique après le recadrage. Réinitialiser puis valider pour retrouver le cadre entier.
- Toucher **Poids cible** pour saisir une limite en Mo (1 Mo = 1 000 000 octets, virgule acceptée). La qualité choisie sert de point de départ. Le budget restant est réparti entre les pages suivantes. La compression réduit progressivement résolution et qualité. En cas de dépassement, un avertissement apparaît et le PDF reste disponible. Vider le champ pour désactiver la limite.
- Ouvrir les réglages en haut à droite pour accéder à **Mettre à jour**. Le poids cible ne persiste pas après rechargement.

Avec les mêmes dépendances et serveur que ci-dessus, lancer `python3 test_v2.py`. Le test utilise des images générées localement. Il vérifie hors ligne dans Chromium les gestes tactiles simulés, le rendu après recadrage et rotation, un export sous 100 Ko et un avertissement pour une cible irréalisable. Les gestes et performances sur Safari iPhone restent à vérifier.
