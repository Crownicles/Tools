/**
 * La colonne de droite : la sélection, les listes et les réglages de la carte.
 */
import {state} from "./state.js";
import {$, edgeEnds, formatNumber, itemName, itemsOf} from "./utils.js";
import {categorize} from "./categorize.js";
import {positionAtCenter, render, reveal} from "./canvas.js";
import {pushUndo, stack} from "./history.js";
import {changedItems, changedPages} from "./changes.js";
import {fillPageSelect, selectPage} from "./pages.js";
import {proposals} from "./sync.js";
import {SEASONS} from "./constants.js";

const LISTS = {
	missing: {label: "À placer", empty: "Tout est placé sur cette carte."},
	placed: {label: "Placés", empty: "Rien n'est encore placé."},
	extra: {label: "En trop", empty: "Rien en trop : le jeu se sert de tout."}
};

const currentPage = () => state.mapPages[state.currentTab];
const isEditing = () => state.mode === "editor";

/** À appeler après chaque changement : tout ce qui en dépend se remet à jour. */
export function refresh() {
	if (!currentPage()) {
		return;
	}
	state.categories = categorize(state.currentTab);
	refreshLists();
	refreshInspector();
	refreshPageInfo();
	refreshActions();
	fillPageSelect();
	render();
}

function refreshActions() {
	$("undoBtn").disabled = !stack().undo.length;
	$("redoBtn").disabled = !stack().redo.length;
	$("editActions").hidden = !isEditing();
	const uncovered = proposals().length;
	$("syncOpen").hidden = !uncovered;
	$("syncOpen").textContent = `Lieux sans carte (${uncovered})`;
	const changes = changedPages().length;
	$("publishOpen").textContent = changes ? `Publier (${changes})` : "Publier";
}

export function select(item, {show = false} = {}) {
	state.selected = item && {kind: item.kind, key: item.key};
	refreshInspector();
	markSelectedRow();
	if (item && show) {
		reveal(item);
	}
	render();
}

/* ---------- Les listes ---------- */

function refreshLists() {
	$("listTabs").innerHTML = Object.entries(LISTS).map(([name, {label}]) => `
		<button type="button" data-list="${name}" class="${name === state.list ? "active" : ""}" aria-pressed="${name === state.list}">${label} ${formatNumber(state.categories[name].length)}</button>`).join("");

	const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
	const search = plain($("listSearch").value.trim());
	const matches = (item) => plain(`${itemName(item)} ${item.key}`).includes(search);
	const items = state.categories[state.list].filter(matches);
	const elsewhere = state.list === "missing" ? state.categories.elsewhere.filter(matches) : [];
	const draggable = isEditing() && state.list === "missing";
	const row = (item) => `
		<li>
			<button type="button" data-kind="${item.kind}" data-key="${Tools.escape(item.key)}" ${draggable && !item.page ? "draggable=\"true\"" : ""}>
				<span class="place-kind place-kind--${item.kind}" title="${item.kind === "node" ? "Lieu" : "Chemin"}"></span>
				<span class="place-name">${Tools.escape(itemName(item))}</span>
				<span class="place-id">${Tools.escape(item.key)}</span>
			</button>
		</li>`;
	const empty = search ? "Aucun résultat pour cette recherche." : LISTS[state.list].empty;
	$("placeList").innerHTML = (items.length ? items.map(row).join("") : `<li class="hint">${empty}</li>`)
		+ (draggable && items.length ? "<li class=\"hint\">Glisse un élément sur la carte, ou choisis-le puis « Placer au centre ».</li>" : "")
		+ (elsewhere.length ? `<li class="place-group">Déjà placés sur une autre carte</li>${elsewhere.map(row).join("")}` : "");
	markSelectedRow();
}

