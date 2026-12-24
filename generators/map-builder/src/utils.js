/**
 * Petites fonctions sans effet de bord.
 */
import {state} from "./state.js";

export const $ = (id) => document.getElementById(id);

export const clone = (value) => JSON.parse(JSON.stringify(value));

export const formatNumber = (value) => value.toLocaleString("fr-FR");

/** « 1 lieu », « 3 lieux ». */
export const plural = (count, one, many) => `${formatNumber(count)} ${count > 1 ? many : one}`;

export function blobToB64(blob) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result.split(",")[1] ?? "");
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(blob);
	});
}

/** Les deux bouts d'un chemin, d'après sa clé « 1_26 ». */
export const edgeEnds = (key) => key.split("_").map(Number);

export function itemName({kind, key}) {
	const name = (id) => state.placeNames[id] || `Lieu ${id}`;
	return kind === "node" ? name(key) : edgeEnds(key).map(name).join(" – ");
}

export const itemsOf = (page, kind) => (kind === "node" ? page.nodes : page.edges);

/**
 * Écrit une carte toujours dans le même ordre, pour que les diffs restent courts.
 */
export function serializeMapPage(page) {
	const sorted = (object, compare) => Object.fromEntries(Object.entries(object ?? {}).sort(compare));
	return `${JSON.stringify({
		mapPage: page.mapPage,
		displayName: page.displayName,
		includeAttributes: page.includeAttributes ?? [],
		...(page.idRange ? {idRange: page.idRange} : {}),
		backgrounds: page.backgrounds ?? {},
		marker: page.marker,
		coordSpace: page.coordSpace || "fr",
		scaling: page.scaling || {fr: 1},
		nodes: sorted(page.nodes, ([a], [b]) => a - b),
		edges: sorted(page.edges, ([, a], [, b]) => a.startMap - b.startMap || a.endMap - b.endMap)
	}, null, 2)}\n`;
}

/** `foo.jpg` + `halloween` → `foo_halloween.jpg`. */
export const withSeasonSuffix = (filename, season) => filename.replace(/(\.[^.]+)?$/, (extension) => `_${season}${extension}`);

/** Un repère sans saison est visible toute l'année. */
export function matchesSeason(data) {
	return !data?.seasons?.length || data.seasons.includes(state.season);
}
