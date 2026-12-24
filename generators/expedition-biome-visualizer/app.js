"use strict";

/*
 * Les biomes viennent de Core/resources/mapLocations, leurs matériaux de Core/resources/biomes.
 * Les positions sur les cartes sont celles du créateur de cartes, à côté de cet outil.
 */
const { escape } = Tools;
const $ = id => document.getElementById(id);
const COORDINATES = "../map-builder/mapCoords";

/** Les couleurs sont propres à l'outil ; les emojis sont ceux du jeu (Lib/src/CrowniclesIcons.ts, expedition.locations). */
const BIOMES = {
	plains: { icon: "🌾", color: "#D9C65B" },
	forest: { icon: "🌲", color: "#8CC084" },
	coast: { icon: "🌊", color: "#8CC3E8" },
	mountain: { icon: "⛰️", color: "#B4B9C4" },
	desert: { icon: "🏜️", color: "#F0B56C" },
	swamp: { icon: "🌿", color: "#A3A860" },
	ruins: { icon: "🏛️", color: "#D99C86" },
	cave: { icon: "🕳️", color: "#B79AD6" }
};
const UNKNOWN_BIOME = { icon: "❔", color: "#E8716C" };

/** Lib/src/CrowniclesIcons.ts, mapTypes. */
const TYPE_ICONS = {
	abyss: "🕳️", be: "🏖️", castleEntrance: "🏰", castleThrone: "🪑", cavern: "🌊", ci: "🏘️", continent: "🗺️", creek: "🌅",
	crystalCavern: "💎", de: "🏜️", fo: "🌳", iceBeach: "🌨️", la: "🚣‍♂️", mine: "🪨", mo: "⛰️", pl: "🌺", pveExit: "⛴️", ri: "🏞️",
	ro: "🛣️", ruins: "🏚️", tundra: "🌲", vi: "🛖", volcano: "🌋", icePeak: "🏔️", blessedDoors: "⛩️", undergroundLake: "💧",
	dragonsNest: "🪹", mistyPath: "🌫️", hauntedHouse: "👻"
};

/** Les types que le jeu laisse sans nom, parce que le nom du lieu suffit. */
const TYPE_NAMES = {
	abyss: "Abysse", castleEntrance: "Entrée du château", castleThrone: "Salle du trône", cavern: "Caverne", creek: "Crique",
	blessedDoors: "Portes sacrées", dragonsNest: "Nid de dragon", mistyPath: "Sentier brumeux", hauntedHouse: "Maison hantée"
};

/** Des points de passage du bateau, pas de vrais lieux : ils ne sont sur aucune carte. */
const PASSAGE_TYPES = ["continent", "pveExit"];

/** Core/src/core/expeditions/ExpeditionService.ts : une expédition lointaine tire un lieu parmi ceux-là. */
const CONTINENT = "continent1";

/** Core/src/core/maps/MapCache.ts : les trajets d'où aucune expédition ne part (« début > fin »). */
const LINKS_WITHOUT_EXPEDITION = [
	"main_continent>pve_island_entry", "pve_island_entry>pve_island", "pve_island>pve_island",
	"pve_island>pve_exit", "pve_exit>continent1", "haunted>haunted"
];

const RARITIES = { 1: "Communs", 2: "Peu communs", 3: "Rares" };

/** Tout ce qui a été lu de la branche ; events reste à null tant que les événements arrivent. */
let game = null;
let loading = 0;

/** focus : { kind: "biome" | "place" | "event", id }, ou null pour la vue d'ensemble. */
const view = { zone: null, page: null, tab: "biomes", focus: null };

const byName = (a, b) => a.name.localeCompare(b.name, "fr");
const unique = values => [...new Set(values)];
const lieux = count => `${count} lieu${count > 1 ? "x" : ""}`;
const biomeStyle = id => BIOMES[id] ?? UNKNOWN_BIOME;
const biomeName = id => game.biomeNames[id] ?? id;
const isPlaced = place => game.pages.some(page => page.nodes[place.id]);
const biomeDot = id => `<span class="biome-dot" style="--biome:${biomeStyle(id).color}" aria-hidden="true">${biomeStyle(id).icon}</span>`;
const placeLink = id => `<button type="button" class="link" data-place="${id}">${game.places.get(id).icon} ${escape(game.places.get(id).name)}</button>`;
const placeLinks = ids => `<div class="links">${ids.map(placeLink).join("")}</div>`;

