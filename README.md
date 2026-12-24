# Outils
Ce repo présente différents outils pour travailler sur Crownicles

> 💡 **Accédez à la page d'accueil interactive (FR)** : [https://tools.crownicles.com/](https://tools.crownicles.com/)

## Documents

- [Les décors à illustrer - édition 3 (HTML)](https://tools.crownicles.com/documents/brief-illustrations-crownicles.html) - Les 18 décors qui couvrent tous les lieux du jeu, pour les illustrateurs
- [Les décors à illustrer - édition 3 (PDF)](https://tools.crownicles.com/documents/brief-illustrations-crownicles.pdf) - Version imprimable destinée au graphiste

## Outils

### Principal

- [Ckwalidé](https://tools.crownicles.com/generators/ckwalide.html) - Recherche instantanée des identifiants du jeu (objets, familiers, lieux, événements, missions, recettes, monstres…), à copier d’un clic.
- [Musiques et sons](https://tools.crownicles.com/generators/music-player.html) - Écoute les musiques de chaque lieu, enchaînées comme dans l’application, et tous les sons avec leurs variantes, dans la dernière version ou une ancienne.

### Simulation

- [Recherche de nourriture](https://tools.crownicles.com/generators/pet-food-simulator.html) - Calcule la chance qu’un familier trouve à manger selon le temps depuis son dernier repas, et dit s’il vaut mieux l’envoyer ou y aller soi-même.
- [Simulateur d’expéditions](https://tools.crownicles.com/generators/expedition-simulator.html) - Choisis un familier et une expédition pour voir ses chances de réussir et ce qu’il en rapporte en moyenne, avec les règles actuelles du jeu.
- [Risque d’expédition](https://tools.crownicles.com/generators/expedition-risk-visualizer.html) - Compare les chances de tomber sur une expédition tranquille ou mortelle selon le terrain, avec les réglages lus dans le code du jeu.
- [Préférences des familiers](https://tools.crownicles.com/generators/pet-preferences-visualizer.html) - Montre les terrains que chaque familier aime ou déteste en expédition, et quels familiers envoyer sur chacun.

### Développement

- [Explorateur d’objets](https://tools.crownicles.com/generators/item-explorer/) - Compare les armes, armures, objets et potions du jeu, et essaie d’autres valeurs pour les équilibrer.
- [Biomes d’expédition](https://tools.crownicles.com/generators/expedition-biome-visualizer/) - Montre sur la carte les biomes de chaque lieu, leurs matériaux, leurs expéditions et les événements qui envoient le joueur ailleurs, et signale les données manquantes.
- [Résultats de tournois](https://tools.crownicles.com/generators/tournament-results-explorer.html) - Taux de victoire des classes et des familiers, et résultats contre chaque adversaire, à partir du CSV d’un tournoi simulé avec /test aitournament.
- [Équilibrage des classes](https://tools.crownicles.com/generators/classBalancing.html) - Modifie les statistiques des classes, compare-les au jeu au niveau de ton choix et télécharge les fichiers.
- [Objets du jeu en CSV](https://tools.crownicles.com/generators/itemCSVGenerator.html) - Affiche les armes, armures, potions et objets d’une branche du jeu dans un tableau à filtrer et trier, puis l’exporte en CSV pour Excel ou Google Sheets.
- [Équilibrage des événements](https://tools.crownicles.com/generators/events-balance.html) - Ce que rapporte chaque événement selon le joueur et ses choix, ceux qui sont trop généreux ou trop durs, et les lieux, routes et boucles les plus rentables.
- [Mission lieu à lieu](https://tools.crownicles.com/generators/mission-place-to-place.html) - Calcule la variante d’une mission qui va d’un lieu à un autre, ou relit une variante existante, avec la route la plus courte et le texte affiché en jeu.
- [Équilibrage des mini-événements](https://tools.crownicles.com/generators/small-events-balance.html) - La chance de tomber sur chaque mini-événement selon le lieu et la situation du joueur, avec sa rareté, ses conditions, ses réglages et ses textes.
- [Économie du jeu](https://tools.crownicles.com/generators/game-economy-dashboard.html) - Ce que rapportent les missions, la campagne et les ligues, ce que coûtent les villes, et la force des objets et des classes, lus dans les fichiers du jeu.
- [Emplacements du fourneau](https://tools.crownicles.com/generators/cooking-slot-explorer.html) - Montre les recettes que le fourneau propose à un joueur, jour par jour et relance après relance, avec la couverture des recettes, les grades, l’XP et un équilibrage modifiable.
- [Éditeur de carte](https://tools.crownicles.com/generators/map-builder/) - Place les lieux et les chemins du jeu sur leurs cartes, fabrique les images montrées aux joueurs et les propose par pull request.
- [Butin de matériaux](https://tools.crownicles.com/generators/material-loot-balance.html) - Les matériaux que le forgeron demande pour améliorer chaque arme et chaque armure, les biomes et les boss qui les donnent, et l’équilibre de la demande.

### Visualisation

- [Carte du monde](https://tools.crownicles.com/generators/map-visualizer/) - Explore la carte illustrée du jeu : tous les lieux du continent et des îles, les chemins qui les relient et la durée de chaque trajet.
- [Campagne](https://tools.crownicles.com/generators/campaign-visualizer.html) - Toutes les missions de la campagne dans l’ordre, avec leur texte en jeu, leurs récompenses, des filtres par thème et un graphique de progression.
- [Graphe de la carte](https://tools.crownicles.com/generators/mapGraph.html) - Les lieux du jeu et leurs liens en graphe, avec les durées, les événements et les monstres de chaque lieu.
- [Recettes de cuisine](https://tools.crownicles.com/generators/cooking-recipe-visualizer.html) - Toutes les recettes de cuisine : ingrédients, résultat, XP gagnée, emplacements du fourneau qui les proposent et façons de les apprendre.
- [Gardes du roi](https://tools.crownicles.com/generators/king-guard-visualizer.html) - Explore les 1 710 gardes du roi que /combat envoie quand personne n’est disponible : équipement, familier, stats, cotes, avantages entre classes et choix de l’adversaire pour un joueur donné.
- [Matériaux](https://tools.crownicles.com/generators/material-explorer/) - Où trouver chaque matériau, à quoi il sert, et ce que coûte l’amélioration de chaque arme et armure.
- [Villes](https://tools.crownicles.com/generators/city-explorer.html) - Chaque ville avec ses boutiques, ses services, son auberge (plats du jour et chambres) et le prix de ses logements, à comparer deux par deux.
- [Graphe du lore](https://tools.crownicles.com/generators/lore-graph/) - Les personnages et les lieux de Crownicles et ce qui les relie, en graphe interactif : lore actuel ou proposition de refonte, fiches, sources et personnages encore à relier pour de nouvelles quêtes.
- [Réécriture des events](https://tools.crownicles.com/generators/event-rewrites/) - Relis les events réécrits : textes, conditions et effets de chaque issue, avant et après, entre deux branches du jeu.

### Générateurs

- [Générateur de missions](https://tools.crownicles.com/generators/missions.html) - Crée une mission ou modifie une mission du jeu, puis copie son JSON et ses textes dans toutes les langues.
- [Générateur de monstres](https://tools.crownicles.com/generators/monsters.html) - Règle un monstre, compare-le à ceux du jeu et récupère les fichiers à ajouter.
- [Générateur d’événements](https://tools.crownicles.com/generators/events.html) - Écris un nouvel événement, ses choix et leurs issues, et récupère les fichiers prêts à ajouter au jeu.
- [Éditeur d’événements](https://tools.crownicles.com/generators/event-editor.html) - Écris et modifie les événements du jeu (textes, choix, conditions, conséquences, emojis), puis exporte un patch à appliquer au code.

## Style commun

Les outils partagent le style de [crownicles.com](https://crownicles.com) et de l'application, en clair et en sombre. Une nouvelle page n'a qu'à charger, dans son `<head>` et avant son propre style :

```html
<link rel="stylesheet" href="../assets/css/tools.css?v=4">
<script src="../assets/js/tools.js?v=4"></script>
```

`tools.js` ajoute la barre du haut, avec le lien « Tous les outils » vers l'accueil et le choix du thème.

La page écrit son propre style dans `@layer page { … }` : le style commun l'emporte ainsi toujours sur elle. Elle se construit avec ces classes :

| Classe | Rôle |
|---|---|
| `tool-page` (`--narrow`) | Le contenu, centré, à la bonne largeur |
| `tool-head` (`--app`) | L'en-tête : icône, titre, description. `--app` pour une carte ou un graphe en plein écran |
| `tool-panel`, `tool-field` | Un panneau de réglages et ses champs, l'étiquette au-dessus |
| `tool-button` (`--secondary`, `--small`, `--wide`) | Les boutons |
| `tool-tabs` | Les onglets, celui qui est ouvert en `.active` |
| `tool-search` | La recherche au-dessus d'une liste |
| `tool-empty` | Le message quand il n'y a rien à montrer |
| `tool-message` (`--loading`, `--success`, `--error`) | L'état d'un chargement ou une erreur |
| `tool-title` | Le titre d'une section |
| `tool-grid`, `tool-card` | Une grille de cartes (largeur minimale dans `--column`) |
| `tool-stats`, `tool-stat` | Une rangée de chiffres clés |
| `tool-table` (`--tall`) | Le cadre d'un tableau, qui défile à la place de la page ; `num` aligne une colonne de nombres |
| `tool-badge` (`--green`, `--red`, `--gold`) | Une étiquette |
| `tool-check` | Une case à cocher et son texte |
| `tool-code` | Du code ou un résultat à copier |
| `tool-details` | Une section repliable |

Elle écrit ses couleurs avec `--ink`, `--muted`, `--paper`, `--wash`, `--line`, `--red`, `--green` et `--gold`, sans jamais les fixer. Un dessin (canvas, graphe) se refait à l'événement `themechange`.

`tools.js` donne aussi `Tools.escape`, `Tools.message`, `Tools.copy` et `Tools.download`. Les fichiers du jeu se lisent avec `assets/js/game-data.js` : `GameData.branchPicker` remplit le choix de la branche, `GameData.json` et `GameData.jsonFolder` lisent un fichier ou un dossier, sans épuiser le quota de GitHub.

Quand un fichier commun change, monter le numéro `?v=` dans les pages : les navigateurs gardent l'ancien dix minutes.

## Adresse du site

GitHub Pages publie la branche `master` sur [tools.crownicles.com](https://tools.crownicles.com) : l'adresse est dans le fichier `CNAME`, et la ligne DNS `tools` dans Cloudflare. Les anciens liens en `crownicles.github.io/Tools` y redirigent.

## Autres liens

- [Crowdin](https://translate.crownicles.com) - Site pour les traductions du bot
- [Feedbacks](https://feedback.crownicles.com) - Site pour les suggestions du bot

## Scripts

- [Étude classes × familiers](scripts/class-pet-study/) - Simule des millions de combats PvP entre toutes les combinaisons classe + familier avec le vrai code de combat et le réseau des gardes du roi, puis génère une page : méta, classe contre classe, synergies, attaques peu jouées.
- [Image de l'aide des combats](scripts/fight-help-image/) - Génère l'image de `/aide combat` dans toutes les langues du jeu, dans le style du site : une colonne par lignée de classes, avec les chiffres de chaque attaque mesurés sur le vrai code de combat.
- [Translation Review](scripts/translation-review/) - Relit les traductions Crowdin depuis la source française avec des contrôles déterministes et un LLM local, puis produit des rapports et files d'actions sans écrire dans Crowdin.
