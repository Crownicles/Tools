/**
 * Les cartes : le choix de celle qui est ouverte, et la création d'une nouvelle.
 */
import {state} from "./state.js";
import {$, plural} from "./utils.js";
import {stageMessage, toast} from "./feedback.js";
import {fetchBackground, loadMarkerImage} from "./images.js";
import {fitView, pageSize, render, rescaleView} from "./canvas.js";
import {categorize, needsImage} from "./categorize.js";
import {refresh} from "./panels.js";
import {DEFAULT_MARKER, LS_KEYS} from "./constants.js";

export function fillPageSelect() {
	const select = $("mapSelect");
	select.replaceChildren(...Object.entries(state.mapPages).map(([key, page]) => {
		const missing = categorize(key).missing.length;
		return new Option(missing ? `${page.displayName} (${missing} à placer)` : page.displayName, key, false, key === state.currentTab);
	}));
	select.disabled = false;
}

/** Charge le fond et le repère de la carte ouverte. L'ancienne demande s'efface si on change entre-temps. */
export async function showBackground() {
	const {currentTab: key, lang, season} = state;
	const page = state.mapPages[key];
	if (!state.backgrounds[key]?.[lang]) {
		stageMessage("Chargement du fond…", "loading");
	}
	const width = pageSize(page, lang).width;
	const [image] = await Promise.all([fetchBackground(key, lang), loadMarkerImage(page)]);
	if (key !== state.currentTab || lang !== state.lang || season !== state.season) {
		return;
	}
	stageMessage(image ? "" : "Cette carte n'a pas encore de fond. En mode Modifier, dépose une image JPEG ici.");
	if (width !== pageSize(page, lang).width) {
		fitView();
	}
	render();
}

export function selectPage(key) {
	state.currentTab = key;
	state.selected = null;
	state.hovered = null;
	localStorage.setItem(LS_KEYS.currentTab, key);
	$("mapSelect").value = key;
	const {missing} = categorize(key);
	state.list = missing.length ? "missing" : "placed";
	$("listSearch").value = "";
	refresh();
	fitView();
	return showBackground();
}

export function changeLang(lang) {
	const page = state.mapPages[state.currentTab];
	const previous = page && pageSize(page, state.lang).width;
	state.lang = lang;
	if (page) {
		rescaleView(previous);
		refresh();
		showBackground();
	}
}

export function addPage({key, displayName, includeAttributes, idRange}) {
	state.mapPages[key] = {
		mapPage: key,
		displayName,
		includeAttributes,
		...(idRange ? {idRange} : {}),
		backgrounds: {
			fr: {filename: `${key}_fr.jpg`, width: 4096, height: 2744},
			en: {filename: `${key}_en.jpg`, width: 4096, height: 2744}
		},
		marker: structuredClone(DEFAULT_MARKER),
		coordSpace: "fr",
		scaling: {fr: 1, en: 1},
		nodes: {},
		edges: {}
	};
}

/** Les groupes de lieux du jeu, avec de quoi les reconnaître. */
function drawAttributes() {
	const groups = Object.groupBy(
		Object.entries(state.locations).filter(([, info]) => needsImage(info)),
		([, info]) => info.attribute
	);
	$("npAttrs").innerHTML = Object.entries(groups).map(([attribute, places]) => {
		const examples = places.slice(0, 2).map(([id]) => state.placeNames[id]).filter(Boolean).join(", ");
		return `<label class="tool-check">
			<input type="checkbox" value="${Tools.escape(attribute)}">
			<span><code>${Tools.escape(attribute)}</code> <span class="hint">${plural(places.length, "lieu", "lieux")} : ${Tools.escape(examples)}${places.length > 2 ? "…" : ""}</span></span>
		</label>`;
	}).join("");
}

export function openNewPage() {
	$("newPageForm").reset();
	Tools.message($("npMessage"), "");
	drawAttributes();
	$("newPageDialog").showModal();
}

export function createPage(event) {
	event.preventDefault();
	const key = $("npFilename").value.trim();
	const attributes = [...$("npAttrs").querySelectorAll(":checked")].map((input) => input.value);
	const [min, max] = [$("npMin").value, $("npMax").value];
	const problem = state.mapPages[key] ? "Une carte porte déjà ce nom de fichier."
		: !attributes.length ? "Choisis au moins un groupe de lieux."
		: Boolean(min) !== Boolean(max) ? "Remplis les deux numéros, ou aucun."
		: min && Number(min) > Number(max) ? "Le premier numéro doit être le plus petit."
		: "";
	Tools.message($("npMessage"), problem, "error");
	if (problem) {
		return;
	}
	const displayName = $("npDisplay").value.trim();
	addPage({
		key,
		displayName,
		includeAttributes: attributes,
		idRange: min ? {min: Number(min), max: Number(max)} : undefined
	});
	$("newPageDialog").close();
	fillPageSelect();
	selectPage(key);
	toast(`Carte « ${displayName} » créée. Il reste à déposer son fond.`, "success");
}