function markSelectedRow() {
	$("placeList").querySelectorAll("button").forEach((button) => {
		const selected = state.selected?.kind === button.dataset.kind && state.selected.key === button.dataset.key;
		button.setAttribute("aria-current", selected);
		if (selected) {
			const list = $("placeList");
			const top = button.offsetTop - list.offsetTop;
			if (top < list.scrollTop || top + button.offsetHeight > list.scrollTop + list.clientHeight) {
				list.scrollTop = top - list.clientHeight / 2;
			}
		}
	});
}

/* ---------- La sélection ---------- */

/** Place un élément, ou le déplace s'il y est déjà. */
export function place({kind, key}, position) {
	pushUndo();
	const page = currentPage();
	const items = kind === "node" ? page.nodes ??= {} : page.edges ??= {};
	const [startMap, endMap] = edgeEnds(key);
	items[key] = {...(kind === "edge" ? {startMap, endMap} : {}), ...items[key], ...position};
	state.selected = {kind, key};
	refresh();
}

export function removeSelected() {
	const {kind, key} = state.selected ?? {};
	if (!isEditing() || !itemsOf(currentPage(), kind)?.[key]) {
		return;
	}
	pushUndo();
	delete itemsOf(currentPage(), kind)[key];
	state.selected = null;
	refresh();
}

const positionFields = ({x, y, seasons = []}) => `
	<div class="fields">
		<div class="tool-field"><label for="inspX">Depuis la gauche (px)</label><input id="inspX" type="number" step="1" value="${Tools.escape(x)}"></div>
		<div class="tool-field"><label for="inspY">Depuis le haut (px)</label><input id="inspY" type="number" step="1" value="${Tools.escape(y)}"></div>
	</div>
	<fieldset>
		<legend>Visible seulement à (rien : toute l'année)</legend>
		${Object.entries(SEASONS).map(([season, name]) => `<label class="tool-check"><input type="checkbox" value="${season}" ${seasons.includes(season) ? "checked" : ""}> ${name}</label>`).join("")}
	</fieldset>`;

const positionText = ({x, y, seasons = []}) => `
	<dl class="facts">
		<dt>Position</dt><dd>${formatNumber(x)} px de la gauche, ${formatNumber(y)} px du haut</dd>
		${seasons.length ? `<dt>Visible à</dt><dd>${Tools.escape(seasons.map((season) => SEASONS[season] ?? season).join(", "))}</dd>` : ""}
	</dl>`;

