/**
 * La fenêtre « Publier » : les positions et les fonds, les images du site, le token.
 */
import {state} from "./state.js";
import {$, formatNumber, plural, serializeMapPage} from "./utils.js";
import {publishMessage} from "./feedback.js";
import {openPullRequest} from "./github.js";
import {changedItems, changedPages, hasChanges} from "./changes.js";
import {countImages, planImages, renderImages} from "./render-pipeline.js";
import {createZip} from "./zip.js";
import {LS_KEYS, PATHS, REPOSITORIES} from "./constants.js";

let busy = false;
let cancelled = false;

const jsonBlob = (text) => new Blob([text], {type: "application/json"});
const today = () => new Date().toLocaleDateString("sv-SE");

/** Les fonds déposés, avec leur nom de fichier. */
const pendingFiles = () => Object.entries(state.pendingBackgrounds).flatMap(([key, langs]) =>
	Object.entries(langs).map(([lang, {file}]) => ({name: state.mapPages[key].backgrounds[lang].filename, blob: file})));

function openPublish() {
	publishMessage("");
	$("dryRunLog").hidden = true;
	refreshPublish();
	$("publishDialog").showModal();
}

function refreshPublish() {
	const pages = changedPages();
	const backgrounds = pendingFiles();
	$("changeList").innerHTML = [
		...pages.map(({key, isNew}) => {
			const count = changedItems(key).length;
			const detail = isNew ? "nouvelle carte" : count ? plural(count, "position changée", "positions changées") : "réglages changés";
			return `<li><strong>${Tools.escape(state.mapPages[key].displayName)}</strong> <span class="hint">${detail}</span></li>`;
		}),
		...backgrounds.map(({name}) => `<li><strong>${Tools.escape(name)}</strong> <span class="hint">nouveau fond, ajouté aussi au site</span></li>`)
	].join("") || "<li class=\"hint\">Aucun changement pour l'instant.</li>";
	$("positionsPr").disabled = busy || !hasChanges();
	$("resetChanges").disabled = busy || !hasChanges();
	$("exportBtn").disabled = busy;
	refreshRenderCount();
	refreshToken();
}

function refreshToken() {
	$("patState").textContent = state.pat ? "token présent" : "token absent";
	$("patState").className = `tool-badge ${state.pat ? "tool-badge--green" : ""}`;
}

/** Vrai si on peut envoyer ; sinon, montre où coller le token. */
function canPush() {
	if (state.pat || state.dryRun) {
		return true;
	}
	publishMessage("Il faut d'abord un token GitHub, ou cocher l'essai à blanc.", "error");
	$("accessDetails").open = true;
	$("pat").focus();
	return false;
}

/** Une seule tâche à la fois, et ses erreurs en clair. */
async function run(task) {
	if (busy) {
		return;
	}
	busy = true;
	cancelled = false;
	$("dryRunLog").textContent = "";
	$("dryRunLog").hidden = true;
	refreshPublish();
	try {
		await task();
	}
	catch (error) {
		publishMessage(error.message, "error");
	}
	finally {
		busy = false;
		$("renderProgress").hidden = true;
		$("renderCancel").hidden = true;
		refreshPublish();
	}
}

function succeed(links) {
	if (state.dryRun) {
		publishMessage("Essai à blanc terminé : rien n'a été envoyé. Voici ce qui serait parti.", "success");
		return;
	}
	publishMessage(links.length > 1 ? "Les pull requests sont ouvertes :" : "La pull request est ouverte :", "success", links);
}

function pushPositions() {
	if (!canPush()) {
		return;
	}
	run(async () => {
		publishMessage("Envoi à GitHub…", "loading");
		const onProgress = (done, total) => publishMessage(`Envoi à GitHub : ${done} sur ${total}…`, "loading");
		const pages = changedPages();
		const backgrounds = pendingFiles();
		const files = [
			...pages.map(({key}) => ({path: `${PATHS.mapCoords}/${key}.json`, blob: jsonBlob(serializeMapPage(state.mapPages[key]))})),
			...backgrounds.map(({name, blob}) => ({path: `${PATHS.toolsResources}/${name}`, blob}))
		];
		const added = pages.filter(({isNew}) => isNew).map(({key}) => `${key}.json`);
		if (added.length) {
			// Les autres outils trouvent les cartes par ce fichier.
			const manifest = [...new Set([...state.manifest, ...added])].sort();
			files.push({path: `${PATHS.mapCoords}/_manifest.json`, blob: jsonBlob(`${JSON.stringify(manifest, null, 2)}\n`)});
		}
		const listed = (paths) => paths.map((path) => `- \`${path}\``).join("\n");
		const links = [await openPullRequest(REPOSITORIES.tools, state.coordsBranch, {
			title: "Mise à jour des cartes",
			body: `Positions réglées dans l'éditeur de carte.\n\n${listed(files.map(({path}) => path))}`,
			files,
			onProgress
		})];
		if (backgrounds.length) {
			const siteFiles = backgrounds.map(({name, blob}) => ({path: `${PATHS.websiteMaps}/${name}`, blob}));
			try {
				links.push(await openPullRequest(REPOSITORIES.website, state.siteBranch, {
					title: "Nouveaux fonds de carte",
					body: `Fonds déposés dans l'éditeur de carte.\n\n${listed(siteFiles.map(({path}) => path))}`,
					files: siteFiles,
					onProgress
				}));
			}
			catch (error) {
				publishMessage(`Les positions sont envoyées, mais pas les fonds du site. ${error.message}`, "error", links);
				return;
			}
		}
		succeed(links);
	});
}

