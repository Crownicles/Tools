"use strict";

// L'ordre des catégories sur la page, et ce que chacune contient. Une catégorie absente d'ici est affichée à la fin.
const CATEGORIES = {
	Principal: "Les plus utiles, pour commencer",
	Simulation: "Tester une situation sans la jouer",
	Visualisation: "Explorer le monde et ses histoires",
	"Développement": "Équilibrer et vérifier les données du jeu",
	"Générateurs": "Écrire de nouveaux contenus"
};
const OLD = "Anciens outils";
const OLD_REASONS = {
	legacy: "Ancien",
	obsolete: "Obsolète"
};

const search = document.getElementById("search");
let chosen = null;

const isOld = tool => tool.status !== "active";
const groupOf = tool => isOld(tool) ? OLD : tool.category;

/** Sans accents ni majuscules : « equilibrage » trouve « Équilibrage ». */
const plain = text => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/’/g, "'").toLowerCase();

function create(tag, className, text) {
	const element = document.createElement(tag);
	element.className = className;
	if (text !== undefined) {
		element.textContent = text;
	}
	return element;
}

function groups() {
	const names = [...Object.keys(CATEGORIES), ...toolsConfig.map(tool => tool.category), OLD];
	return [...new Set(names)]
		.filter(name => name !== OLD)
		.concat(OLD)
		.map(name => ({ name, tools: toolsConfig.filter(tool => groupOf(tool) === name) }))
		.filter(({ tools }) => tools.length > 0);
}

/** Chaque mot cherché doit se trouver quelque part dans l'outil. */
function matches(tool, words) {
	const text = plain([tool.title, tool.description, tool.category, ...tool.tags].join(" "));
	return words.every(word => text.includes(word));
}

function drawCard(tool) {
	const card = create("a", "card");
	card.href = tool.path;
	const icon = create("span", "card__icon", tool.icon);
	icon.setAttribute("aria-hidden", "true");
	const head = create("span", "card__title", tool.title);
	if (isOld(tool)) {
		head.append(create("span", "card__badge", OLD_REASONS[tool.status] ?? "Ancien"));
	}
	const text = create("span", "card__text");
	text.append(head, create("span", "card__description", tool.description));
	card.append(icon, text);
	return card;
}

function drawGroup({ name, tools }) {
	const section = create("section", "group");
	const grid = create("div", "grid");
	grid.append(...tools.map(drawCard));
	const isSearched = search.value.trim() !== "" || chosen !== null;
	if (name === OLD) {
		// Repliés tant qu'on ne les cherche pas : leurs données ne suivent plus le jeu.
		const details = document.createElement("details");
		details.open = isSearched;
		const summary = create("summary", "group__title", name);
		summary.append(create("span", "group__count", String(tools.length)));
		details.append(summary, create("p", "group__text", "Gardés pour mémoire : ils ne suivent plus la version actuelle du jeu."), grid);
		section.append(details);
		return section;
	}
	section.append(create("h2", "group__title", name));
	if (CATEGORIES[name]) {
		section.append(create("p", "group__text", CATEGORIES[name]));
	}
	section.append(grid);
	return section;
}

function draw() {
	const words = plain(search.value).split(/\s+/).filter(Boolean);
	const isWhole = words.length === 0 && chosen === null;
	const found = groups()
		.filter(({ name }) => chosen === null || name === chosen)
		.map(({ name, tools }) => ({ name, tools: tools.filter(tool => matches(tool, words)) }))
		.filter(({ tools }) => tools.length > 0);
	document.getElementById("featured").hidden = !isWhole;
	document.getElementById("tools").replaceChildren(...found.map(drawGroup));
	const empty = document.getElementById("empty");
	empty.hidden = found.length > 0;
	empty.textContent = found.length > 0 ? "" : `Aucun outil ne correspond à « ${search.value.trim()} »${chosen === null ? "" : ` dans ${chosen}`}.`;
	document.querySelectorAll("#chips button").forEach(chip => chip.setAttribute("aria-pressed", String(chip.dataset.group === (chosen ?? ""))));
}

function drawChip(name, label, count) {
	const chip = create("button", "chip", label);
	chip.type = "button";
	chip.dataset.group = name ?? "";
	chip.append(create("span", "chip__count", String(count)));
	chip.addEventListener("click", () => {
		chosen = name;
		draw();
	});
	return chip;
}

function changeTheme() {
	const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
	document.documentElement.dataset.theme = theme;
	try {
		localStorage.setItem("theme", theme);
	}
	catch {
		// Sans stockage, le choix ne vaut que pour cette visite.
	}
}

document.getElementById("chips").append(
	drawChip(null, "Tout", toolsConfig.length),
	...groups().map(({ name, tools }) => drawChip(name, name, tools.length))
);
document.getElementById("theme-toggle").addEventListener("click", changeTheme);
search.addEventListener("input", draw);
draw();