/* ---------- Lecture du jeu ---------- */

async function localJson(path) {
	const response = await fetch(path);
	if (!response.ok) {
		throw new Error("Les positions des lieux sur les cartes n'ont pas pu être lues.");
	}
	return response.json();
}

async function readPages() {
	const files = await localJson(`${COORDINATES}/_manifest.json`);
	return Promise.all(files.map(file => localJson(`${COORDINATES}/${file}`)));
}

/** Une zone rassemble les cartes d'une même île : dehors et dedans. */
function buildZones(pages, places) {
	const zones = new Map();
	for (const page of pages) {
		const id = page.idRange ? String(page.idRange.min) : page.mapPage;
		const [name, part] = page.displayName.split(" - ");
		const zone = zones.get(id) ?? { id, name, pages: [], attributes: [], range: page.idRange };
		zone.pages.push({ ...page, part: part ?? name });
		zone.attributes.push(...page.includeAttributes);
		zones.set(id, zone);
	}
	for (const zone of zones.values()) {
		zone.places = places.filter(place => zone.attributes.includes(place.attribute)
			&& (!zone.range || (place.id >= zone.range.min && place.id <= zone.range.max)));
	}
	return [...zones.values()].sort((a, b) => (b.id === "main_continent") - (a.id === "main_continent") || byName(a, b));
}

async function readMap(branch) {
	const [locations, links, biomes, models, commands, pages] = await Promise.all([
		GameData.jsonFolder(branch, "Core/resources/mapLocations"),
		GameData.jsonFolder(branch, "Core/resources/mapLinks"),
		GameData.jsonFolder(branch, "Core/resources/biomes"),
		GameData.json(branch, "Lang/fr/models.json"),
		GameData.json(branch, "Lang/fr/commands.json"),
		readPages()
	]);
	if (!locations.length) {
		throw new Error(`Aucun lieu trouvé sur la branche ${branch}.`);
	}

	const all = new Map(locations.map(({ id, data }) => [Number(id), {
		id: Number(id),
		name: models.map_locations?.[id]?.name || `Lieu ${id}`,
		description: models.map_locations?.[id]?.description ?? "",
		type: data.type,
		typeName: models.map_types?.[data.type]?.name || TYPE_NAMES[data.type] || data.type,
		icon: TYPE_ICONS[data.type] ?? "📍",
		attribute: data.attribute,
		biomes: unique(data.biomes ?? []),
		neighbours: [],
		hasExpeditions: false
	}]));
	const routes = links.map(({ id, data }) => ({ id: Number(id), start: all.get(data.startMap), end: all.get(data.endMap) }))
		.filter(route => route.start && route.end);
	for (const { start, end } of routes) {
		start.neighbours = unique([...start.neighbours, end.id]);
		if (!LINKS_WITHOUT_EXPEDITION.includes(`${start.attribute}>${end.attribute}`)) {
			start.hasExpeditions = end.hasExpeditions = true;
		}
	}

	const names = commands.petExpedition?.mapLocationExpeditions ?? {};
	for (const place of all.values()) {
		// Comme i18next : le nom propre au biome, sinon celui du lieu.
		place.expeditions = place.hasExpeditions
			? place.biomes.map(biome => ({ biome, name: names[`${place.id}_${biome}`] ?? names[place.id] }))
			: [];
	}

	const places = [...all.values()].filter(place => !PASSAGE_TYPES.includes(place.type)).sort(byName);
	return {
		places: all,
		routes,
		pages,
		zones: buildZones(pages, places),
		loot: new Map(biomes.map(({ id, data }) => [id, data.materialLoot ?? []])),
		biomes: unique([...Object.keys(BIOMES).filter(id => biomes.some(biome => biome.id === id)), ...biomes.map(biome => biome.id), ...places.flatMap(place => place.biomes)]),
		biomeNames: models.biomes ?? {},
		materialNames: models.materials ?? {},
		rarities: null,
		events: null
	};
}