function exportPositions() {
	run(async () => {
		const files = Object.entries(state.mapPages).map(([key, page]) => ({name: `mapCoords/${key}.json`, blob: jsonBlob(serializeMapPage(page))}));
		files.push(...pendingFiles().map(({name, blob}) => ({name: `Ressources/${name}`, blob})));
		Tools.download(`cartes-${today()}.zip`, await createZip(files));
		publishMessage(`${plural(files.length, "fichier", "fichiers")} dans le ZIP.`, "success");
	});
}

/* ---------- Les images ---------- */

const currentPlan = () => planImages($("renderScope").value, $("renderLangs").value.split(","));

function refreshRenderCount() {
	const count = countImages(currentPlan());
	$("renderCount").textContent = count ? plural(count, "image", "images") : "Aucune image à faire";
	$("renderZip").disabled = busy || !count;
	$("renderPr").disabled = busy || !count;
}

function makeImages(then) {
	run(async () => {
		const maxSide = $("renderMaxDim").valueAsNumber;
		if (!(maxSide >= 256 && maxSide <= 8192)) {
			throw new Error("Le grand côté doit être entre 256 et 8 192 pixels.");
		}
		const progress = $("renderProgress");
		progress.hidden = false;
		progress.value = 0;
		$("renderCancel").hidden = false;
		publishMessage("Lecture des fonds…", "loading");
		const files = await renderImages(currentPlan(), {
			maxSide,
			quality: $("renderQuality").valueAsNumber,
			isCancelled: () => cancelled,
			onProgress(done, total) {
				progress.value = done / total;
				publishMessage(`Image ${formatNumber(done)} sur ${formatNumber(total)}…`, "loading");
			}
		});
		$("renderCancel").hidden = true;
		if (!files) {
			publishMessage("Arrêté : rien n'a été enregistré.");
			return;
		}
		await then(files);
	});
}

async function downloadImages(files) {
	const zip = await createZip(files.map(({name, blob}) => ({name: `mapsCursed/${name}`, blob})));
	Tools.download(`mapsCursed-${today()}.zip`, zip);
	const megabytes = (zip.size / 1e6).toLocaleString("fr-FR", {maximumFractionDigits: 1});
	publishMessage(`${plural(files.length, "image", "images")} dans le ZIP, ${megabytes} Mo.`, "success");
}

async function pushImages(files) {
	succeed([await openPullRequest(REPOSITORIES.website, state.siteBranch, {
		title: "Mise à jour des images de carte",
		body: `${plural(files.length, "image faite", "images faites")} avec l'éditeur de carte.`,
		files: files.map(({name, blob}) => ({path: `${PATHS.websiteMapsCursed}/${name}`, blob})),
		onProgress: (done, total) => publishMessage(`Envoi à GitHub : ${done} sur ${total}…`, "loading")
	})]);
}

export function wirePublish({reload}) {
	$("publishOpen").addEventListener("click", openPublish);
	$("publishTabs").addEventListener("click", ({target}) => {
		if (!target.dataset.panel) {
			return;
		}
		$("publishTabs").querySelectorAll("button").forEach((button) => {
			const active = button === target;
			button.classList.toggle("active", active);
			button.setAttribute("aria-pressed", active);
			$(button.dataset.panel).hidden = !active;
		});
		if (!busy) {
			publishMessage("");
			$("dryRunLog").hidden = true;
		}
	});
	$("positionsPr").addEventListener("click", pushPositions);
	$("exportBtn").addEventListener("click", exportPositions);
	$("resetChanges").addEventListener("click", () => {
		if (confirm("Abandonner tous tes changements et relire les cartes ?")) {
			$("publishDialog").close();
			reload();
		}
	});

	["renderScope", "renderLangs"].forEach((id) => $(id).addEventListener("change", refreshRenderCount));
	$("renderQuality").addEventListener("input", ({target}) => {
		$("qualityLabel").textContent = `${Math.round(target.valueAsNumber * 100)} %`;
	});
	$("renderZip").addEventListener("click", () => makeImages(downloadImages));
	$("renderPr").addEventListener("click", () => canPush() && makeImages(pushImages));
	$("renderCancel").addEventListener("click", () => {
		cancelled = true;
	});

	// Le token vaut dès qu'il est collé ; il n'est gardé que si on l'enregistre.
	$("pat").value = state.pat = localStorage.getItem(LS_KEYS.pat) ?? "";
	$("pat").addEventListener("input", () => {
		state.pat = $("pat").value.trim();
		refreshToken();
	});
	$("savePat").addEventListener("click", () => {
		if (state.pat) {
			localStorage.setItem(LS_KEYS.pat, state.pat);
			publishMessage("Token gardé dans ce navigateur.", "success");
		}
		else {
			publishMessage("Colle d'abord un token.", "error");
		}
	});
	$("clearPat").addEventListener("click", () => {
		$("pat").value = state.pat = "";
		localStorage.removeItem(LS_KEYS.pat);
		refreshToken();
		publishMessage("Token oublié.");
	});
	$("dryRun").addEventListener("change", ({target}) => {
		state.dryRun = target.checked;
	});
}
