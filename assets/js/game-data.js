"use strict";

/*
 * Les fichiers du jeu, lus sur GitHub par tous les outils.
 * L'API de GitHub n'accorde que 60 requêtes par heure à un visiteur : la liste des branches et celle des
 * fichiers sont gardées dix minutes. Le contenu vient de raw.githubusercontent.com, qui ne compte pas.
 */
window.GameData = (function () {
	const REPOSITORY = "Crownicles/Crownicles";
	const API = `https://api.github.com/repos/${REPOSITORY}`;
	const RAW = `https://raw.githubusercontent.com/${REPOSITORY}/refs/heads`;
	const KEPT_FOR = 10 * 60 * 1000;
	const AT_ONCE = 16;
	const PAGE_SIZE = 100;
	const pending = new Map();

	const encodePath = path => path.split("/").map(encodeURIComponent).join("/");

	/** Lit une fois, puis ressert la même réponse dix minutes, d'une page à l'autre. */
	function kept(key, read) {
		if (pending.has(key)) {
			return pending.get(key);
		}
		const promise = (async () => {
			try {
				const stored = JSON.parse(sessionStorage.getItem(key));
				if (stored && Date.now() - stored.at < KEPT_FOR) {
					return stored.value;
				}
			}
			catch {
				// Sans stockage, on relit.
			}
			const value = await read();
			try {
				sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), value }));
			}
			catch {
				// Stockage plein ou fermé : la réponse sert quand même à cette page.
			}
			return value;
		})();
		pending.set(key, promise);
		promise.catch(() => pending.delete(key));
		return promise;
	}

	/** fetch, avec une phrase lisible quand le réseau manque. */
	async function request(url) {
		try {
			return await fetch(url);
		}
		catch {
			throw new Error("GitHub est injoignable. Vérifie ta connexion, puis réessaie.");
		}
	}

	async function api(path) {
		const response = await request(`${API}/${path}`);
		if (response.ok) {
			return response.json();
		}
		if ((response.status === 403 || response.status === 429) && response.headers.get("x-ratelimit-remaining") === "0") {
			const reset = new Date(Number(response.headers.get("x-ratelimit-reset")) * 1000);
			const time = reset.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
			throw new Error(`GitHub limite le nombre de lectures. Réessaie après ${time}.`);
		}
		throw new Error(response.status === 404 ? "Branche introuvable sur GitHub." : `GitHub ne répond pas (erreur ${response.status}).`);
	}

	/** Le nom de toutes les branches du jeu, develop et master en tête. */
	function branches() {
		return kept("game-branches", async () => {
			const names = [];
			for (let page = 1; ; page++) {
				const list = await api(`branches?per_page=${PAGE_SIZE}&page=${page}`);
				names.push(...list.map(branch => branch.name));
				if (list.length < PAGE_SIZE) {
					break;
				}
			}
			const first = ["develop", "master"].filter(name => names.includes(name));
			return [...first, ...names.filter(name => !first.includes(name)).sort((a, b) => a.localeCompare(b))];
		});
	}

	/** Le chemin de tous les fichiers utiles d'une branche, en une seule requête. */
	function paths(branch) {
		return kept(`game-paths:${branch}`, async () => {
			const { tree } = await api(`git/trees/${encodeURIComponent(branch)}?recursive=1`);
			return tree
				.filter(entry => entry.type === "blob" && /^(Core\/resources|Core\/src|Lang|Lib\/src)\//.test(entry.path))
				.map(entry => entry.path);
		});
	}

	/** Les fichiers posés directement dans un dossier, dans l'ordre des numéros. */
	async function list(branch, folder, extension = ".json") {
		const prefix = `${folder.replace(/\/$/, "")}/`;
		return (await paths(branch))
			.filter(path => path.startsWith(prefix) && path.endsWith(extension) && !path.slice(prefix.length).includes("/"))
			.sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
	}

	async function read(branch, path) {
		const response = await request(`${RAW}/${encodePath(branch)}/${encodePath(path)}`);
		if (!response.ok) {
			throw new Error(response.status === 404
				? `« ${path} » n'existe pas sur la branche ${branch}.`
				: `Lecture de « ${path} » impossible (erreur ${response.status}).`);
		}
		return response;
	}

	const text = async (branch, path) => (await read(branch, path)).text();
	const json = async (branch, path) => (await read(branch, path)).json();

	/**
	 * Tous les JSON d'un dossier : [{ id, path, data }], où id est le nom du fichier sans extension.
	 * onProgress(lus, total) suit l'avancement.
	 */
	async function jsonFolder(branch, folder, onProgress) {
		const files = await list(branch, folder);
		const results = new Array(files.length);
		let next = 0;
		let done = 0;
		async function work() {
			while (next < files.length) {
				const index = next++;
				const path = files[index];
				results[index] = { id: path.split("/").pop().replace(/\.json$/, ""), path, data: await json(branch, path) };
				onProgress?.(++done, files.length);
			}
		}
		await Promise.all(Array.from({ length: Math.min(AT_ONCE, files.length) }, work));
		return results;
	}

	/**
	 * Remplit un <select> avec les branches et renvoie celle qui est choisie, sans attendre GitHub.
	 * « ?branch=… » dans l'adresse l'emporte sur la valeur par défaut, et suit le choix : le lien se partage.
	 */
	function branchPicker(select, { value = "develop", onChange } = {}) {
		const chosen = new URLSearchParams(location.search).get("branch") || value;
		const fill = names => {
			const current = select.value || chosen;
			select.replaceChildren(...new Set([...names, current]).values().map(name => new Option(name, name, false, name === current)));
		};
		select.replaceChildren();
		fill([...new Set([chosen, "develop", "master"])]);
		select.value = chosen;
		branches().then(fill).catch(() => {
			// La liste manque, mais les branches principales restent proposées.
		});
		select.addEventListener("change", () => {
			const url = new URL(location.href);
			url.searchParams.set("branch", select.value);
			history.replaceState(null, "", url);
			onChange?.(select.value);
		});
		return chosen;
	}

	return { branches, paths, list, text, json, jsonFolder, branchPicker };
})();