/** Les événements qui choisissent la suite du voyage, une ligne par lieu et par façon de choisir. */
function buildRedirects(event, texts, map) {
	const records = new Map();
	const fromAnywhere = event.data.triggers.some(trigger => !trigger.mapId && trigger.mapAttributes?.length);
	const starts = unique(event.data.triggers.map(trigger => trigger.mapId)).filter(id => map.places.has(id));
	for (const [possibility, { outcomes }] of Object.entries(event.data.possibilities)) {
		for (const outcome of Object.values(outcomes)) {
			const { mapLink, goBackToPreviousMap: back = false, mapTypesDestination: only, mapTypesExcludeDestination: except } = outcome;
			if (!mapLink && !back && !only && !except) {
				continue;
			}
			const matches = id => {
				const { type } = map.places.get(id);
				return (only || except) && (!only || only.includes(type)) && !except?.includes(type);
			};
			const forced = map.routes.find(route => route.id === mapLink)?.end.id;
			for (const start of fromAnywhere ? [null, ...starts] : starts) {
				let targets = start === null ? [] : map.places.get(start).neighbours.filter(matches);
				if (mapLink) {
					targets = forced === undefined ? [] : [forced];
				}
				const key = [start, back, except && start === null ? except : targets].join("|");
				const record = records.get(key) ?? { event: Number(event.id), start, back: back && !mapLink, targets, choices: [], ruledOut: start === null && !mapLink ? except : null };
				record.choices = unique([...record.choices, texts?.possibilities?.[possibility]?.text || null]);
				records.set(key, record);
			}
		}
	}
	return [...records.values()];
}

async function readEvents(branch, map) {
	const [materials, events, texts] = await Promise.all([
		GameData.jsonFolder(branch, "Core/resources/materials"),
		GameData.jsonFolder(branch, "Core/resources/events"),
		GameData.json(branch, "Lang/fr/events.json")
	]);
	return {
		rarities: new Map(materials.map(({ id, data }) => [Number(id), data.rarity])),
		events: events.map(event => ({ id: Number(event.id), text: texts[event.id]?.text ?? "", redirects: buildRedirects(event, texts[event.id], map) }))
			.filter(event => event.redirects.length)
	};
}

/* ---------- La carte ---------- */

const zone = () => game.zones.find(candidate => candidate.id === view.zone);
const page = () => zone().pages.find(candidate => candidate.mapPage === view.page);

/** Les lieux comptés dans la répartition : ceux du château du Roi ne sont jamais tirés pour une expédition lointaine. */
const countedPlaces = () => zone().id === "main_continent" ? zone().places.filter(place => place.attribute === CONTINENT) : zone().places;

/** Le point d'un lieu, dans l'unité de l'image : sur son rond, ou juste au-dessus de son nom quand la carte n'a pas de rond. */
function position(map, id) {
	const node = map.nodes[id];
	if (!node) {
		return null;
	}
	const { anchor, size } = map.marker;
	return anchor === "top-left"
		? { x: node.x + size.width / 2, y: node.y + size.height - map.backgrounds.fr.width * 0.027 }
		: node;
}

/** Les redirections que la carte doit dessiner. */
function shownRedirects() {
	const inZone = (game.events ?? []).flatMap(event => event.redirects).filter(redirect => redirect.start !== null && !redirect.back);
	switch (view.focus?.kind) {
		case "place": return inZone.filter(redirect => redirect.start === view.focus.id);
		case "event": return inZone.filter(redirect => redirect.event === view.focus.id);
		case "biome": return [];
		default: return view.tab === "events" ? inZone : [];
	}
}

/** Une flèche courbe, pour distinguer l'aller du retour. */
function arrow(from, to, width) {
	const length = Math.hypot(to.x - from.x, to.y - from.y);
	const unit = width / 1000;
	if (length < 30 * unit) {
		return "";
	}
	const bend = { x: (from.x + to.x) / 2 - (to.y - from.y) * 0.14, y: (from.y + to.y) / 2 + (to.x - from.x) * 0.14 };
	const angle = Math.atan2(to.y - bend.y, to.x - bend.x);
	const back = distance => ({ x: to.x - Math.cos(angle) * distance, y: to.y - Math.sin(angle) * distance });
	const tip = back(17 * unit);
	const base = back(30 * unit);
	const side = { x: -Math.sin(angle) * 6 * unit, y: Math.cos(angle) * 6 * unit };
	const line = `M${from.x} ${from.y}Q${bend.x} ${bend.y} ${base.x} ${base.y}`;
	const head = `M${tip.x} ${tip.y}L${base.x + side.x} ${base.y + side.y}L${base.x - side.x} ${base.y - side.y}Z`;
	return `<path class="arrows__halo" stroke-width="${5.5 * unit}" d="${line}"/><path class="arrows__halo" stroke-width="${3 * unit}" d="${head}"/>`
		+ `<path class="arrows__line" stroke-width="${2.6 * unit}" d="${line}"/><path class="arrows__head" d="${head}"/>`;
}

