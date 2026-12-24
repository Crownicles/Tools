/**
 * Ce qui a changé depuis la lecture sur GitHub.
 */
import {state} from "./state.js";
import {serializeMapPage} from "./utils.js";

/** Les cartes modifiées ou nouvelles : [{ key, isNew }]. */
export function changedPages() {
	return Object.entries(state.mapPages)
		.filter(([key, page]) => {
			const original = state.originalMapPages[key];
			return !original || serializeMapPage(page) !== serializeMapPage(original);
		})
		.map(([key]) => ({key, isNew: !state.originalMapPages[key]}));
}

/** Les lieux et chemins déplacés, ajoutés ou retirés d'une carte. */
export function changedItems(pageKey) {
	const page = state.mapPages[pageKey];
	const original = state.originalMapPages[pageKey] ?? {};
	return [["node", "nodes"], ["edge", "edges"]].flatMap(([kind, field]) => {
		const [now, before] = [page[field] ?? {}, original[field] ?? {}];
		return [...new Set([...Object.keys(now), ...Object.keys(before)])]
			.filter((key) => JSON.stringify(now[key]) !== JSON.stringify(before[key]))
			.map((key) => ({kind, key}));
	});
}

export const hasChanges = () => changedPages().length > 0 || Object.keys(state.pendingBackgrounds).length > 0;
