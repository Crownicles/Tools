/**
 * Les images montrées au joueur : le fond d'une carte, avec le repère sur un lieu ou un chemin.
 * Leur nom et leur format sont ceux que le jeu demande : mapsCursed/<langue>_<id>_map.jpg (MapConstants.ts).
 */
import {state} from "./state.js";
import {itemsOf, matchesSeason} from "./utils.js";
import {fetchBackground, loadMarkerImage} from "./images.js";
import {markerBox, pageSize} from "./canvas.js";
import {categorize} from "./categorize.js";
import {changedItems} from "./changes.js";

/** Les images à faire : [{ page, lang, items }]. scope : page, changed ou all. */
export function planImages(scope, langs) {
	const pages = scope === "page" ? [state.currentTab].filter(Boolean) : Object.keys(state.mapPages);
	return pages.flatMap((key) => {
		const page = state.mapPages[key];
		const changed = scope === "changed" && new Set(changedItems(key).map((item) => `${item.kind} ${item.key}`));
		const items = categorize(key).placed
			.filter((item) => !changed || changed.has(`${item.kind} ${item.key}`))
			.map((item) => ({...item, data: itemsOf(page, item.kind)[item.key]}))
			.filter((item) => matchesSeason(item.data));
		return items.length ? langs.map((lang) => ({page: key, lang, items})) : [];
	});
}

export const countImages = (plan) => plan.reduce((sum, {items}) => sum + items.length, 0);

function makeCanvas(width, height) {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	return canvas;
}

/** Renvoie [{ name, blob }], ou null si on a arrêté. */
export async function renderImages(plan, {maxSide, quality, isCancelled, onProgress}) {
	const files = [];
	const total = countImages(plan);
	for (const {page: key, lang, items} of plan) {
		const page = state.mapPages[key];
		const [background, marker] = await Promise.all([fetchBackground(key, lang), loadMarkerImage(page)]);
		if (!background || !marker) {
			throw new Error(`« ${page.displayName} » n'a pas de ${background ? "repère" : `fond ${lang === "fr" ? "français" : "anglais"}`}.`);
		}
		const size = pageSize(page, lang);
		const scale = Math.min(1, maxSide / Math.max(size.width, size.height));
		const [width, height] = [Math.round(size.width * scale), Math.round(size.height * scale)];
		// Le fond est réduit une fois pour toutes les images de la carte.
		const base = makeCanvas(width, height);
		const baseContext = base.getContext("2d");
		baseContext.imageSmoothingQuality = "high";
		baseContext.drawImage(background, 0, 0, width, height);
		const canvas = makeCanvas(width, height);
		const context = canvas.getContext("2d");
		context.imageSmoothingQuality = "high";
		for (const item of items) {
			if (isCancelled()) {
				return null;
			}
			const box = markerBox(page, lang, item.data);
			context.drawImage(base, 0, 0);
			context.drawImage(marker, box.x * scale, box.y * scale, box.width * scale, box.height * scale);
			const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
			if (!blob) {
				throw new Error("Le navigateur n'a pas pu fabriquer l'image. Essaie une taille plus petite.");
			}
			files.push({name: `${lang}_${item.key}_map.jpg`, blob});
			onProgress(files.length, total);
		}
	}
	return files;
}
