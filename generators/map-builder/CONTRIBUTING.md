# Modifier l'éditeur de carte

JavaScript sans compilation, en modules ES dans [`src/`](src). Pour s'en servir, lire plutôt [`guide.html`](guide.html).

## Les modules

| Fichier | Rôle |
|---|---|
| [`main.js`](src/main.js) | Le démarrage : réglages gardés, boutons, première lecture |
| [`constants.js`](src/constants.js) | Dépôts, chemins, clés de stockage, règles fixes du jeu |
| [`state.js`](src/state.js) | L'état partagé, lisible dans la console par `window.state` |
| [`utils.js`](src/utils.js) | Petites fonctions, dont l'écriture stable d'une carte en JSON |
| [`feedback.js`](src/feedback.js) | Les messages et le journal de l'essai à blanc |
| [`data.js`](src/data.js) | La lecture des positions et du jeu |
| [`categorize.js`](src/categorize.js) | À placer, placés, sur une autre carte, en trop |
| [`changes.js`](src/changes.js) | Ce qui a changé depuis la lecture |
| [`images.js`](src/images.js) | Les fonds et les repères |
| [`canvas.js`](src/canvas.js) | Le dessin, la vue, la place des repères |
| [`interactions.js`](src/interactions.js) | Souris, doigt, clavier, glisser-déposer |
| [`panels.js`](src/panels.js) | La colonne de droite, et `refresh()` |
| [`pages.js`](src/pages.js) | Le choix et la création d'une carte |
| [`sync.js`](src/sync.js) | Les lieux du jeu qu'aucune carte ne montre |
| [`history.js`](src/history.js) | Annuler et rétablir |
| [`render-pipeline.js`](src/render-pipeline.js) | La fabrication des images |
| [`pr.js`](src/pr.js) | La fenêtre « Publier » |
| [`github.js`](src/github.js) | Les écritures sur GitHub |
| [`zip.js`](src/zip.js) | Un ZIP sans compression |

## À savoir

- **Après un changement d'une carte**, appeler `pushUndo()` avant et `refresh()` après : les listes, la sélection, les compteurs et le dessin suivent.
- **Les positions** sont en pixels du fond de la langue `coordSpace`. `markerBox()` est la seule règle pour placer un repère : l'écran et les images s'en servent toutes les deux.
- **Le cache du navigateur** : la carte d'import de [`index.html`](index.html) donne la même version `?v=` à tous les modules. Après une modification, l'augmenter partout, avec celle de `styles.css` (aussi dans `guide.html`). Un nouveau module s'y ajoute.
- **`_manifest.json`** liste les cartes ; l'éditeur, la carte du monde et les biomes d'expédition le lisent. La pull request l'actualise quand une carte est créée.
- **Ne pas envoyer de token à `raw.githubusercontent.com`** : la requête serait refusée.
- **Pour essayer une publication**, cocher « Essai à blanc » : rien ne part.