function drawArrows(map, redirects) {
	const { width, height } = map.backgrounds.fr;
	const pairs = new Map(redirects.flatMap(({ start, targets }) => targets.map(target => [`${start}-${target}`, [start, target]])));
	$("arrows").setAttribute("viewBox", `0 0 ${width} ${height}`);
	$("arrows").innerHTML = [...pairs.values()].map(([start, target]) => {
		const from = position(map, start);
		const to = position(map, target);
		return from && to ? arrow(from, to, width) : "";
	}).join("");
}

function showBackground(map) {
	const { filename } = map.backgrounds.fr;
	const image = $("mapImage");
	if (image.dataset.file === filename) {
		return;
	}
	// Les copies légères de la carte du monde : l'original du continent pèse 17 Mo. Une carte toute neuve n'y est pas encore.
	const sources = [`../map-visualizer/cartes/${map.mapPage}.webp`, `../Ressources/${filename}`];
	image.dataset.file = filename;
	image.hidden = false;
	image.alt = `Carte : ${map.displayName}`;
	$("mapMissing").hidden = true;
	image.onerror = () => {
		const next = sources.shift();
		if (next) {
			image.src = next;
			return;
		}
		image.hidden = true;
		$("mapMissing").hidden = false;
	};
	image.src = sources.shift();
}

function isFaded(place, redirects) {
	switch (view.focus?.kind) {
		case "biome": return !place.biomes.includes(view.focus.id);
		case "event": return !redirects.some(({ start, targets }) => start === place.id || targets.includes(place.id));
		default: return false;
	}
}

function renderMap() {
	const map = page();
	const { width, height } = map.backgrounds.fr;
	const redirects = shownRedirects();
	const { places, pages } = zone();
	$("mapTitle").textContent = zone().name;
	$("pages").hidden = pages.length < 2;
	$("pages").innerHTML = pages.map(({ mapPage, part }) =>
		`<button type="button" class="tool-button tool-button--small${mapPage === map.mapPage ? "" : " tool-button--secondary"}" data-page="${mapPage}" aria-pressed="${mapPage === map.mapPage}">${escape(part)}</button>`).join("");
	$("map").style.aspectRatio = `${width} / ${height}`;
	showBackground(map);
	drawArrows(map, redirects);

	const placed = places.filter(place => map.nodes[place.id]);
	$("markers").innerHTML = placed.map(place => {
		const { x, y } = position(map, place.id);
		// Les lieux du château sont au même point : on les met côte à côte, et leurs noms l'un sous l'autre.
		const together = placed.filter(other => map.nodes[other.id].x === map.nodes[place.id].x && map.nodes[other.id].y === map.nodes[place.id].y);
		const widths = together.map(other => 30 + 23 * (Math.max(1, other.biomes.length) - 1));
		const before = widths.slice(0, together.indexOf(place)).reduce((sum, value) => sum + value, 0);
		const shift = before + widths[together.indexOf(place)] / 2 - widths.reduce((sum, value) => sum + value, 0) / 2;
		const chosen = view.focus?.kind === "place" && view.focus.id === place.id;
		const biomes = place.biomes.length ? place.biomes : [null];
		const edge = x < width * 0.12 ? " is-left" : x > width * 0.92 ? " is-right" : "";
		return `<button type="button" class="marker${edge}${chosen ? " is-chosen" : ""}${isFaded(place, redirects) ? " is-faded" : ""}" data-place="${place.id}" aria-pressed="${chosen}"
			aria-label="${escape(`${place.name} : ${place.biomes.map(biomeName).join(", ") || "aucun biome"}`)}"
			style="left:${x / width * 100}%;top:${y / height * 100}%;--shift:${shift}px;--row:${together.indexOf(place)}">${biomes.map(biome =>
				`<span class="marker__biome" style="--biome:${biomeStyle(biome).color}">${biomeStyle(biome).icon}</span>`).join("")}<span class="marker__name">${escape(place.name)}</span></button>`;
	}).join("");

	const unplaced = places.filter(place => !isPlaced(place));
	$("unplaced").hidden = !unplaced.length;
	$("unplaced").innerHTML = `<p>${unplaced.length > 1 ? "Ces lieux n'ont" : "Ce lieu n'a"} pas encore de position sur la carte :</p>${placeLinks(unplaced.map(place => place.id))}`;
}

