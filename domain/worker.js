/** tools.crownicles.com : les pages de ce dépôt, lues sur GitHub Pages sans que l'adresse change. */
const ORIGIN = "https://crownicles.github.io";
const FOLDER = "/Tools";

export default {
	async fetch(request) {
		if (request.method !== "GET" && request.method !== "HEAD") {
			return new Response("Méthode refusée", { status: 405, headers: { Allow: "GET, HEAD" } });
		}
		const { pathname, search } = new URL(request.url);

		// Rien de personnel n'est transmis : seulement de quoi répondre « pas de changement » ou un morceau de fichier.
		const headers = new Headers();
		for (const name of ["Accept", "If-None-Match", "If-Modified-Since", "Range"]) {
			if (request.headers.has(name)) {
				headers.set(name, request.headers.get(name));
			}
		}
		const answer = await fetch(`${ORIGIN}${FOLDER}${pathname}${search}`, { method: request.method, headers, redirect: "manual" });

		// Un dossier demandé sans « / » final est redirigé par GitHub vers sa propre adresse.
		const target = answer.headers.get("Location");
		if (!target) {
			return answer;
		}
		const redirected = new Response(answer.body, answer);
		redirected.headers.set("Location", target.replace(/^https?:\/\/crownicles\.github\.io\/Tools/, ""));
		return redirected;
	}
};
