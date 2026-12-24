/**
 * Le démarrage : les réglages gardés, les boutons, puis la première lecture.
 * L'organisation des modules est décrite dans CONTRIBUTING.md.
 */
import {state} from "./state.js";
import {$} from "./utils.js";
import {stageMessage, toast} from "./feedback.js";
import {DEFAULT_BRANCH, LS_KEYS} from "./constants.js";
import {forgetBackgrounds, loadGame, loadPositions} from "./data.js";
import {fitView, render, resizeCanvas, zoomBy} from "./canvas.js";
import {hasChanges} from "./changes.js";
import {redo, undo} from "./history.js";
import {wireCanvas, wireDrops} from "./interactions.js";
import {changeLang, createPage, openNewPage, selectPage, showBackground} from "./pages.js";
import {refresh, wirePanels} from "./panels.js";
import {wirePublish} from "./pr.js";
import {applySync, openSync} from "./sync.js";

let positionsLoaded = false;

/** Relit le jeu, et les positions si on les demande. */
async function load({positions = false} = {}) {
	stageMessage("Chargement des cartes…", "loading");
	try {
		if (positions || !positionsLoaded) {
			positionsLoaded = false;
			const [, isLatest] = await Promise.all([loadPositions(), loadGame()]);
			positionsLoaded = true;
			if (!isLatest) {
				return;
			}
		}
		else if (!await loadGame()) {
			return;
		}
	}
	catch (error) {
		// Une panne du réseau arrive en anglais (« Failed to fetch »).
		stageMessage(error instanceof TypeError ? "GitHub ne répond pas. Vérifie ta connexion." : error.message, "error");
		return;
	}
	const wanted = state.currentTab ?? localStorage.getItem(LS_KEYS.currentTab) ?? "main_continent";
	const {selected} = state;
	await selectPage(state.mapPages[wanted] ? wanted : Object.keys(state.mapPages)[0]);
	if (selected && !state.selected) {
		state.selected = selected;
		refresh();
	}
}

function wireSettings() {
	state.season = localStorage.getItem(LS_KEYS.season) ?? "normal";
	$("season").value = state.season;
	$("season").addEventListener("change", ({target}) => {
		state.season = target.value;
		localStorage.setItem(LS_KEYS.season, state.season);
		forgetBackgrounds();
		if (state.currentTab) {
			refresh();
			showBackground();
		}
	});

	const branchField = (id, storageKey, onChange) => {
		$(id).value = state[id] = localStorage.getItem(storageKey) || DEFAULT_BRANCH;
		$(id).addEventListener("change", () => {
			const branch = $(id).value.trim() || DEFAULT_BRANCH;
			if (!onChange(branch)) {
				$(id).value = state[id];
				return;
			}
			$(id).value = state[id] = branch;
			localStorage.setItem(storageKey, branch);
		});
	};
	branchField("coordsBranch", LS_KEYS.coordsBranch, () => {
		if (hasChanges() && !confirm("Changer de branche relit les cartes et abandonne tes changements. Continuer ?")) {
			return false;
		}
		setTimeout(() => {
			$("publishDialog").close();
			load({positions: true});
		});
		return true;
	});
	branchField("siteBranch", LS_KEYS.siteBranch, () => {
		forgetBackgrounds();
		setTimeout(() => state.currentTab && showBackground());
		return true;
	});

	document.querySelectorAll("[name=\"mode\"]").forEach((input) => input.addEventListener("change", () => {
		state.mode = input.value;
		document.body.classList.toggle("editing", state.mode === "editor");
		$("editActions").hidden = state.mode !== "editor";
		refresh();
	}));
	document.querySelectorAll("[name=\"lang\"]").forEach((input) => input.addEventListener("change", () => changeLang(input.value)));
	["showLabels", "showPaths"].forEach((id) => $(id).addEventListener("change", ({target}) => {
		state[id] = target.checked;
		render();
	}));
}

function boot() {
	wireSettings();
	wirePanels();
	wireCanvas();
	wireDrops();
	wirePublish({reload: () => {
		state.selected = null;
		load({positions: true}).then(() => toast("Tes changements sont abandonnés."));
	}});

	$("mapSelect").addEventListener("change", ({target}) => selectPage(target.value));
	$("retry").addEventListener("click", () => load());
	$("undoBtn").addEventListener("click", undo);
	$("redoBtn").addEventListener("click", redo);
	$("zoomIn").addEventListener("click", () => zoomBy(1.4));
	$("zoomOut").addEventListener("click", () => zoomBy(1 / 1.4));
	$("zoomFit").addEventListener("click", fitView);
	$("newPageOpen").addEventListener("click", openNewPage);
	$("newPageForm").addEventListener("submit", createPage);
	$("syncOpen").addEventListener("click", openSync);
	$("syncApply").addEventListener("click", applySync);
	document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));

	new ResizeObserver(resizeCanvas).observe($("canvasWrapper"));
	window.addEventListener("themechange", render);
	window.addEventListener("beforeunload", (event) => {
		if (hasChanges()) {
			event.preventDefault();
		}
	});

	GameData.branchPicker($("gameBranch"), {value: DEFAULT_BRANCH, onChange: () => load()});
	load();
}

boot();