/* ---------- Le volet ---------- */

const backButton = `<button type="button" class="tool-button tool-button--secondary tool-button--small" data-back>← Retour</button>`;

function biomesPanel() {
	const places = countedPlaces();
	const counts = game.biomes.map(id => ({ id, name: biomeName(id), count: places.filter(place => place.biomes.includes(id)).length }))
		.sort((a, b) => b.count - a.count || byName(a, b));
	const most = Math.max(1, ...counts.map(({ count }) => count));
	const castle = zone().places.length - places.length;
	return `<p class="quiet">Sur ${lieux(places.length)}. Un lieu qui mélange plusieurs biomes compte dans chacun.</p>
		${counts.map(({ id, name, count }) => `<button type="button" class="biome-row" data-biome="${escape(id)}" style="--biome:${biomeStyle(id).color}">
			${biomeDot(id)}<span>${escape(name)}</span>
			<span class="quiet">${count ? `${lieux(count)} · ${Math.round(count / places.length * 100)} %` : "aucun lieu"}</span>
			<span class="bar"><span style="width:${count / most * 100}%"></span></span></button>`).join("")}
		${castle ? `<p class="quiet" style="margin-top:12px">Les ${castle} lieux du château du Roi ne sont pas comptés : une expédition lointaine n'y mène jamais.</p>` : ""}`;
}

/** Ce qui manque au butin d'un biome. Le jeu échoue s'il n'a pas de matériau de la rareté tirée (findMaterial.ts). */
function lootProblem(biome) {
	const loot = game.loot.get(biome);
	if (!loot) {
		return "aucun fichier de butin";
	}
	if (!loot.length) {
		return "butin vide";
	}
	if (!game.rarities) {
		return "";
	}
	const missing = Object.keys(RARITIES).filter(rarity => !loot.some(id => game.rarities.get(id) === Number(rarity)));
	const unknown = loot.filter(id => !game.rarities.has(id));
	return [
		missing.length && `aucun matériau ${missing.map(rarity => ({ 1: "commun", 2: "peu commun", 3: "rare" })[rarity]).join(" ni ")}`,
		unknown.length && `matériau inconnu : ${unknown.join(", ")}`
	].filter(Boolean).join(", ");
}

function biomePanel(id) {
	const places = zone().places.filter(place => place.biomes.includes(id));
	const loot = game.loot.get(id) ?? [];
	const problem = lootProblem(id);
	const names = rarity => loot.filter(material => game.rarities.get(material) === Number(rarity))
		.map(material => game.materialNames[material] ?? `Matériau ${material}`).sort((a, b) => a.localeCompare(b, "fr"));
	return `${backButton}<h2>${biomeStyle(id).icon} ${escape(biomeName(id))}</h2>
		${problem ? `<p><span class="tool-badge tool-badge--red">À corriger</span> ${escape(problem)}</p>` : ""}
		<h3>Matériaux à y trouver</h3>
		${game.rarities
			? Object.entries(RARITIES).map(([rarity, label]) => `<p><span class="quiet">${label} :</span> ${escape(names(rarity).join(", ") || "aucun")}</p>`).join("")
			: `<p class="quiet">Lecture en cours…</p>`}
		<h3>Lieux de la zone (${places.length})</h3>
		${places.length ? placeLinks(places.map(place => place.id)) : `<p class="quiet">Aucun lieu de cette zone n'a ce biome.</p>`}`;
}

/** « Entrer », « Payer » : les choix du joueur ; un choix sans texte est celui qui s'applique quand il ne répond pas. */
const choicesText = choices => choices.map(choice => choice ? `« ${choice.replace(/\.$/, "")} »` : "sans réponse du joueur").join(", ");

