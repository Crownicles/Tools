/**
 * Lecture des positions (dépôt des outils) et du jeu.
 * Changer de branche du jeu ne touche pas aux positions : les changements en cours restent.
 */
import {state} from "./state.js";
import {$, clone} from "./utils.js";
import {PATHS, REPOSITORIES} from "./constants.js";

let latestGame = 0;

export const rawUrl = (repository, branch, path) =>
	`https://raw.githubusercontent.com/${repository}/refs/heads/${[...branch.split("/"), ...path.split("/")].map(encodeURIComponent).join("/")}`;

async function readCoords(branch, file) {
	const response = await fetch(rawUrl(REPOSITORIES.tools, branch, `${PATHS.mapCoords}/${file}`));
	if (!response.ok) {
		throw new Error(response.status === 404
			? `La branche « ${branch} » du dépôt des outils n'a pas de cartes.`
			: `Lecture des cartes impossible (erreur ${response.status}).`);
	}
	return response.json();
}

export async function loadPositions() {
	const branch = state.coordsBranch;
	const manifest = await readCoords(branch, "_manifest.json");
	const pages = await Promise.all(manifest.map((file) => readCoords(branch, file)));
	state.manifest = manifest;
	state.mapPages = Object.fromEntries(manifest
		.map((file, index) => [file.replace(/\.json$/, ""), pages[index]])
		.sort(([, a], [, b]) => a.displayName.localeCompare(b.displayName, "fr")));
	state.originalMapPages = clone(state.mapPages);
	state.pendingBackgrounds = {};
	state.undoStacks = {};
	forgetBackgrounds();
}

export function forgetBackgrounds() {
	state.backgroundsCache = {};
	state.backgrounds = {};
	Object.entries(state.pendingBackgrounds).forEach(([key, langs]) => Object.entries(langs).forEach(([lang, {image}]) => {
		(state.backgroundsCache[key] ??= {})[lang] = Promise.resolve(image);
		(state.backgrounds[key] ??= {})[lang] = image;
	}));
}

/** Renvoie false si une autre branche a été demandée entre-temps. */
export async function loadGame() {
	const branch = $("gameBranch").value;
	const id = ++latestGame;
	const [locations, links, models] = await Promise.all([
		GameData.jsonFolder(branch, "Core/resources/mapLocations"),
		GameData.jsonFolder(branch, "Core/resources/mapLinks"),
		GameData.json(branch, "Lang/fr/models.json")
	]).catch((error) => {
		if (id === latestGame) {
			throw error;
		}
		return [];
	});
	if (id !== latestGame) {
		return false;
	}
	state.locations = Object.fromEntries(locations.map((file) => [file.id, file.data]));
	state.links = links.map((file) => file.data);
	state.placeNames = Object.fromEntries(Object.entries(models.map_locations ?? {}).map(([key, place]) => [key, place.name]));
	return true;
}
