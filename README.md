# Outils
Ce repo présente différents outils pour travailler sur Crownicles

> 💡 **Accédez à la page d'accueil interactive (FR)** : [https://tools.crownicles.com/](https://tools.crownicles.com/)

## Documents

- [Les décors à illustrer - édition 3 (HTML)](https://tools.crownicles.com/documents/brief-illustrations-crownicles.html) - Les 18 décors qui couvrent tous les lieux du jeu, pour les illustrateurs
- [Les décors à illustrer - édition 3 (PDF)](https://tools.crownicles.com/documents/brief-illustrations-crownicles.pdf) - Version imprimable destinée au graphiste

## Générateurs

- [Missions](https://tools.crownicles.com/generators/missions.html) - Permet de générer les JSONs pour les missions
- [Monstres](https://tools.crownicles.com/generators/monsters.html) - Permet de générer les JSONs pour les monstres
- [Pet Food Simulator](https://tools.crownicles.com/generators/pet-food-simulator.html) - Simulateur de courbe de probabilité de recherche de nourriture pour familiers
- [Pet Expedition Simulator](https://tools.crownicles.com/generators/expedition-simulator.html) - Simulateur d'expéditions pour familiers
- [Biomes d'expédition](https://tools.crownicles.com/generators/expedition-biome-visualizer/) - Couverture des biomes déclarés par lieu, vérification des loots et redirections forcées des événements depuis GitHub
- [Events](https://tools.crownicles.com/generators/events.html)  - Permet de générer les JSONs pour les évents
- [Event Editor](https://tools.crownicles.com/generators/event-editor.html) - Visualise et édite les big events (texte, choix, conséquences) depuis GitHub et exporte un fichier `.patch` appliquable sur la codebase
- [Events Balance](https://tools.crownicles.com/generators/events-balance.html) - Analyse d'équilibrage des big events : valeur du meilleur choix, détection des events trop rentables/punitifs et rentabilité des routes/localisations
- [Explorateur des Slots de Cuisine](https://tools.crownicles.com/generators/cooking-slot-explorer.html) - Rejoue l'algorithme de rotation du four : slots proposés par jour/position, couverture des recettes sur N jours, grades, XP et constantes d'équilibrage éditables à chaud
- [Visualiseur des Gardes du roi](https://tools.crownicles.com/generators/king-guard-visualizer.html) - Rejoue la génération des gardes du roi (adversaire de `/fight` faute de joueur) : niveau, classe, équipement, familier, stats finales, distributions par niveau et constantes éditables
- [Items json to csv](https://tools.crownicles.com/generators/itemCSVGenerator.html) - convertit les JSONs d'objets en CSV pour une utilisation dans Excel
- [Explorateur d'Objets](https://tools.crownicles.com/generators/item-explorer/) - Interface de comparaison d'objets avec filtrage, recherche et analyse statistique avancée.
- [Ckwalidé](https://tools.crownicles.com/generators/ckwalide.html) - Recherche rapide d'IDs pour les items, familiers et lieux de Crownicles
- [Map Visualizer](https://tools.crownicles.com/generators/map-visualizer/) - Visualise les mapLocations et mapLinks a partir de GitHub ou de fichiers locaux
 - [Crownicles Campaign Visualizer](https://tools.crownicles.com/generators/campaign-visualizer.html) - Visualiseur et analyse de Core/resources/campaign.json (charge depuis GitHub ou fichier local; support des traductions FR)
- [Classes](https://tools.crownicles.com/generators/classBalancing.html) - Permet de visualiser des équilibrages de changement de stats de classes
- [Tournament Results Explorer](https://tools.crownicles.com/generators/tournament-results-explorer.html) - Outil d'analyse des résultats de tournois (CSV). Affiche winrates, matrices de matchups, top performers pour les familiers et les classes.
- [Musiques et sons](https://tools.crownicles.com/generators/music-player.html) - Écoute les musiques de chaque lieu, enchaînées comme dans l'application, et les sons de l'interface, chargés depuis GitHub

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