function redirectText({ back, targets, ruledOut, choices }, start) {
	const origin = start === undefined ? "" : start === null ? `<strong>Partout sur le continent</strong><br>` : `<strong>${escape(game.places.get(start).name)}</strong><br>`;
	let result;
	if (back) {
		result = `demi-tour vers le lieu d'où vient le joueur${targets.length ? ", ou s'il arrive d'une ville :" : ""}`;
	}
	else if (ruledOut) {
		result = `un lieu voisin, sauf : ${ruledOut.map(type => [...game.places.values()].find(place => place.type === type)?.typeName ?? type).join(", ")}`;
	}
	else {
		result = targets.length ? (targets.length > 1 ? "au hasard parmi :" : "vers :") : `<span class="tool-badge tool-badge--red">aucune destination possible</span>`;
	}
	return `<div class="redirect">${origin}${escape(choicesText(choices))}<br><span class="quiet">→ ${result}</span>${targets.length ? placeLinks(targets) : ""}</div>`;
}

const eventLink = id => `<button type="button" class="link" data-event="${id}">Événement ${id}</button>`;

function placePanel(id) {
	const place = game.places.get(id);
	const all = (game.events ?? []).flatMap(event => event.redirects);
	const outgoing = all.filter(redirect => redirect.start === id);
	const incoming = unique(all.filter(redirect => redirect.targets.includes(id)).map(redirect => redirect.event));
	const events = unique(outgoing.map(redirect => redirect.event));
	const next = place.neighbours.filter(neighbour => !PASSAGE_TYPES.includes(game.places.get(neighbour).type));
	return `${backButton}<h2>${place.icon} ${escape(place.name)}</h2>
		<p class="quiet">${escape(place.typeName)} · lieu n° ${id}</p>
		${place.description ? `<p>${escape(place.description)}</p>` : ""}
		<h3>Biomes</h3>
		${place.biomes.map(biome => {
			const expedition = place.expeditions.find(candidate => candidate.biome === biome);
			return `<div class="biome-line">${biomeDot(biome)}<div><button type="button" data-biome="${escape(biome)}">${escape(biomeName(biome))}</button>${expedition ? `<br>Expédition dans ${escape(expedition.name ?? "un lieu sans nom")}` : ""}</div></div>`;
		}).join("") || `<p><span class="tool-badge tool-badge--red">Aucun biome</span></p>`}
		${place.hasExpeditions ? "" : `<p class="quiet">Aucune expédition ne part d'ici.</p>`}
		<h3>Où aller ensuite</h3>
		${next.length ? placeLinks(next) : `<p class="quiet">Aucun autre lieu : le voyage s'arrête ici.</p>`}
		<h3>Événements qui envoient ailleurs</h3>
		${!game.events ? `<p class="quiet">Lecture en cours…</p>` : events.map(event =>
			`<div class="links" style="margin-bottom:8px">${eventLink(event)}</div>${outgoing.filter(redirect => redirect.event === event).map(redirect => redirectText(redirect)).join("")}`).join("") || `<p class="quiet">Aucun.</p>`}
		${incoming.length ? `<h3>Événements qui mènent ici</h3><div class="links">${incoming.map(eventLink).join("")}</div>` : ""}`;
}

function zoneEvents() {
	const ids = new Set(zone().places.map(place => place.id));
	return (game.events ?? []).filter(event => event.redirects.some(({ start, targets }) => ids.has(start) || (start === null && targets.some(id => ids.has(id)))));
}

function eventsPanel() {
	if (!game.events) {
		return `<p class="quiet">Lecture des événements…</p>`;
	}
	const events = zoneEvents();
	return `<p class="quiet">Ces événements choisissent la suite du voyage à la place du joueur, donc les biomes qu'il traverse ensuite.</p>
		${events.map(event => {
			const starts = unique(event.redirects.map(redirect => redirect.start)).map(id => id === null ? "Partout sur le continent" : game.places.get(id).name);
			return `<button type="button" class="event-row" data-event="${event.id}"><strong>${escape(starts.join(", "))}</strong><span class="quiet">Événement ${event.id}</span></button>`;
		}).join("") || `<p>Aucun dans cette zone.</p>`}`;
}

function eventPanel(id) {
	const event = game.events.find(candidate => candidate.id === id);
	return `${backButton}<h2>Événement ${id}</h2>
		<p class="quiet">${escape(event.text)}</p>
		<h3>Où il envoie le joueur</h3>
		${event.redirects.map(redirect => redirectText(redirect, redirect.start)).join("")}`;
}

function renderPanel() {
	const { focus, tab } = view;
	for (const button of $("views").children) {
		button.classList.toggle("active", button.dataset.view === tab);
		button.setAttribute("aria-pressed", button.dataset.view === tab);
	}
	const panels = { biome: biomePanel, place: placePanel, event: eventPanel };
	$("panel").innerHTML = focus ? panels[focus.kind](focus.id) : tab === "events" ? eventsPanel() : biomesPanel();
}

/* ---------- La liste et les vérifications ---------- */

const hasIssue = place => !place.biomes.length || place.biomes.some(lootProblem) || place.expeditions.some(expedition => !expedition.name);
const searchable = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function renderPlaces() {
	const words = searchable($("search").value).split(/\s+/).filter(Boolean);
	const issues = zone().places.filter(hasIssue);
	$("issuesField").hidden = !issues.length;
	const source = issues.length && $("issuesOnly").checked ? issues : zone().places;
	const rows = source.filter(place => {
		const text = searchable([place.name, place.id, place.typeName, ...place.biomes.map(biomeName), ...place.expeditions.map(({ name }) => name)].join(" "));
		return words.every(word => text.includes(word));
	});
	$("tableFrame").hidden = !rows.length;
	$("noPlace").hidden = rows.length > 0;
	$("places").innerHTML = rows.map(place => `<tr${view.focus?.kind === "place" && view.focus.id === place.id ? ` class="is-chosen"` : ""}>
		<td><button type="button" class="place-name" data-place="${place.id}"><span class="place-icon" aria-hidden="true">${place.icon}</span>${escape(place.name)}</button></td>
		<td>${escape(place.typeName)}</td>
		<td>${place.biomes.map(biome => `<span class="tool-badge${lootProblem(biome) ? " tool-badge--red" : ""}"${lootProblem(biome) ? ` title="${escape(lootProblem(biome))}"` : ""}>${biomeStyle(biome).icon} ${escape(biomeName(biome))}</span>`).join("") || `<span class="tool-badge tool-badge--red">Aucun biome</span>`}</td>
		<td>${place.expeditions.map(({ name }) => name ? escape(name[0].toUpperCase() + name.slice(1)) : `<span class="tool-badge tool-badge--red">Sans nom</span>`).join("<br>") || `<span class="quiet">Aucune</span>`}</td></tr>`).join("");
}

function renderChecks() {
	if (!game.events) {
		$("checks").innerHTML = `<p class="check quiet">Lecture des événements et des matériaux…</p>`;
		return;
	}
	const places = [...game.places.values()];
	const offered = biome => game.routes.some(({ start, end }) => [start, end].every(place => place.attribute === CONTINENT && place.biomes.includes(biome)));
	const checks = [
		["Chaque lieu a au moins un biome", places.filter(place => !place.biomes.length).map(place => place.name)],
		["Chaque biome a des matériaux de toutes les raretés", game.biomes.filter(lootProblem).map(id => `${biomeName(id)} : ${lootProblem(id)}`)],
		["Chaque expédition a un nom français", places.flatMap(place => place.expeditions.filter(({ name }) => !name).map(({ biome }) => `${place.name}, ${biomeName(biome)}`))],
		["Chaque biome existe dans deux lieux voisins du continent, pour y tourner en boucle", game.biomes.filter(id => !offered(id)).map(biomeName)],
		["Chaque événement qui envoie ailleurs a une destination possible", game.events.flatMap(event => event.redirects)
			.filter(({ back, targets, ruledOut }) => !back && !targets.length && !ruledOut)
			.map(({ event, start, choices }) => `Événement ${event}, ${start === null ? "partout sur le continent" : game.places.get(start).name} : ${choicesText(choices)}`)],
		["Chaque lieu a une position sur une carte", game.zones.flatMap(({ name, places: inZone }) => {
			const missing = inZone.filter(place => !isPlaced(place));
			return missing.length ? [`${name} : ${missing.map(place => place.name).join(", ")}`] : [];
		})]
	];
	$("checks").innerHTML = checks.map(([label, problems]) => `<div class="check">
		<span class="tool-badge tool-badge--${problems.length ? "red" : "green"}">${problems.length ? "À corriger" : "Correct"}</span>
		<div><strong>${label}</strong>${problems.length ? `<ul>${problems.map(problem => `<li>${escape(problem)}</li>`).join("")}</ul>` : ""}</div></div>`).join("");
}

/* ---------- Navigation ---------- */

function render() {
	const { places } = zone();
	const open = places.filter(place => place.hasExpeditions);
	$("zone").value = view.zone;
	$("zoneNote").textContent = {
		[places.length]: "Des expéditions partent de tous ces lieux. Leurs biomes décident aussi des matériaux trouvés en route.",
		0: "Aucune expédition ne part d'ici : les biomes ne décident que des matériaux trouvés en route."
	}[open.length] ?? `Ici, les expéditions ne partent que de : ${open.map(place => place.name).join(", ")}.`;
	renderMap();
	renderPanel();
	renderPlaces();
}

function openZone(id) {
	view.zone = id;
	view.page = zone().pages[0].mapPage;
	view.focus = null;
}

function setFocus(focus) {
	view.focus = focus;
	if (focus?.kind === "place") {
		const home = game.zones.find(candidate => candidate.places.some(place => place.id === focus.id));
		if (home && home.id !== view.zone) {
			openZone(home.id);
			view.focus = focus;
		}
		if (!page().nodes[focus.id]) {
			view.page = zone().pages.find(candidate => candidate.nodes[focus.id])?.mapPage ?? view.page;
		}
	}
	if (focus?.kind === "biome") {
		view.tab = "biomes";
	}
	if (focus?.kind === "event") {
		view.tab = "events";
	}
	render();
	$("panel").scrollTop = 0;
	// Sur un téléphone la carte dépasse de son cadre : on la fait glisser jusqu'au lieu.
	const marker = document.querySelector(".marker.is-chosen");
	if (marker) {
		$("mapFrame").scrollTo({ left: marker.offsetLeft - $("mapFrame").clientWidth / 2, behavior: "smooth" });
	}
}

function onClick(event) {
	const button = event.target.closest("[data-place], [data-biome], [data-event], [data-page], [data-view], [data-back]");
	if (!button) {
		return;
	}
	const { place, biome, event: eventId, page: pageId, view: tab } = button.dataset;
	const fromMap = Boolean(button.closest("#markers"));
	if (pageId) {
		view.page = pageId;
		renderMap();
		return;
	}
	if (tab) {
		view.tab = tab;
		setFocus(null);
		return;
	}
	if (place) {
		const again = fromMap && view.focus?.kind === "place" && view.focus.id === Number(place);
		setFocus(again ? null : { kind: "place", id: Number(place) });
		if (button.classList.contains("place-name")) {
			$("mapCard").scrollIntoView({ block: "start", behavior: "smooth" });
		}
	}
	else if (biome) {
		setFocus({ kind: "biome", id: biome });
	}
	else {
		setFocus(eventId ? { kind: "event", id: Number(eventId) } : null);
	}
	// Le bouton utilisé vient d'être redessiné : le clavier continue sur la carte ou dans le volet.
	(fromMap ? document.querySelector(`.marker[data-place="${place}"]`) : $("panel")).focus({ preventScroll: true });
}

async function load(branch) {
	const turn = ++loading;
	const zoneId = view.zone;
	$("content").hidden = true;
	$("zone").disabled = true;
	Tools.message($("message"), "Lecture des lieux et des biomes…", "loading");
	try {
		const map = await readMap(branch);
		if (turn !== loading) {
			return;
		}
		game = map;
		$("zone").replaceChildren(...map.zones.map(({ id, name }) => new Option(name, id)));
		$("zone").disabled = false;
		openZone(map.zones.some(({ id }) => id === zoneId) ? zoneId : map.zones[0].id);
		Tools.message($("message"), "");
		$("content").hidden = false;
		render();
		renderChecks();

		const events = await readEvents(branch, map);
		if (turn !== loading) {
			return;
		}
		Object.assign(map, events);
		render();
		renderChecks();
	}
	catch (error) {
		if (turn === loading) {
			console.error(error);
			Tools.message($("message"), `Lecture impossible. ${error.message}`, "error");
		}
	}
}

$("content").addEventListener("click", onClick);
$("zone").addEventListener("change", () => {
	openZone($("zone").value);
	render();
});
$("showNames").addEventListener("change", () => $("map").classList.toggle("show-names", $("showNames").checked));
$("search").addEventListener("input", renderPlaces);
$("issuesOnly").addEventListener("change", renderPlaces);

// Les anciens liens donnaient la branche dans « ?ref= ».
load(GameData.branchPicker($("branch"), {
	value: new URLSearchParams(location.search).get("ref") || "develop",
	onChange: load
}));
