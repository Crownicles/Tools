/**
 * Réglages fixes : dépôts, chemins, clés de stockage.
 */

export const REPOSITORIES = {
	// Les positions vivent dans le dépôt des outils, pas dans celui du jeu.
	tools: "Crownicles/Tools",
	website: "Crownicles/Website"
};

// master reflète le jeu en production ; ?branch=develop montre celui qui arrive.
export const DEFAULT_BRANCH = "master";

export const PATHS = {
	mapCoords: "generators/map-builder/mapCoords",
	toolsResources: "generators/Ressources",
	websiteMaps: "public/ressources/maps",
	websiteMapsCursed: "public/ressources/mapsCursed"
};

export const LS_KEYS = {
	pat: "mapBuilderPat",
	siteBranch: "mapBuilderWsBranch",
	coordsBranch: "mapBuilderMapCoordsBranch",
	season: "mapBuilderSeason",
	currentTab: "mapBuilderCurrentTab"
};

export const SEASONS = {halloween: "Halloween", christmas: "Noël"};

/**
 * Types de lieux sans place sur une carte : « continent » désigne le continent lui-même.
 */
export const NON_RENDERABLE_LOCATION_TYPES = new Set(["continent"]);

/**
 * La salle de réception du château (MapConstants.LOCATIONS_IDS.RECEPTION_ROOM) : les chemins qui en partent
 * n'ont pas d'image, le jeu montre celle de la destination (roadImage dans Core/src/commands/player/MapCommand.ts).
 */
export const RECEPTION_ROOM = 29;

export const DEFAULT_MARKER = {
	image: "cross.png",
	anchor: "center",
	size: {width: 150, height: 150},
	anchorOffset: {x: 75, y: 75}
};
