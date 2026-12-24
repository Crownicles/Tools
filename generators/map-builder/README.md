# Éditeur de carte

Place les lieux et les chemins du jeu sur leurs cartes, fabrique les images que le jeu montre au joueur, et propose le tout par pull request :

- les positions et les fonds à `Crownicles/Tools` (`generators/map-builder/mapCoords`, `generators/Ressources`) ;
- les images et les fonds à `Crownicles/Website` (`public/ressources/mapsCursed`, `public/ressources/maps`).

Le mode d'emploi est dans [`guide.html`](guide.html), l'organisation du code dans [`CONTRIBUTING.md`](CONTRIBUTING.md), le format des positions dans [`mapCoords/_README.md`](mapCoords/_README.md).

## Lancer en local

Aucune compilation, aucune dépendance. Depuis la racine du dépôt :

```bash
python3 -m http.server 8765
# puis http://localhost:8765/generators/map-builder/
```

## Ce qui compte comme « à placer »

Les règles suivent `Core/src/commands/player/MapCommand.ts` dans le jeu. N'ont pas besoin de position :

- les lieux de type `continent`, qui désignent le continent lui-même ;
- les lieux et les chemins avec `forcedImage` (bateaux, routes d'Halloween), qui ont leur propre image ;
- les chemins qui partent de la salle de réception du château (lieu 29) : le jeu montre l'image de la destination ;
- ce qui est déjà placé sur une autre carte, comme l'intérieur d'une île.

## Les images

`<langue>_<id>_map.jpg` pour un lieu, `<langue>_<id1>_<id2>_map.jpg` pour un chemin, le plus petit numéro d'abord. Le format est JPEG : le jeu demande l'adresse en `.jpg` (`MapConstants.MAP_URL_WITH_CURSOR`).

## Les saisons

- Le fond `<nom>_halloween.jpg` ou `<nom>_christmas.jpg` remplace le fond habituel pendant la saison choisie, s'il existe.
- Un lieu ou un chemin avec `seasons` n'est montré, et n'a son image, que pendant ces saisons.
- Pour une carte vraiment différente, travailler sur une branche du dépôt des outils et l'indiquer dans « Publier », sous « Accès à GitHub ».
