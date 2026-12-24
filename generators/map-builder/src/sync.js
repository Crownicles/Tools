/**
 * Les lieux du jeu qu'aucune carte ne montre, et ce qu'on peut en faire :
 *  - un groupe de lieux inconnu, ou un bloc de cent numéros à part : une nouvelle carte ;
 *  - un numéro juste à côté d'une carte existante : étendre cette carte.
 */
import {state} from "./state.js";
import {$, plural} from "./utils.js";
import {toast} from "./feedback.js";
import {locationMatchesPage, needsImage} from "./categorize.js";
import {addPage, selectPage} from "./pages.js";
import {refresh} from "./panels.js";

const block = (id) => Math.floor(id / 100) * 100;

export function proposals() {
	const pages = Object.entries(state.mapPages);
	const found = new Map();
	const add = (key, proposal, id) => {
		if (!found.has(key)) {
			found.set(key, {...proposal, ids: []});
		}
		found.get(key).ids.push(id);
	};
	Object.entries(state.locations).forEach(([key, info]) => {
		if (!needsImage(info) || pages.some(([, page]) => locationMatchesPage(key, info, page))) {
			return;
		}
		const id = Number(key);
		const {attribute} = info;
		const sharing = pages.filter(([, page]) => page.includeAttributes?.includes(attribute));
		if (!sharing.length) {
			add(attribute, {attribute, name: attribute}, id);
			return;
		}
		const neighbour = sharing.find(([, {idRange}]) => idRange && (id === idRange.min - 1 || id === idRange.max + 1));
		if (neighbour) {
			add(`+${neighbour[0]}`, {extends: neighbour[0]}, id);
			return;
		}
		add(`${attribute}@${block(id)}`, {attribute, name: `island_${block(id)}`, block: block(id)}, id);
	});
	return [...found.values()];
}

export function openSync() {
	Tools.message($("syncMessage"), "");
	$("syncList").innerHTML = proposals().map((proposal, index) => {
		const names = proposal.ids.map((id) => state.placeNames[id] ?? `Lieu ${id}`);
		const what = proposal.extends
			? `Ajouter à « ${state.mapPages[proposal.extends].displayName} »`
			: "Créer une carte";
		return `<li>
			<label class="tool-check"><input type="checkbox" data-index="${index}" checked>
				<span>${Tools.escape(what)} <span class="hint">${plural(names.length, "lieu", "lieux")} : ${Tools.escape(names.slice(0, 5).join(", "))}${names.length > 5 ? "…" : ""}</span></span>
			</label>
			${proposal.extends ? "" : `<div class="tool-field"><label for="syncName${index}">Nom du fichier</label><input id="syncName${index}" type="text" value="${Tools.escape(proposal.name)}"></div>`}
		</li>`;
	}).join("");
	$("syncDialog").showModal();
}

export function applySync() {
	const all = proposals();
	const chosen = [...$("syncList").querySelectorAll(":checked")]
		.map(({dataset}) => ({...all[dataset.index], name: $(`syncName${dataset.index}`)?.value.trim()}));
	const names = chosen.filter((proposal) => !proposal.extends).map((proposal) => proposal.name);
	const problem = !chosen.length ? "Coche au moins une ligne."
		: names.some((name) => !/^[a-z0-9_]+$/.test(name)) ? "Un nom de fichier ne contient que des minuscules, des chiffres et _."
		: names.some((name, index) => state.mapPages[name] || names.indexOf(name) !== index) ? "Deux cartes ne peuvent pas porter le même nom de fichier."
		: "";
	Tools.message($("syncMessage"), problem, "error");
	if (problem) {
		return;
	}
	chosen.forEach((proposal) => {
		if (proposal.extends) {
			const {idRange} = state.mapPages[proposal.extends];
			idRange.min = Math.min(idRange.min, ...proposal.ids);
			idRange.max = Math.max(idRange.max, ...proposal.ids);
			return;
		}
		const lowest = proposal.block ?? block(Math.min(...proposal.ids));
		// Les îles partagent leurs groupes de lieux : c'est le bloc de numéros qui les sépare.
		const isIsland = proposal.block !== undefined || Math.min(...proposal.ids) >= 1000;
		addPage({
			key: proposal.name,
			displayName: proposal.name.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase()),
			includeAttributes: [proposal.attribute],
			idRange: isIsland ? {min: lowest, max: Math.max(lowest + 99, ...proposal.ids)} : undefined
		});
	});
	$("syncDialog").close();
	if (names.length) {
		selectPage(names[0]);
	}
	else {
		refresh();
	}
	toast("C'est ajouté. Rien n'est publié pour l'instant.", "success");
}
