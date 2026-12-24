/**
 * Ce que la page dit à l'utilisateur : bulles, message sur la carte, journal de l'essai à blanc.
 */
import {$} from "./utils.js";

export function toast(text, kind = "info", durationMs = 3500) {
	const element = document.createElement("div");
	element.className = `toast toast--${kind}`;
	element.textContent = text;
	$("toasts").append(element);
	setTimeout(() => element.remove(), durationMs);
}

/** Le message posé sur la carte ; sans texte, il se cache. */
export function stageMessage(text, kind = "info") {
	Tools.message($("stageMessage"), text, kind);
	$("retry").hidden = kind !== "error";
}

/** Un message dans la fenêtre « Publier », avec un lien si besoin. */
export function publishMessage(text, kind = "info", links = []) {
	const element = $("publishMessage");
	Tools.message(element, text, kind);
	links.forEach((url) => {
		const link = document.createElement("a");
		link.href = url;
		link.target = "_blank";
		link.rel = "noopener";
		link.textContent = url.replace("https://github.com/", "");
		element.append(" ", link);
	});
}

/** Les contenus en base64 sont résumés, le journal reste lisible. */
export function logDryRun(method, url, body) {
	const log = $("dryRunLog");
	log.hidden = false;
	log.textContent += `${method} ${url}\n`;
	if (body) {
		const shown = body.content?.length > 80 ? {...body, content: `<${body.content.length} caractères en base64>`} : body;
		log.textContent += `${JSON.stringify(shown, null, 2)}\n`;
	}
	log.scrollTop = log.scrollHeight;
}
