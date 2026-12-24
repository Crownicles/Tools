"use strict";

/*
 * La barre commune des outils et leur thème, clair ou sombre, partagé avec l'accueil.
 * À charger dans <head>, avant le style de la page : elle ne doit pas s'afficher d'abord dans l'autre thème.
 */
(function () {
	const root = document.documentElement;
	const system = matchMedia("(prefers-color-scheme: dark)");
	const home = new URL("../../", document.currentScript.src).href;

	function storedTheme() {
		try {
			return localStorage.getItem("theme");
		}
		catch {
			return null;
		}
	}

	const colour = name => getComputedStyle(root).getPropertyValue(name).trim();

	/** Les graphiques sont dessinés : ils ne suivent pas le style de la page tout seuls. */
	function paintCharts() {
		if (!window.Chart) {
			return;
		}
		window.Chart.defaults.color = colour("--muted");
		window.Chart.defaults.borderColor = colour("--line");
		window.Chart.defaults.font.family = colour("--font");
		Object.values(window.Chart.instances ?? {}).forEach(chart => chart.update("none"));
	}

	function apply(theme) {
		root.dataset.theme = theme;
		paintCharts();
		window.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
	}

	function toggle() {
		const theme = root.dataset.theme === "dark" ? "light" : "dark";
		try {
			localStorage.setItem("theme", theme);
		}
		catch {
			// Sans stockage, le choix ne vaut que pour cette visite.
		}
		apply(theme);
	}

	const ESCAPED = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };

	/** Ce que les pages partagent en plus du style. */
	window.Tools = {
		/** Un texte venu d'un fichier ou d'un champ, prêt à entrer dans du HTML. */
		escape: value => String(value ?? "").replace(/[&<>"']/g, character => ESCAPED[character]),

		/** Écrit dans un .tool-message. kind : "info", "loading", "success" ou "error" ; sans texte, il se cache. */
		message(element, text, kind = "info") {
			element.className = `tool-message tool-message--${kind}`;
			element.setAttribute("role", kind === "error" ? "alert" : "status");
			element.textContent = text ?? "";
			element.hidden = !text;
		},

		/** Copie un texte et le dit un instant sur le bouton. */
		async copy(text, button) {
			const label = button.dataset.label ??= button.textContent;
			try {
				await navigator.clipboard.writeText(text);
				button.textContent = "Copié";
			}
			catch {
				button.textContent = "Copie impossible";
			}
			setTimeout(() => {
				button.textContent = label;
			}, 1500);
		},

		/** Fait télécharger un texte ou un Blob. */
		download(name, content, type = "application/json") {
			const link = document.createElement("a");
			link.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
			link.download = name;
			link.click();
			setTimeout(() => URL.revokeObjectURL(link.href), 1000);
		}
	};

	function drawBar() {
		const bar = document.createElement("div");
		bar.className = "tool-bar";
		bar.innerHTML = `
			<a class="tool-bar__home" href="${home}">
				<img src="https://crownicles.com/public/ressources/app/icon-96.webp" alt="" width="30" height="30">
				Crownicles <span class="tool-bar__part">Outils</span>
			</a>
			<a class="tool-bar__all" href="${home}">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
				Tous les outils
			</a>
			<button class="tool-bar__theme" type="button" aria-label="Changer de thème">
				<svg class="tool-bar__moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></svg>
				<svg class="tool-bar__sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
			</button>`;
		bar.querySelector("button").addEventListener("click", toggle);
		document.body.prepend(bar);
		if (!document.querySelector("link[rel~='icon']")) {
			const icon = document.createElement("link");
			icon.rel = "icon";
			icon.href = "https://crownicles.com/public/ressources/app/icon-48.png";
			document.head.append(icon);
		}
		paintCharts();
	}

	root.dataset.theme = storedTheme() ?? (system.matches ? "dark" : "light");
	system.addEventListener("change", event => {
		if (!storedTheme()) {
			apply(event.matches ? "dark" : "light");
		}
	});
	document.addEventListener("DOMContentLoaded", drawBar);
})();
