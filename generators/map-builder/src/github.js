/**
 * Les écritures sur GitHub : une branche, des fichiers, une pull request.
 * En essai à blanc, rien ne part : les appels sont écrits dans le journal.
 */
import {state} from "./state.js";
import {blobToB64} from "./utils.js";
import {logDryRun} from "./feedback.js";

const API = "https://api.github.com";
const encodePath = (path) => path.split("/").map(encodeURIComponent).join("/");

async function call(method, path, body) {
	return fetch(`${API}${path}`, {
		method,
		cache: "no-store",
		headers: {
			Accept: "application/vnd.github+json",
			Authorization: `Bearer ${state.pat}`,
			...(body ? {"Content-Type": "application/json"} : {})
		},
		body: body && JSON.stringify(body)
	});
}

class PullRequest {
	constructor(repository, base) {
		this.repository = repository;
		this.base = base;
		this.branch = `map-update-${new Date().toISOString().replace(/[:.]/g, "-")}`;
	}

	async request(method, path, body) {
		if (state.dryRun) {
			logDryRun(method, `${API}/repos/${this.repository}${path}`, body);
			return {object: {sha: "0".repeat(40)}, html_url: `https://github.com/${this.repository}/pulls`};
		}
		const response = await call(method, `/repos/${this.repository}${path}`, body);
		if (response.ok) {
			return response.json();
		}
		if (response.status === 404 && method === "GET") {
			throw new Error(`Branche « ${this.base} » introuvable sur ${this.repository}.`);
		}
		if (response.status === 403 || response.status === 404) {
			throw new Error(`Ce token n'a pas le droit d'écrire sur ${this.repository}.`);
		}
		const details = await response.json().catch(() => ({}));
		throw new Error(`GitHub a refusé l'envoi (erreur ${response.status}${details.message ? `, ${details.message}` : ""}).`);
	}

	async checkToken() {
		if (state.dryRun) {
			return;
		}
		const response = await call("GET", "/user");
		if (!response.ok) {
			throw new Error("GitHub refuse ce token : il est invalide ou expiré.");
		}
	}

	/** L'empreinte du fichier à remplacer, ou rien s'il est nouveau. */
	async existingSha(path) {
		if (state.dryRun) {
			return undefined;
		}
		const response = await call("GET", `/repos/${this.repository}/contents/${encodePath(path)}?ref=${encodeURIComponent(this.base)}`);
		if (response.status === 404) {
			return undefined;
		}
		if (!response.ok) {
			throw new Error(`Lecture de ${path} impossible (erreur ${response.status}).`);
		}
		return (await response.json()).sha;
	}

	async open({title, body, files, onProgress}) {
		await this.checkToken();
		const {object} = await this.request("GET", `/git/ref/heads/${encodePath(this.base)}`);
		await this.request("POST", "/git/refs", {ref: `refs/heads/${this.branch}`, sha: object.sha});
		for (const [index, file] of files.entries()) {
			onProgress?.(index + 1, files.length);
			await this.request("PUT", `/contents/${encodePath(file.path)}`, {
				message: `map-builder: ${file.path.split("/").pop()}`,
				content: await blobToB64(file.blob),
				branch: this.branch,
				sha: await this.existingSha(file.path)
			});
		}
		return (await this.request("POST", "/pulls", {title, head: this.branch, base: this.base, body})).html_url;
	}
}

/** files : [{ path, blob }]. Renvoie l'adresse de la pull request. */
export const openPullRequest = (repository, base, content) => new PullRequest(repository, base).open(content);
