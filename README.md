# Outils
Ce repo présente différents outils pour travailler sur Crownicles

> 💡 **Accédez à la page d'accueil interactive (FR)** : [https://crownicles.github.io/Tools/](https://crownicles.github.io/Tools/)

## Documents

- [Brief artistique de Crownicles - édition 2 (HTML)](https://crownicles.github.io/Tools/documents/brief-illustrations-crownicles.html) - Guide visuel des personnages, monstres, lieux, événements et écrans
- [Brief artistique de Crownicles - édition 2 (PDF)](https://crownicles.github.io/Tools/documents/brief-illustrations-crownicles.pdf) - Version imprimable destinée au graphiste

## Générateurs

- [Missions](https://crownicles.github.io/Tools/generators/missions.html) - Permet de générer les JSONs pour les missions
- [Monstres](https://crownicles.github.io/Tools/generators/monsters.html) - Permet de générer les JSONs pour les monstres
- [Pet Food Simulator](https://crownicles.github.io/Tools/generators/pet-food-simulator.html) - Simulateur de courbe de probabilité de recherche de nourriture pour familiers
- [Pet Expedition Simulator](https://crownicles.github.io/Tools/generators/expedition-simulator.html) - Simulateur d'expéditions pour familiers
- [Biomes d'expédition](https://crownicles.github.io/Tools/generators/expedition-biome-visualizer/) - Couverture des biomes déclarés par lieu, vérification des loots et redirections forcées des événements depuis GitHub
- [Events](https://crownicles.github.io/Tools/generators/events.html)  - Permet de générer les JSONs pour les évents
- [Event Editor](https://crownicles.github.io/Tools/generators/event-editor.html) - Visualise et édite les big events (texte, choix, conséquences) depuis GitHub et exporte un fichier `.patch` appliquable sur la codebase
- [Events Balance](https://crownicles.github.io/Tools/generators/events-balance.html) - Analyse d'équilibrage des big events : valeur du meilleur choix, détection des events trop rentables/punitifs et rentabilité des routes/localisations
- [Explorateur des Slots de Cuisine](https://crownicles.github.io/Tools/generators/cooking-slot-explorer.html) - Rejoue l'algorithme de rotation du four : slots proposés par jour/position, couverture des recettes sur N jours, grades, XP et constantes d'équilibrage éditables à chaud
- [Visualiseur des Gardes du roi](https://crownicles.github.io/Tools/generators/king-guard-visualizer.html) - Rejoue la génération des gardes du roi (adversaire de `/fight` faute de joueur) : niveau, classe, équipement, familier, stats finales, distributions par niveau et constantes éditables
- [Items json to csv](https://crownicles.github.io/Tools/generators/itemCSVGenerator.html) - convertit les JSONs d'objets en CSV pour une utilisation dans Excel
- [Explorateur d'Objets](https://crownicles.github.io/Tools/generators/item-explorer/) - Interface de comparaison d'objets avec filtrage, recherche et analyse statistique avancée.
- [Ckwalidé](https://crownicles.github.io/Tools/generators/ckwalide.html) - Recherche rapide d'IDs pour les items, familiers et lieux de Crownicles
- [Map Visualizer](https://crownicles.github.io/Tools/generators/map-visualizer/) - Visualise les mapLocations et mapLinks a partir de GitHub ou de fichiers locaux
 - [Crownicles Campaign Visualizer](https://crownicles.github.io/Tools/generators/campaign-visualizer.html) - Visualiseur et analyse de Core/resources/campaign.json (charge depuis GitHub ou fichier local; support des traductions FR)
- [Classes](https://crownicles.github.io/Tools/generators/classBalancing.html) - Permet de visualiser des équilibrages de changement de stats de classes
- [Tournament Results Explorer](https://crownicles.github.io/Tools/generators/tournament-results-explorer.html) - Outil d'analyse des résultats de tournois (CSV). Affiche winrates, matrices de matchups, top performers pour les familiers et les classes.
- [Musiques et sons](https://crownicles.github.io/Tools/generators/music-player.html) - Écoute les musiques de chaque lieu, enchaînées comme dans l'application, et les sons de l'interface, chargés depuis GitHub

## Style commun

Les outils partagent le style de [crownicles.com](https://crownicles.com) et de l'application, en clair et en sombre. Une nouvelle page n'a qu'à charger, dans son `<head>` et avant son propre style :

```html
<link rel="stylesheet" href="../assets/css/tools.css">
<script src="../assets/js/tools.js"></script>
```

Elle écrit ensuite ses couleurs avec `--ink`, `--muted`, `--paper`, `--wash`, `--line`, `--red`, `--green` et `--gold`, sans jamais les fixer. Un dessin (canvas, graphe) se refait à l'événement `themechange`.

## Autres liens

- [Crowdin](https://translate.crownicles.com) - Site pour les traductions du bot
- [Feedbacks](https://feedback.crownicles.com) - Site pour les suggestions du bot

## Scripts

- [Étude classes × familiers](scripts/class-pet-study/) - Simule des millions de combats PvP entre toutes les combinaisons classe + familier avec le vrai code de combat et le réseau des gardes du roi, puis génère une page : méta, classe contre classe, synergies, attaques peu jouées.
- [Image de l'aide des combats](scripts/fight-help-image/) - Génère l'image de `/aide combat` dans toutes les langues du jeu, dans le style du site : une colonne par lignée de classes, avec les chiffres de chaque attaque mesurés sur le vrai code de combat.
- [Translation Review](scripts/translation-review/) - Relit les traductions Crowdin depuis la source française avec des contrôles déterministes et un LLM local, puis produit des rapports et files d'actions sans écrire dans Crowdin.
