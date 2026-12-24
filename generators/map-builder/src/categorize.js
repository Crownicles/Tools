/**
 * Range les lieux et chemins d'une carte :
 *  - placed    : le jeu en a besoin et ils ont une position ;
 *  - missing   : le jeu en a besoin, ils n'ont de position nulle part ;
 *  - elsewhere : ils sont déjà placés sur une autre carte (l'intérieur d'une île, par exemple) ;
 *  - extra     : ils ont une position mais le jeu ne s'en sert pas.
 *
 * Les règles suivent MapCommand.ts dans le jeu.
 */
import {state} from "./state.js";
import {NON_RENDERABLE_LOCATION_TYPES, RECEPTION_ROOM} from "./constants.js";

/** Un lieu a son image, sauf s'il n'est pas un vrai endroit ou si le jeu lui impose une image à part. */
export const needsImage = (info) => !NON_RENDERABLE_LOCATION_TYPES.has(info.type) && !info.forcedImage;

export function locationMatchesPage(id, info, page) {
	const {includeAttributes = [], idRange} = page;
	return needsImage(info)
		&& (!includeAttributes.length || includeAttributes.includes(info.attribute))
		&& (!idRange || (Number(id) >= idRange.min && Number(id) <= idRange.max));
}

/** Tout ce que le jeu veut voir sur cette carte. Un chemin existe souvent dans les deux sens : il ne compte qu'une fois. */
function expected(page) {
	const nodes = Object.entries(state.locations).filter(([id, info]) => locationMatchesPage(id, info, page)).map(([id]) => id);
	const known = new Set(nodes);
	const edges = new Set(state.links
		.filter((link) => !link.forcedImage && link.startMap !== RECEPTION_ROOM && known.has(String(link.startMap)) && known.has(String(link.endMap)))
		.map((link) => [link.startMap, link.endMap].sort((a, b) => a - b).join("_")));
	return {node: known, edge: edges};
}

export function categorize(pageKey) {
	const page = state.mapPages[pageKey];
	const needed = expected(page);
	const result = {placed: [], missing: [], elsewhere: [], extra: []};
	const byNumber = (a, b) => a.localeCompare(b, "fr", {numeric: true});
	for (const [kind, field] of [["node", "nodes"], ["edge", "edges"]]) {
		const items = page[field] ?? {};
		for (const key of [...needed[kind]].sort(byNumber)) {
			if (items[key]) {
				result.placed.push({kind, key});
				continue;
			}
			const other = Object.keys(state.mapPages).find((name) => state.mapPages[name][field]?.[key]);
			result[other ? "elsewhere" : "missing"].push({kind, key, page: other});
		}
		Object.keys(items).filter((key) => !needed[kind].has(key)).sort(byNumber).forEach((key) => result.extra.push({kind, key}));
	}
	return result;
}
