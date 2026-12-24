/**
 * Les fonds de carte et les repères.
 * Un fond est cherché dans le dépôt des outils, puis sur le site ; sa version de saison passe en premier.
 */
import {state} from "./state.js";
import {PATHS, REPOSITORIES} from "./constants.js";
import {withSeasonSuffix} from "./utils.js";
import {rawUrl} from "./data.js";

export function loadImage(url) {
	return new Promise((resolve, reject) => {
		const image = new Image();
		image.crossOrigin = "anonymous";
		image.onload = () => resolve(image);
		image.onerror = () => reject(new Error(`Image illisible : ${url}`));
		image.src = url;
	});
}

async function firstImage(filenames) {
	for (const filename of filenames) {
		for (const url of [
			rawUrl(REPOSITORIES.tools, state.coordsBranch, `${PATHS.toolsResources}/${filename}`),
			rawUrl(REPOSITORIES.website, state.siteBranch, `${PATHS.websiteMaps}/${filename}`)
		]) {
			try {
				return await loadImage(url);
			}
			catch {
				// On essaie l'adresse suivante.
			}
		}
	}
	return null;
}

export const sameRatio = (declared, image) =>
	Math.abs(declared.width / declared.height - image.naturalWidth / image.naturalHeight) < 0.01;

/** Donne à la carte les dimensions de cette image, et recalcule le rapport entre les langues. */
export function adoptSize(page, lang, image) {
	Object.assign(page.backgrounds[lang], {width: image.naturalWidth, height: image.naturalHeight});
	const reference = page.backgrounds[page.coordSpace || "fr"]?.width;
	page.scaling = Object.fromEntries(Object.entries(page.backgrounds).map(([key, {width}]) => [key, reference ? width / reference : 1]));
}

/** L'image de fond, ou null s'il n'y en a pas. */
export function fetchBackground(pageKey, lang) {
	const cache = state.backgroundsCache;
	return (cache[pageKey] ??= {})[lang] ??= (async () => {
		const page = state.mapPages[pageKey];
		const filename = page.backgrounds?.[lang]?.filename;
		const seasonal = state.season === "normal" ? [] : [withSeasonSuffix(filename ?? "", state.season)];
		const image = filename ? await firstImage([...seasonal, filename]) : null;
		if (image && cache === state.backgroundsCache) {
			(state.backgrounds[pageKey] ??= {})[lang] = image;
			// Une carte tout juste créée ne connaît pas encore la taille de son fond.
			if (!state.originalMapPages[pageKey] && !Object.keys({...page.nodes, ...page.edges}).length) {
				adoptSize(page, lang, image);
			}
		}
		return image;
	})();
}

export async function loadMarkerImage(page) {
	const filename = page.marker?.image;
	if (filename && !state.markerImages[filename]) {
		state.markerImages[filename] = await firstImage([filename]);
	}
	return state.markerImages[filename] ?? null;
}
