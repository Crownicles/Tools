/**
 * L'état partagé entre les modules. Aussi lisible dans la console : window.state.
 */
import {DEFAULT_BRANCH} from "./constants.js";

export const state = {
	mode: "viewer", // viewer | editor
	lang: "fr",
	showLabels: false,      // les fonds portent déjà les noms
	showPaths: true,
	season: "normal",
	pat: "",
	dryRun: false,
	coordsBranch: DEFAULT_BRANCH,
	siteBranch: DEFAULT_BRANCH,
	// Le jeu
	locations: {},          // { id: { type, attribute, … } }
	links: [],              // [ { startMap, endMap, … } ]
	placeNames: {},         // { id: nom }
	// Les cartes
	mapPages: {},           // { fichier: contenu, avec les changements }
	originalMapPages: {},   // le contenu lu sur GitHub, pour trouver les changements
	manifest: [],           // les fichiers annoncés par _manifest.json
	backgroundsCache: {},   // { carte: { fr: Promise<Image|null> } }
	backgrounds: {},        // { carte: { fr: Image } }, ce qui est déjà lu
	pendingBackgrounds: {}, // { carte: { fr: File } }, à publier
	markerImages: {},       // { fichier: Image }
	// L'affichage
	currentTab: null,
	categories: null,       // categorize() de la carte ouverte
	list: "missing",        // missing | placed | extra
	view: {scale: 1, offsetX: 0, offsetY: 0, fitted: true},
	selected: null,         // { kind: 'node'|'edge', key }
	hovered: null,
	undoStacks: {}          // { carte: { undo: [], redo: [] } }
};

window.state = state;