function refreshInspector() {
	const element = $("inspector");
	const {selected} = state;
	const data = selected && itemsOf(currentPage(), selected.kind)?.[selected.key];
	if (!selected) {
		element.innerHTML = `<p class="hint">${isEditing()
			? "Choisis un repère pour régler sa position, ou fais-le glisser."
			: "Choisis un lieu sur la carte ou dans la liste. Pour déplacer les repères, passe en mode Modifier."}</p>`;
		return;
	}

	const isExtra = state.categories.extra.some((item) => item.kind === selected.kind && item.key === selected.key);
	const other = state.categories.elsewhere.find((item) => item.kind === selected.kind && item.key === selected.key);
	const isChanged = changedItems(state.currentTab).some((item) => item.kind === selected.kind && item.key === selected.key);
	element.innerHTML = `
		<h2>${Tools.escape(itemName(selected))}</h2>
		<p class="badges">
			<span class="tool-badge">${selected.kind === "node" ? "Lieu" : "Chemin"} ${Tools.escape(selected.key)}</span>
			${isChanged ? "<span class=\"tool-badge tool-badge--gold\">Modifié</span>" : ""}
			${isExtra ? "<span class=\"tool-badge tool-badge--red\">En trop</span>" : ""}
			${data ? "" : `<span class="tool-badge">${other ? "Sur une autre carte" : "Pas encore placé"}</span>`}
		</p>
		${isExtra ? `<p class="hint">Le jeu n'a pas besoin de ce ${selected.kind === "node" ? "lieu" : "chemin"} sur cette carte. Tu peux le retirer.</p>` : ""}
		${data ? (isEditing() ? positionFields(data) : positionText(data)) : ""}
		<div class="actions">
			${other ? "<button class=\"tool-button tool-button--secondary tool-button--small\" type=\"button\" data-action=\"open\">Ouvrir sa carte</button>" : ""}
			${isEditing() ? `<button class="tool-button ${data || other ? "tool-button--secondary" : ""} tool-button--small" type="button" data-action="center">${data ? "Mettre au centre" : "Placer au centre"}</button>` : ""}
			${isEditing() && data ? "<button class=\"tool-button tool-button--secondary tool-button--small\" type=\"button\" data-action=\"remove\">Retirer</button>" : ""}
			<button class="tool-button tool-button--secondary tool-button--small" type="button" data-action="copy">Copier le numéro</button>
		</div>`;
}

function wireInspector() {
	$("inspector").addEventListener("click", ({target}) => {
		const button = target.closest("[data-action]");
		const {selected} = state;
		switch (button?.dataset.action) {
			case "open": {
				const {page} = state.categories.elsewhere.find((item) => item.kind === selected.kind && item.key === selected.key);
				selectPage(page);
				select(selected, {show: true});
				break;
			}
			case "center":
				place(selected, positionAtCenter());
				break;
			case "remove":
				removeSelected();
				break;
			case "copy":
				Tools.copy(selected.key, button);
				break;
		}
	});
	$("inspector").addEventListener("change", ({target}) => {
		const {selected} = state;
		const data = itemsOf(currentPage(), selected.kind)[selected.key];
		if (target.type === "checkbox") {
			const known = new Set(Object.keys(SEASONS));
			const seasons = [
				...(data.seasons ?? []).filter((season) => !known.has(season)),
				...[...$("inspector").querySelectorAll("fieldset :checked")].map((input) => input.value)
			];
			pushUndo();
			if (seasons.length) {
				data.seasons = seasons;
			}
			else {
				delete data.seasons;
			}
			refresh();
			return;
		}
		// Un champ vidé reprend sa valeur.
		const read = (id, previous) => ($(id).value === "" ? previous : Math.round($(id).valueAsNumber));
		place(selected, {x: read("inspX", data.x), y: read("inspY", data.y)});
	});
}

/* ---------- La carte ---------- */

function refreshPageInfo() {
	const page = currentPage();
	const {filename, width, height} = page.backgrounds?.[state.lang] ?? {};
	const facts = {
		"Fichier": `${state.currentTab}.json`,
		"Groupes de lieux": (page.includeAttributes ?? []).join(", ") || "tous",
		...(page.idRange ? {"Numéros": `de ${page.idRange.min} à ${page.idRange.max}`} : {}),
		"Fond": filename ? `${filename}, ${formatNumber(width)} × ${formatNumber(height)} px` : "aucun",
		"Repère": page.marker?.image ?? "aucun"
	};
	$("pageInfo").innerHTML = Object.entries(facts).map(([name, value]) => `<dt>${name}</dt><dd>${Tools.escape(value)}</dd>`).join("");
	$("backgroundField").hidden = !isEditing();
	$("backgroundLabel").textContent = `Changer le fond ${state.lang === "fr" ? "français" : "anglais"} (JPEG)`;
}

export function wirePanels() {
	$("listTabs").addEventListener("click", ({target}) => {
		const button = target.closest("[data-list]");
		if (button) {
			state.list = button.dataset.list;
			refreshLists();
			$("listTabs").querySelector(".active").focus();
		}
	});
	$("listSearch").addEventListener("input", refreshLists);
	$("placeList").addEventListener("click", ({target}) => {
		const button = target.closest("button");
		if (button) {
			select(button.dataset, {show: true});
		}
	});
	$("placeList").addEventListener("dragstart", (event) => {
		const {kind, key} = event.target.dataset;
		event.dataTransfer.setData("application/x-crownicles-place", JSON.stringify({kind, key}));
		event.dataTransfer.effectAllowed = "copy";
	});
	wireInspector();
}
