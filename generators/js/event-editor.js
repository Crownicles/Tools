"use strict";

/*
 * L'éditeur d'événements.
 * Un événement réunit trois morceaux du jeu : ses textes, ses conséquences et ses emojis. Chacun est gardé en deux
 * versions, celle de la branche (state.base) et celle qu'on modifie (state.events) : ce qui a changé, le brouillon
 * et le patch s'en déduisent, et tout ce que l'éditeur ne connaît pas est réécrit tel quel.
 */
(function () {
	const TEXTS = "Lang/fr/events.json";
	const ICONS = "Lib/src/CrowniclesIcons.ts";
	const MODELS = "Lang/fr/models.json";
	const EFFECTS_FOLDER = "Core/resources/events";
	const DRAFT_PREFIX = "crownicles-event-editor:draft:";
	const AT_ONCE = 16;

	// Le choix joué quand le joueur ne répond pas ; il n'a pas de bouton, et un emoji par résultat (EventIcons.test.ts).
	const END = "end";
	// Montré tant qu'un emoji n'est pas choisi.
	const NO_EMOJI = "❔";

	const $ = id => document.getElementById(id);
	const esc = Tools.escape;
	const effectPath = id => `${EFFECTS_FOLDER}/${id}.json`;
	const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	const number = value => Number(value).toLocaleString("fr-FR").replace("-", "−");
	const signed = value => (value > 0 ? "+" : "") + number(value);
	const plural = (count, word) => `${number(count)} ${word}${count > 1 ? "s" : ""}`;
	const plain = text => String(text ?? "").replace(/\{emote:[^}]+\}/g, "").replace(/\s+/g, " ").trim();
	const searchable = text => plain(text).normalize("NFD").replace(/\p{M}/gu, "").replace(/’/g, "'").toLowerCase();

	const state = {
		branch: "",
		raws: new Map(),        // chemin -> contenu du fichier de départ
		icons: null,            // où se trouve chaque événement dans CrowniclesIcons.ts
		names: {},              // Lang/fr/models.json
		effectIds: [],          // les altérations de la branche
		base: new Map(),        // id -> { text, effect, icons } de la branche
		events: new Map(),      // id -> { text, effect, icons } en cours ; un événement supprimé n'y est plus
		changed: new Set(),
		conflicts: new Set(),   // événements du brouillon qui ont aussi changé sur la branche
		invalid: new Map(),     // champs JSON illisibles : clé -> { id, label, text }
		selected: null,
		view: "edit",
		openChoices: new Set(),
		openOutcomes: new Set()
	};

	// ---------- Les noms du jeu ----------

	// Lib/src/types/Effect.ts
	const EFFECT_NAMES = {
		sleeping: "Endormi", drunk: "Ivre", freezing: "Gelé", feetHurt: "Mal aux pieds", hurt: "Blessé", sick: "Malade",
		jailed: "Enfermé", injured: "Gravement blessé", occupied: "Occupé", starving: "Affamé", confounded: "Étourdi",
		scared: "Apeuré", lost: "Perdu", fished: "Empoissonné", working: "Au travail", burning: "Brûlé", tired: "Fatigué",
		slow: "Ralenti", soaked: "Trempé", wellFed: "Repu", famished: "Famélique", hypothermia: "En hypothermie",
		terrified: "Terrorisé", deadDrunk: "Ivre mort", infectedWound: "Plaie infectée", feverish: "Fiévreux",
		weakened: "Affaibli", astray: "Égaré"
	};
	const NOT_GIVEN_EFFECTS = ["notStarted", "none", "dead", "healed"];

	// Les types de lieux que models.json laisse sans nom, ou avec le nom d'un autre.
	const MAP_TYPE_NAMES = {
		abyss: "Abysse", castleEntrance: "Entrée du château", castleThrone: "Salle du trône", cavern: "Caverne",
		continent: "Continent principal", creek: "Crique", pveExit: "Sortie de l'île", testZone: "Zone de test",
		blessedDoors: "Portes sacrées", icePeak: "Pic enneigé", undergroundLake: "Lac souterrain", dragonsNest: "Nid du dragon",
		hauntedHouse: "Maison hantée", mistyPath: "Sentier brumeux"
	};
	const MAP_ATTRIBUTES = {
		continent1: "Continent", king_castle: "Château du roi", haunted: "Zone hantée", main_continent: "Retour vers le continent",
		pve_island_entry: "Entrée d'une île", pve_island: "Île", pve_exit: "Sortie d'une île"
	};
	const EQUIPMENT = { weapon: "Une arme", heavyArmor: "Une armure lourde", light: "Rien de lourd" };
	const ONCE_PER = { day: "Jour", week: "Semaine", month: "Mois", year: "Année" };
	const TAGS = {
		moneyUsage: "Payé par le joueur", drinkAlcohol: "Boit de l'alcool", bigFeast: "Festin", meetGruffo: "Rencontre Gruffo",
		meetHermit: "Rencontre l'ermite"
	};
	const ITEM_CATEGORIES = ["arme", "armure", "potion", "objet"];
	const ITEM_RARITIES = ["basique", "commun", "peu commun", "exotique", "rare", "spécial", "épique", "légendaire", "mythique"];
	const MATERIAL_TYPES = {
		metal: "métal", alloy: "alliage", nature: "nature", spiritual: "spirituel", magic: "magie", leather: "cuir", rope: "corde",
		poison: "poison", explosive: "explosif", wood: "bois"
	};

	const petName = id => state.names.pets?.[`${id}_male`] ?? `familier ${id}`;
	const className = id => state.names.classes?.[id] ?? `classe ${id}`;
	const materialName = id => state.names.materials?.[id] ?? `matériau ${id}`;
	const effectName = id => EFFECT_NAMES[id] ?? id;
	const placeName = id => state.names.map_locations?.[id]?.name ?? `lieu ${id}`;
	const mapTypeName = id => MAP_TYPE_NAMES[id] ?? (state.names.map_types?.[id]?.name || id);

	const introVariants = entry => Object.keys(entry.text?.introVariants ?? {});
	const sortedOptions = (ids, name) => ids.map(id => [id, name(id)]).sort((a, b) => a[1].localeCompare(b[1], "fr"));

	const effectOptions = () => sortedOptions(state.effectIds, effectName);
	const placeOptions = () => sortedOptions(Object.keys(state.names.map_locations ?? {}), placeName);
	const mapTypeOptions = () => sortedOptions(Object.keys(state.names.map_types ?? {}).filter(id => id !== "testZone"), mapTypeName);
	const petTagOptions = () => Object.entries(state.names.petTags ?? {});
	const variantOptions = entry => introVariants(entry).map(key => [key, key]);
	const eventOptions = () => sortedIds().map(id => [id, `${id} · ${excerpt(state.events.get(id)?.text?.text, 60)}`]);

	function excerpt(text, length) {
		const short = plain(text);
		return short.length > length ? `${short.slice(0, length).trimEnd()}…` : short;
	}

	/** « de 10 à 20 », « 600 ou plus », « 230 ou moins ». */
	function rangeText(range, format = number) {
		const { min, max } = range ?? {};
		if (min !== undefined && max !== undefined) {
			return min === max ? format(min) : `${format(min)} à ${format(max)}`;
		}
		return min !== undefined ? `${format(min)} ou plus` : max !== undefined ? `${format(max)} ou moins` : "sans borne";
	}

	const rarityText = (rarity, names) => rarity ? ` (${rangeText(rarity, value => names?.[value] ?? number(value))})` : "";

	function materialsText(value) {
		return [value].flat().map(({ ids, type, rarity, quantity }) => {
			const count = typeof quantity === "object" ? rangeText(quantity) : quantity;
			const what = [
				ids && ids.map(materialName).join(" ou "),
				type && `matériau de type ${MATERIAL_TYPES[type] ?? type}`
			].filter(Boolean).join(", ") || "matériau";
			return `${count === undefined ? "" : `${count} × `}${what}${rarityText(rarity, state.names.materialRarityNames)}`;
		}).join(" et ");
	}

	function itemText({ category, rarity }) {
		return `${category === undefined ? "Objet au hasard" : `Au hasard : ${ITEM_CATEGORIES[category] ?? category}`}${rarityText(rarity, ITEM_RARITIES)}`;
	}

	function fightText({ monster, level, won, lost }) {
		const side = (word, value) => {
			const facts = value ? describe(value, FIGHT_FIELDS).map(fact => fact.text) : [];
			return facts.length ? ` · ${word} : ${facts.join(", ")}` : "";
		};
		return `Combat : ${state.names.monsters?.[monster]?.name ?? monster ?? "monstre à choisir"}, niveau ${level ?? "?"}${side("gagné", won)}${side("perdu", lost)}`;
	}

	const tracesText = traces => traces.map(({ eventId, introVariant }) => `${introVariant} (événement ${eventId})`).join(", ");

	// ---------- Les champs du jeu ----------
	// type dit comment le champ se remplit, initial sa valeur quand on l'ajoute, text ce qu'on en lit d'un coup d'œil.

	const amount = (label, icon, unit = "", more = {}) => ({
		label, type: "number", unit, initial: 0, text: value => `${icon} ${signed(value)}${unit && ` ${unit}`}`, tone: value => value, ...more
	});
	const flag = (label, more = {}) => ({ label, type: "fixed", initial: true, ...more });
	const range = (label, format) => ({ label, type: "range", initial: {}, text: value => `${label} : ${rangeText(value, format)}` });
	const several = (label, options) => ({
		label, type: "several", options, initial: [], text: (value, entry) => {
			const names = new Map(options(entry));
			return `${label} : ${value.map(key => names.get(key) ?? key).join(", ")}`;
		}
	});
	const idList = (label, name) => ({ label, type: "ids", name, initial: [], text: value => `${label} : ${value.map(name).join(", ")}` });
	const words = (label, hint) => ({ label, type: "words", hint, initial: [], text: value => `${label} : ${value.join(", ")}` });
	const json = (label, initial, hint, text) => ({ label, type: "json", initial, hint, text: text ?? (value => `${label} : ${JSON.stringify(value)}`) });

	const EFFECT_FIELD = {
		label: "Altération", type: "select", options: effectOptions, initial: "occupied", text: value => `🎭 ${effectName(value)}`,
		hint: "Occupé dure le temps perdu ; les autres ont leur propre durée."
	};

	// Core/src/data/events/PossibilityOutcome.ts
	const OUTCOME_FIELDS = {
		health: amount("Vie", "❤️", "", { hint: "Le jeu la fait varier de 20 % autour de ce nombre." }),
		money: amount("Argent", "💰", "", { hint: "Varie de 20 %, sauf s’il est « payé par le joueur ». Le gain du trajet s’ajoute." }),
		energy: amount("Énergie de combat", "⚡"),
		karma: amount("Karma", "☯️"),
		gems: amount("Gemmes", "💎"),
		tokens: amount("Jetons", "🎟️"),
		petLove: amount("Amour du familier", "🐾"),
		bonusExperience: amount("Expérience en plus", "⭐", "XP", { hint: "S’ajoute à l’expérience calculée par le jeu." }),
		bonusPoints: amount("Points en plus", "🏅", "points", { hint: "S’ajoutent aux points du trajet." }),
		effect: EFFECT_FIELD,
		lostTime: amount("Temps perdu", "🕑", "min", { tone: () => -1, text: value => `🕑 ${number(value)} min perdues` }),
		timeGain: amount("Temps gagné sur le trajet", "⏩", "min", { text: value => `⏩ ${number(value)} min gagnées`, hint: "Demande une destination forcée, et le texte de l’arrivée." }),
		oneshot: flag("Mort immédiate", { text: () => "💀 Mort", tone: () => -1 }),
		useBed: flag("Dort dans un lit", { hint: "Impossible si le joueur a dormi dans un lit récemment." }),
		randomItem: json("Objet au hasard", {}, "category : 0 arme, 1 armure, 2 potion, 3 objet · rarity : { min, max } de 1 à 8", value => `🎁 ${itemText(value)}`),
		giveMaterials: json("Matériaux donnés", { ids: [1], quantity: 1 }, "ids, type ou rarity { min, max } · quantity", value => `📦 Reçoit ${materialsText(value)}`),
		consumeMaterials: json("Matériaux utilisés", { ids: [1], quantity: 1 }, "ids, type ou rarity { min, max } · quantity. Résultat impossible sans eux.", value => `📦 Utilise ${materialsText(value)}`),
		giveFood: json("Nourriture pour la guilde", { type: "commonFood", quantity: 1 }, "type : commonFood, herbivorousFood, carnivorousFood ou ultimateFood", ({ type, quantity }) => `🍽️ ${quantity} × ${state.names.foods?.[`${type}_capitalized`] ?? type}`),
		givePet: json("Familier donné", { petIds: [1] }, "petIds : un de ces familiers est tiré au hasard", ({ petIds }) => `🐾 Familier : ${(petIds ?? []).map(petName).join(" ou ")}`),
		randomPet: json("Familier au hasard", { rarity: { min: 1 } }, "rarity : { min, max }", ({ rarity }) => `🐾 Familier au hasard${rarityText(rarity)}`),
		condition: { label: "Seulement s’il a la place pour un familier", type: "fixed", initial: { canAcceptPet: true } },
		fight: json("Combat", { monster: "", level: 1, won: {}, lost: {} }, "monster : un fichier de Core/resources/monsters · won et lost : money, health, experience, effect, lostTime, randomItem", value => `⚔️ ${fightText(value)}`),
		nextEvent: { label: "Événement suivant", type: "select", numeric: true, options: eventOptions, initial: 1, text: value => `➡️ Événement ${value}` },
		mapLink: { label: "Trajet imposé", type: "number", initial: 1, hint: "Numéro d’un fichier de Core/resources/mapLinks", text: value => `🗺️ Trajet ${value}`, link: true },
		mapTypesDestination: several("Part vers", mapTypeOptions),
		mapTypesExcludeDestination: several("Ne part pas vers", mapTypeOptions),
		goBackToPreviousMap: flag("Fait demi-tour", { hint: "Ajoute aussi « Part vers », pour les fois où le demi-tour est impossible." }),
		avoidPreviousMap: flag("Ne revient pas d’où il vient"),
		forceStayInCity: flag("Reste en ville"),
		forceLeaveCity: flag("Doit quitter la ville"),
		introVariant: { label: "Change l’histoire en", type: "select", options: variantOptions, initial: "", text: value => `📖 Change l’histoire : ${value}`, hint: "La variante montrée la prochaine fois." },
		removeIntroVariant: flag("Remet l’histoire de départ", { hint: "Demande la condition « Histoire en cours »." }),
		tags: {
			...several("Étiquettes", () => Object.entries(TAGS)), text: value => value.map(tag => TAGS[tag] ?? tag).join(", "),
			hint: "Un paiement ne varie pas, et reste impossible avec un argent bloqué. Les autres servent aux missions."
		}
	};

	// Core/src/data/events/OutcomeRequirements.ts
	const REQUIREMENT_FIELDS = {
		level: range("Niveau"),
		attack: range("Attaque"),
		defense: range("Défense"),
		speed: range("Vitesse"),
		health: range("Vie"),
		energyPercent: range("Énergie de combat (%)", value => `${number(value)} %`),
		money: range("Argent"),
		karma: range("Karma"),
		cookingLevel: range("Niveau de cuisine"),
		weaponLevel: range("Niveau de l’arme"),
		armorLevel: range("Niveau de l’armure"),
		equipment: several("Porte", () => Object.entries(EQUIPMENT)),
		weaponTags: words("Type d’arme", "Une étiquette d’arme du jeu : ranged, fire, blunt…"),
		enchantment: json("Enchantement", { slot: "weapon", kinds: [] }, "slot : weapon ou armor · types · kinds · level { min, max }", ({ slot, types, kinds, level }) =>
			`Enchantement${slot ? ` de l’${slot === "armor" ? "armure" : "arme"}` : ""} : ${[...types ?? [], ...kinds ?? []].join(", ") || "au choix"}${level ? ` (niveau ${rangeText(level)})` : ""}`),
		materials: json("Matériaux possédés", { ids: [1] }, "ids, type ou rarity { min, max } · quantity { min, max }", value => `Possède ${materialsText(value)}`),
		hasPet: { label: "A un familier", type: "select", boolean: true, options: () => [["true", "Oui"], ["false", "Non"]], initial: true, text: value => value ? "A un familier" : "N’a pas de familier" },
		validPetTypeIds: idList("Familier", petName),
		excludedPetTypeIds: idList("Sauf le familier", petName),
		petTags: several("Familier qui", petTagOptions),
		petRarity: range("Rareté du familier"),
		validClassIds: idList("Classe", className),
		badges: words("Badge", "animal_lover, expert_expediteur, legendary_pet, master_chef, oracle_patron, top_glory…"),
		campaignCurrentMissionId: { label: "Mission de campagne en cours", type: "number", initial: 1, text: value => `Mission de campagne ${value}` },
		introVariant: { label: "Histoire en cours", type: "select", options: variantOptions, initial: "", text: value => `Histoire en cours : ${value}` },
		excludedIntroVariants: several("Sauf si l’histoire est", variantOptions),
		traces: json("Après un autre événement", [{ eventId: 1, introVariant: "" }], "Le joueur garde cette variante d’histoire d’un autre événement", value => `Après : ${tracesText(value)}`),
		excludedTraces: json("Sauf après un autre événement", [{ eventId: 1, introVariant: "" }], "", value => `Sauf après : ${tracesText(value)}`)
	};

	const FIGHT_FIELDS = {
		money: OUTCOME_FIELDS.money, health: OUTCOME_FIELDS.health, experience: OUTCOME_FIELDS.bonusExperience,
		effect: EFFECT_FIELD, lostTime: OUTCOME_FIELDS.lostTime, randomItem: OUTCOME_FIELDS.randomItem
	};

	// Core/src/data/events/PossibilityCondition.ts
	const CHOICE_FIELDS = {
		level: { label: "Niveau au moins", type: "number", initial: 1 },
		canAcceptPet: flag("A la place pour un familier")
	};

	// Core/src/data/events/BigEventTrigger.ts
	const DATE_NAMES = { month: "mois", day: "jour", hour: "heure", minute: "minute", second: "seconde", year: "année" };
	const TRIGGER_FIELDS = {
		mapId: { label: "Lieu", type: "select", numeric: true, options: placeOptions, initial: 1, text: placeName },
		mapAttributes: several("Région", () => Object.entries(MAP_ATTRIBUTES)),
		level: { label: "Au-dessus du niveau", type: "number", initial: 1, text: value => `Au-dessus du niveau ${value}` },
		oncePer: { label: "Une seule fois par", type: "select", options: () => Object.entries(ONCE_PER), initial: "day", text: value => `Une fois par ${(ONCE_PER[value] ?? value).toLowerCase()}` },
		date: json("Période", { month: { from: 1, to: 1 } }, "year, month, day, hour, minute ou second : { from, to }", value =>
			Object.entries(value).map(([scale, { from, to }]) => `${DATE_NAMES[scale] ?? scale} ${rangeText({ min: from, max: to }, String)}`).join(", ")),
		questSteps: json("Étape d’une quête", { questId: "", min: 0, max: 0 }, "questId, min, max", ({ questId, min, max }) => `Quête ${questId}, étape ${rangeText({ min, max })}`)
	};

	const FORMS = {
		outcome: { fields: OUTCOME_FIELDS, add: "Ajouter une conséquence…", empty: "Rien de spécial n’arrive au joueur.", skip: ["requirements"] },
		requirements: { fields: REQUIREMENT_FIELDS, add: "Ajouter une condition…", empty: "Tous les joueurs peuvent l’avoir." },
		choice: { fields: CHOICE_FIELDS, add: "Ajouter une condition…", empty: "Tous les joueurs voient ce choix." },
		trigger: { fields: TRIGGER_FIELDS, add: "Ajouter une condition…", empty: "Peut arriver partout, à tout moment." },
		root: { fields: { tags: OUTCOME_FIELDS.tags }, add: "Ajouter…", empty: "", skip: ["possibilities", "triggers"] }
	};

	/** Une clé que l'éditeur ne connaît pas encore : elle s'affiche et se modifie en JSON, sans rien perdre. */
	const fieldOf = (fields, key) => fields[key] ?? json(key, null, "Champ que l’éditeur ne connaît pas encore.");

	/** Ce que contient un objet du jeu, en clair : [{ text, tone }]. */
	function describe(value, fields, skip = [], entry = null) {
		return Object.keys(value ?? {}).filter(key => !skip.includes(key)).map(key => {
			const field = fieldOf(fields, key);
			let text = field.label;
			try {
				text = field.text?.(value[key], entry) ?? field.label;
			}
			catch {
				// Une valeur d'une forme inattendue : son nom suffit.
			}
			return { text, tone: field.tone?.(value[key]) ?? 0 };
		});
	}

	// ---------- Lire la branche ----------

	/** Lit des fichiers du jeu, seize à la fois. Un fichier absent vaut null. */
	async function readAll(branch, paths, onProgress) {
		const raws = new Map();
		const queue = [...paths];
		let done = 0;
		async function work() {
			while (queue.length) {
				const path = queue.shift();
				raws.set(path, await GameData.text(branch, path));
				onProgress(++done, paths.length);
			}
		}
		await Promise.all(Array.from({ length: Math.min(AT_ONCE, paths.length) }, work));
		return raws;
	}

	let loading = 0;

	async function load(branch) {
		const run = ++loading;
		flushDraft();
		$("workspace").hidden = $("localFiles").hidden = true;
		state.base = new Map();
		state.events = new Map();
		state.changed = new Set();
		renderState();
		Tools.message($("message"), "Lecture des textes du jeu…", "loading");
		try {
			const raws = await readAll(branch, [TEXTS, ICONS, MODELS], () => {});
			const ids = Object.keys(JSON.parse(raws.get(TEXTS)));
			const effects = await readAll(branch, ids.map(effectPath), (done, total) => {
				if (run === loading) {
					Tools.message($("message"), `Lecture des événements… ${done} sur ${total}`, "loading");
				}
			});
			if (run !== loading) {
				return;
			}
			state.branch = branch;
			open(new Map([...raws, ...effects]));
		}
		catch (error) {
			if (run === loading) {
				Tools.message($("message"), `Impossible de lire la branche ${branch}. ${error.message}`, "error");
			}
		}
	}

	/** Prépare l'éditeur à partir des fichiers, puis reprend le brouillon de la branche. */
	function open(raws) {
		const texts = JSON.parse(raws.get(TEXTS));
		const icons = parseIcons(raws.get(ICONS));
		const names = JSON.parse(raws.get(MODELS));
		const base = new Map(Object.keys(texts).map(id => {
			const effect = raws.get(effectPath(id));
			return [id, { text: texts[id], effect: effect ? JSON.parse(effect) : null, icons: icons.events[id] ?? null }];
		}));
		// Un fichier local peut décrire un événement qui n'a pas encore de texte.
		for (const [path, raw] of raws) {
			const id = path.match(/\/(\d+)\.json$/)?.[1];
			if (id && !base.has(id)) {
				base.set(id, { text: null, effect: JSON.parse(raw), icons: icons.events[id] ?? null });
			}
		}
		Object.assign(state, {
			raws, icons, names, base,
			events: new Map([...base].map(([id, entry]) => [id, structuredClone(entry)])),
			effectIds: icons.effectIds,
			changed: new Set(), conflicts: new Set(), invalid: new Map(), openChoices: new Set(), openOutcomes: new Set()
		});
		const restored = restoreDraft();
		$("workspace").hidden = $("localFiles").hidden = false;
		if (restored.failed) {
			Tools.message($("message"), "Le brouillon gardé dans ce navigateur est illisible : il a été laissé de côté.", "error");
		}
		else if (restored.count) {
			Tools.message($("message"), `Ton brouillon ${restored.when} est repris : ${plural(restored.count, "événement")} en cours.${state.conflicts.size
				? ` Attention, ${[...state.conflicts].join(", ")} ${state.conflicts.size > 1 ? "ont" : "a"} aussi changé sur la branche depuis : relis avant d’exporter.` : ""}`, state.conflicts.size ? "error" : "success");
		}
		else {
			Tools.message($("message"), "");
		}
		const wanted = new URLSearchParams(location.search).get("event");
		const known = id => state.events.has(id) || state.base.has(id);
		const first = matchMedia("(min-width: 901px)").matches ? sortedIds()[0] : null;
		renderState();
		select([wanted, state.selected].find(known) ?? first ?? null);
	}

	/** Lit le bloc « events: { … } » de CrowniclesIcons.ts et note où est écrit chaque événement. */
	function parseIcons(raw) {
		const start = raw.indexOf("{", raw.search(/\bevents:\s*\{\s*\d+\s*:/));
		const end = matchBrace(raw, start);
		if (start < 0 || end < 0) {
			throw new Error("Les emojis des événements sont introuvables dans CrowniclesIcons.ts.");
		}
		const events = {};
		const spans = [];
		const entry = /(\d+)\s*:\s*\{/g;
		entry.lastIndex = start + 1;
		for (let match = entry.exec(raw); match && match.index < end; match = entry.exec(raw)) {
			const close = matchBrace(raw, entry.lastIndex - 1);
			events[match[1]] = literalToObject(raw.slice(entry.lastIndex - 1, close + 1));
			spans.push({ id: match[1], text: raw.slice(match.index, close + 1) });
			entry.lastIndex = close + 1;
		}
		// Le premier bloc « effects: { » avec des emojis ; les autres ne font que décrire son type.
		const effects = raw.match(/\beffects:\s*\{([^{}]*"[^{}]*)\}/)?.[1] ?? "";
		const effectIds = [...effects.matchAll(/(\w+)\s*:\s*"/g)].map(match => match[1]).filter(id => !NOT_GIVEN_EFFECTS.includes(id));
		return { raw, events, spans, effectIds, before: raw.slice(0, start + 1), after: raw.slice(raw.slice(0, end).trimEnd().length) };
	}

	function matchBrace(text, from) {
		let depth = 0;
		let quote = "";
		for (let i = from; i >= 0 && i < text.length; i++) {
			const character = text[i];
			if (quote) {
				if (character === "\\") {
					i++;
				}
				else if (character === quote) {
					quote = "";
				}
			}
			else if (character === "\"" || character === "'" || character === "`") {
				quote = character;
			}
			else if (character === "{") {
				depth++;
			}
			else if (character === "}" && --depth === 0) {
				return i;
			}
		}
		return -1;
	}

	/** Un objet TypeScript simple, clés sans guillemets, en objet. */
	const literalToObject = source => JSON.parse(source
		.replace(/([{,]\s*)([\w$]+)\s*:/g, "$1\"$2\":")
		.replace(/,(\s*\})/g, "$1"));

	// ---------- Écrire les fichiers ----------

	const pretty = value => JSON.stringify(value, null, 2);

	/** Range un nouvel identifiant à sa place : les fichiers du jeu les trient comme du texte (1, 10, 11, 2). */
	function withNewIds(order, ids) {
		const result = [...order];
		for (const id of ids.filter(candidate => !order.includes(candidate))) {
			const next = result.findIndex(other => other > id);
			result.splice(next < 0 ? result.length : next, 0, id);
		}
		return result;
	}

	function textsFile() {
		const raw = state.raws.get(TEXTS);
		const written = [...raw.matchAll(/^ {2}"([^"]+)"\s*:/gm)].map(match => match[1]);
		const ids = [...state.events].filter(([, entry]) => entry.text).map(([id]) => id);
		const body = withNewIds(written, ids).filter(id => ids.includes(id))
			.map(id => `  ${JSON.stringify(id)}: ${pretty(state.events.get(id).text).replace(/\n/g, "\n  ")}`);
		return `{\n${body.join(",\n")}\n}${raw.endsWith("\n") ? "\n" : ""}`;
	}

	function iconsFile() {
		const written = new Map(state.icons.spans.map(({ id, text }) => [id, text]));
		const ids = [...state.events].filter(([, entry]) => entry.icons).map(([id]) => id);
		const entries = withNewIds([...written.keys()], ids).filter(id => ids.includes(id)).map(id => {
			const { icons } = state.events.get(id);
			return `\n\t\t${same(icons, state.base.get(id)?.icons) ? written.get(id) : iconsEntry(id, icons)}`;
		});
		return `${state.icons.before}${entries.join(",")}${state.icons.after}`;
	}

	function iconsEntry(id, icons) {
		const lines = Object.entries(icons).map(([name, value]) => {
			if (typeof value === "string") {
				return `\t\t\t${name}: ${JSON.stringify(value)}`;
			}
			const outcomes = Object.entries(value).map(([key, emoji]) => `${key}: ${JSON.stringify(emoji)}`);
			return outcomes.length < 2
				? `\t\t\t${name}: { ${outcomes.join("")} }`
				: `\t\t\t${name}: {\n${outcomes.map(line => `\t\t\t\t${line}`).join(",\n")}\n\t\t\t}`;
		});
		return `${id}: {\n${lines.join(",\n")}\n\t\t}`;
	}

	/** Les fichiers modifiés : [{ path, before, after }], null pour un fichier absent. */
	function changedFiles() {
		const ids = [...state.changed].sort((a, b) => a - b);
		const differs = part => ids.some(id => !same(state.base.get(id)?.[part] ?? null, state.events.get(id)?.[part] ?? null));
		const files = [];
		if (differs("text")) {
			files.push({ path: TEXTS, before: state.raws.get(TEXTS), after: textsFile() });
		}
		for (const id of ids) {
			const before = state.base.get(id)?.effect ?? null;
			const after = state.events.get(id)?.effect ?? null;
			if (same(before, after)) {
				continue;
			}
			const raw = state.raws.get(effectPath(id)) ?? null;
			files.push({ path: effectPath(id), before: raw, after: after && pretty(after) + (raw === null || raw.endsWith("\n") ? "\n" : "") });
		}
		if (differs("icons")) {
			files.push({ path: ICONS, before: state.icons.raw, after: iconsFile() });
		}
		return files;
	}

	// ---------- Le patch ----------

	const CONTEXT = 3;
	const NO_NEWLINE = "\n\\ No newline at end of file";

	/** Les lignes d'un fichier. La marque de fin sans retour à la ligne fait partie de la dernière : la perdre est un changement. */
	function linesOf(text) {
		if (!text) {
			return [];
		}
		const lines = text.split("\n");
		if (lines.at(-1) === "") {
			lines.pop();
		}
		else {
			lines.push(lines.pop() + NO_NEWLINE);
		}
		return lines;
	}

	/** Le plus court chemin d'une version à l'autre (Myers), en lignes préfixées de « », « - » ou « + ». */
	function diffLines(before, after) {
		let head = 0;
		while (head < before.length && head < after.length && before[head] === after[head]) {
			head++;
		}
		let tail = 0;
		while (tail < before.length - head && tail < after.length - head && before.at(-1 - tail) === after.at(-1 - tail)) {
			tail++;
		}
		const a = before.slice(head, before.length - tail);
		const b = after.slice(head, after.length - tail);
		return [
			...before.slice(0, head).map(line => ` ${line}`),
			...diffMiddle(a, b),
			...before.slice(before.length - tail).map(line => ` ${line}`)
		];
	}

	function diffMiddle(a, b) {
		const limit = Math.min(a.length + b.length, 3000);
		const size = 2 * limit + 3;
		const reach = new Int32Array(size);
		const middle = limit + 1;
		const steps = [];
		for (let d = 0; d <= limit; d++) {
			steps.push(reach.slice(middle - d - 1, middle + d + 2));
			for (let k = -d; k <= d; k += 2) {
				const down = k === -d || k !== d && reach[middle + k - 1] < reach[middle + k + 1];
				let x = down ? reach[middle + k + 1] : reach[middle + k - 1] + 1;
				while (x < a.length && x - k < b.length && a[x] === b[x - k]) {
					x++;
				}
				reach[middle + k] = x;
				if (x >= a.length && x - k >= b.length) {
					return walkBack(a, b, steps);
				}
			}
		}
		// Deux versions sans rapport : tout remplacer reste un patch valable.
		return [...a.map(line => `-${line}`), ...b.map(line => `+${line}`)];
	}

	function walkBack(a, b, steps) {
		const lines = [];
		let x = a.length;
		let y = b.length;
		for (let d = steps.length - 1; d >= 0; d--) {
			const reach = k => steps[d][k + d + 1];
			const k = x - y;
			const down = k === -d || k !== d && reach(k - 1) < reach(k + 1);
			const previousK = down ? k + 1 : k - 1;
			const previousX = d === 0 ? 0 : reach(previousK);
			const previousY = d === 0 ? 0 : previousX - previousK;
			while (x > previousX && y > previousY) {
				lines.push(` ${a[--x]}`);
				y--;
			}
			if (d > 0) {
				lines.push(down ? `+${b[--y]}` : `-${a[--x]}`);
			}
		}
		return lines.reverse();
	}

	/** Le patch d'un fichier, tel que « git apply » le lit. */
	function filePatch({ path, before, after }) {
		const lines = diffLines(linesOf(before), linesOf(after));
		const kept = lines.map(() => false);
		lines.forEach((line, index) => {
			if (line[0] !== " ") {
				kept.fill(true, Math.max(0, index - CONTEXT), index + CONTEXT + 1);
			}
		});
		const out = [`diff --git a/${path} b/${path}`];
		if (before === null) {
			out.push("new file mode 100644");
		}
		if (after === null) {
			out.push("deleted file mode 100644");
		}
		out.push(before === null ? "--- /dev/null" : `--- a/${path}`, after === null ? "+++ /dev/null" : `+++ b/${path}`);
		let oldLine = 0;
		let newLine = 0;
		for (let index = 0; index < lines.length;) {
			const from = index;
			while (index < lines.length && kept[index] === kept[from]) {
				index++;
			}
			const block = lines.slice(from, index);
			const oldCount = block.filter(line => line[0] !== "+").length;
			const newCount = block.filter(line => line[0] !== "-").length;
			if (kept[from]) {
				out.push(`@@ -${oldLine + (oldCount ? 1 : 0)},${oldCount} +${newLine + (newCount ? 1 : 0)},${newCount} @@`, ...block);
			}
			oldLine += oldCount;
			newLine += newCount;
		}
		return `${out.join("\n")}\n`;
	}

	function exportPatch() {
		if (state.invalid.size) {
			showChanges();
			return;
		}
		const name = `evenements-${state.branch.replace(/[^\w.-]+/g, "-")}.patch`;
		Tools.download(name, changedFiles().map(filePatch).join(""), "text/x-patch");
		Tools.message($("message"), `${name} est téléchargé. Dans le dossier du jeu, sur la branche ${state.branch} à jour, lance : git apply ~/Downloads/${name}`, "success");
		$("message").scrollIntoView({ block: "center" });
	}

	// ---------- Le brouillon ----------

	let saveTimer = 0;
	let draftKept = true;

	/** Le brouillon ne garde que les événements modifiés, avec leur version de départ pour voir si la branche a bougé. */
	function saveDraft() {
		clearTimeout(saveTimer);
		saveTimer = 0;
		const key = DRAFT_PREFIX + state.branch;
		try {
			if (!state.changed.size) {
				localStorage.removeItem(key);
			}
			else {
				const events = Object.fromEntries([...state.changed].map(id => [id, { base: state.base.get(id) ?? null, now: state.events.get(id) ?? null }]));
				localStorage.setItem(key, JSON.stringify({ at: Date.now(), selected: state.selected, events }));
			}
			draftKept = true;
		}
		catch {
			draftKept = false;
		}
		renderState();
	}

	function flushDraft() {
		if (saveTimer) {
			saveDraft();
		}
	}

	function restoreDraft() {
		const none = { count: 0 };
		try {
			const draft = JSON.parse(localStorage.getItem(DRAFT_PREFIX + state.branch));
			if (!draft) {
				return none;
			}
			for (const [id, { base, now }] of Object.entries(draft.events)) {
				const current = state.base.get(id) ?? null;
				// Déjà sur la branche : ce changement a été fusionné.
				if (same(current, now)) {
					continue;
				}
				if (!same(current, base)) {
					state.conflicts.add(id);
				}
				if (now) {
					state.events.set(id, now);
				}
				else {
					state.events.delete(id);
				}
				state.changed.add(id);
			}
			state.selected = draft.selected;
			const when = new Date(draft.at).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
			return { count: state.changed.size, when: `du ${when}` };
		}
		catch {
			return { count: 0, failed: true };
		}
	}

	// ---------- Modifier ----------

	const getAt = (entry, path) => path.reduce((value, key) => value?.[key], entry);

	/** Écrit une valeur et crée les objets qui manquent en chemin. */
	function setAt(entry, path, value) {
		const keys = [...path];
		const last = keys.pop();
		const parent = keys.reduce((object, key) => object[key] ??= {}, entry);
		parent[last] = value;
	}

	function removeAt(entry, path) {
		const parent = getAt(entry, path.slice(0, -1));
		if (Array.isArray(parent)) {
			parent.splice(path.at(-1), 1);
		}
		else if (parent) {
			delete parent[path.at(-1)];
		}
	}

	/** Met une clé en tête, comme les fichiers du jeu le font pour les conditions. */
	function putFirst(entry, path, key) {
		const object = getAt(entry, path);
		setAt(entry, path, { [key]: object[key], ...object });
	}

	/** À appeler après chaque changement d'un événement. */
	function touch(id) {
		// « Annuler » rendrait l'événement d'avant la suppression, sans ce qu'on écrit maintenant.
		if ($("toast").dataset.id === id) {
			$("toast").hidden = true;
		}
		if (same(state.base.get(id) ?? null, state.events.get(id) ?? null)) {
			state.changed.delete(id);
			state.conflicts.delete(id);
		}
		else {
			state.changed.add(id);
		}
		renderState();
		renderListItem(id);
		renderEventState(id);
		clearTimeout(saveTimer);
		saveTimer = setTimeout(saveDraft, 600);
	}

	const invalidKey = (id, path) => JSON.stringify([id, ...path]);

	/** Oublie les champs JSON illisibles d'un événement dont la forme a changé. */
	function forgetInvalid(id) {
		for (const [key, value] of state.invalid) {
			if (value.id === id) {
				state.invalid.delete(key);
			}
		}
	}

	/** Change la forme d'un événement (supprimer, rétablir) en laissant quelques secondes pour revenir en arrière. */
	function changeWithUndo(id, message, change) {
		const before = structuredClone(state.events.get(id));
		change();
		forgetInvalid(id);
		touch(id);
		renderList();
		renderEditor();
		toast(id, message, () => {
			if (before) {
				state.events.set(id, before);
			}
			else {
				state.events.delete(id);
			}
			touch(id);
			renderList();
			select(id);
		});
	}

	let toastTimer = 0;

	function toast(id, text, onUndo) {
		const element = $("toast");
		element.dataset.id = id;
		element.innerHTML = `<span>${esc(text)}</span><button class="tool-button tool-button--secondary tool-button--small" type="button">Annuler</button>`;
		element.querySelector("button").addEventListener("click", () => {
			element.hidden = true;
			onUndo();
		});
		element.hidden = false;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => {
			element.hidden = true;
		}, 9000);
	}

	function addOutcome(id, name) {
		const entry = state.events.get(id);
		const keys = ["text", "effect"].flatMap(part => Object.keys(entry[part]?.possibilities?.[name]?.outcomes ?? {})).map(Number);
		const key = String(Math.max(-1, ...keys) + 1);
		setAt(entry, ["text", "possibilities", name, "outcomes", key], "");
		setAt(entry, ["effect", "possibilities", name, "outcomes", key], {});
		if (name === END) {
			setAt(entry, ["icons", END, key], "");
		}
		state.openOutcomes.add(`${id}/${name}/${key}`);
		touch(id);
		renderEditor();
		$("editor").querySelector(`[data-outcome="${CSS.escape(`${name}/${key}`)}"] textarea`)?.focus();
	}

	function deleteOutcome(id, name, key) {
		changeWithUndo(id, `Résultat ${key} supprimé.`, () => {
			const entry = state.events.get(id);
			for (const path of [["text", "possibilities", name, "outcomes", key], ["effect", "possibilities", name, "outcomes", key], ...name === END ? [["icons", END, key]] : []]) {
				removeAt(entry, path);
			}
			removeOutcomeText(entry, name, "fights", key);
			removeOutcomeText(entry, name, "timeGains", key);
		});
	}

	function removeOutcomeText(entry, name, kind, key) {
		const path = ["text", "possibilities", name, kind];
		removeAt(entry, [...path, key]);
		if (getAt(entry, path) && !Object.keys(getAt(entry, path)).length) {
			removeAt(entry, path);
		}
	}

	/** Ajoute une clé avant « end », qui reste la dernière. */
	function insertBeforeEnd(object, key, value) {
		const { [END]: end, ...others } = object;
		return { ...others, [key]: value, ...end === undefined ? {} : { [END]: end } };
	}

	function deleteChoice(id, name) {
		changeWithUndo(id, `Choix « ${name} » supprimé.`, () => {
			const entry = state.events.get(id);
			for (const path of [["text", "possibilities", name], ["effect", "possibilities", name], ["icons", name]]) {
				removeAt(entry, path);
			}
		});
	}

	function addField(form, key) {
		const { id, path, kind } = formOf(form);
		const entry = state.events.get(id);
		const field = FORMS[kind].fields[key];
		setAt(entry, [...path, key], structuredClone(field.initial));
		if (kind === "requirements" && path.length === 6 && Object.keys(getAt(entry, path)).length === 1) {
			putFirst(entry, path.slice(0, -1), "requirements");
		}
		if (kind === "outcome") {
			const [, , name, , outcome] = path;
			if (key === "fight") {
				setAt(entry, ["text", "possibilities", name, "fights", outcome], { won: "", lost: "" });
				// Un combat demande de l'énergie (EventJSONValidation.test.ts).
				if (!(getAt(entry, [...path, "requirements", "energyPercent"])?.min >= 1)) {
					setAt(entry, [...path, "requirements", "energyPercent"], { ...getAt(entry, [...path, "requirements", "energyPercent"]), min: 1 });
					putFirst(entry, path, "requirements");
				}
			}
			if (key === "timeGain") {
				setAt(entry, ["text", "possibilities", name, "timeGains", outcome], "");
			}
		}
		touch(id);
		renderAround(form);
		[...$("editor").querySelectorAll(".form")].find(element => element.dataset.path === form.dataset.path)
			?.querySelector(`[data-key="${CSS.escape(key)}"] [data-control]`)?.focus();
	}

	function removeField(form, key) {
		const { id, path, kind } = formOf(form);
		const entry = state.events.get(id);
		state.invalid.delete(invalidKey(id, [...path, key]));
		removeAt(entry, [...path, key]);
		if (["requirements", "choice"].includes(kind) && !Object.keys(getAt(entry, path)).length) {
			removeAt(entry, path);
		}
		if (kind === "outcome" && (key === "fight" || key === "timeGain")) {
			removeOutcomeText(entry, path[2], key === "fight" ? "fights" : "timeGains", path[4]);
		}
		touch(id);
		renderAround(form);
	}

	const formOf = form => ({ id: state.selected, path: JSON.parse(form.dataset.path), kind: form.dataset.kind });

	/** La valeur saisie dans un champ, ou undefined s'il est vide. Un JSON illisible lève une erreur. */
	function readField(row, field) {
		const controls = [...row.querySelectorAll("[data-control]")];
		const asNumber = control => control.value.trim() === "" || Number.isNaN(control.valueAsNumber) ? undefined : control.valueAsNumber;
		switch (field.type) {
			case "number":
				return asNumber(controls[0]);
			case "range": {
				const [min, max] = controls.map(asNumber);
				return { ...min === undefined ? {} : { min }, ...max === undefined ? {} : { max } };
			}
			case "select":
				return field.numeric ? Number(controls[0].value) : field.boolean ? controls[0].value === "true" : controls[0].value;
			case "several":
				return controls.filter(control => control.checked).map(control => control.value);
			case "ids":
				return (controls[0].value.match(/\d+/g) ?? []).map(Number);
			case "words":
				return controls[0].value.split(",").map(word => word.trim()).filter(Boolean);
			default:
				return JSON.parse(controls[0].value);
		}
	}

	function commitField(control) {
		const row = control.closest("[data-key]");
		const form = control.closest(".form");
		const { id, path, kind } = formOf(form);
		const key = row.dataset.key;
		const field = fieldOf(FORMS[kind].fields, key);
		const entry = state.events.get(id);
		const invalid = invalidKey(id, [...path, key]);
		const error = row.querySelector(".field__error");
		try {
			const value = readField(row, field);
			if (value === undefined) {
				removeAt(entry, [...path, key]);
			}
			else {
				setAt(entry, [...path, key], value);
			}
			state.invalid.delete(invalid);
			control.removeAttribute("aria-invalid");
			if (error) {
				error.textContent = "";
			}
		}
		catch {
			state.invalid.set(invalid, { id, label: field.label, text: control.value });
			control.setAttribute("aria-invalid", "true");
			error.textContent = "JSON illisible : cette valeur n’est pas prise en compte.";
		}
		const preview = row.querySelector(".field__preview");
		if (preview) {
			fillPreview(preview, field, getAt(entry, [...path, key]), entry);
		}
		if (kind === "outcome" || kind === "requirements") {
			renderOutcomeHead(control.closest(".outcome"));
		}
		else if (kind === "trigger") {
			$("editor").querySelector(".event-head p").textContent = placesOf(entry);
		}
		touch(id);
	}

	// ---------- Vérifier ----------

	/** Ce qu'il reste à corriger dans un événement, d'après les tests du jeu (EventJSONValidation, EventIcons). */
	function problemsOf(id) {
		const entry = state.events.get(id);
		if (!entry) {
			return [];
		}
		const problems = [...state.invalid.values()].filter(value => value.id === id).map(value => `Le champ « ${value.label} » contient un JSON illisible.`);
		const missing = text => typeof text !== "string" || !text.trim();
		if (missing(entry.text?.text)) {
			problems.push("L’histoire est vide.");
		}
		const names = choiceNames(entry);
		const left = new Set(names.flatMap(name => Object.values(entry.effect?.possibilities?.[name]?.outcomes ?? {})).map(outcome => outcome.introVariant).filter(Boolean));
		if (!names.includes(END)) {
			problems.push("Il manque ce qui arrive sans réponse du joueur (le choix « end »).");
		}
		for (const name of names) {
			const texts = entry.text?.possibilities?.[name];
			const choice = entry.effect?.possibilities?.[name];
			const label = name === END ? "Sans réponse" : `« ${plain(texts?.text) || name} »`;
			if (name !== END && missing(texts?.text)) {
				problems.push(`Choix ${name} : le texte du bouton est vide.`);
			}
			if (name !== END && (typeof entry.icons?.[name] !== "string" || !entry.icons[name])) {
				problems.push(`${label} : l’emoji est à choisir.`);
			}
			const keys = outcomeKeys(entry, name);
			if (!keys.length) {
				problems.push(`${label} : il n’y a aucun résultat.`);
			}
			for (const key of keys) {
				const outcome = choice?.outcomes?.[key] ?? {};
				const required = outcome.requirements ?? {};
				const say = text => problems.push(`${label}, résultat ${key} : ${text}`);
				if (missing(texts?.outcomes?.[key])) {
					say("le texte est vide.");
				}
				if (name === END && !entry.icons?.[END]?.[key]) {
					say("l’emoji est à choisir.");
				}
				for (const [requirement, value] of Object.entries(required)) {
					if (REQUIREMENT_FIELDS[requirement]?.type === "range" && value.min === undefined && value.max === undefined) {
						say(`la condition « ${REQUIREMENT_FIELDS[requirement].label} » n’a ni minimum ni maximum.`);
					}
					if (Array.isArray(value) && !value.length) {
						say(`la condition « ${fieldOf(REQUIREMENT_FIELDS, requirement).label} » est vide.`);
					}
				}
				if (outcome.fight) {
					const fightTexts = texts?.fights?.[key];
					if (!state.names.monsters?.[outcome.fight.monster]) {
						say("le monstre du combat n’existe pas.");
					}
					if (!(required.energyPercent?.min >= 1)) {
						say("un combat demande au moins 1 % d’énergie de combat.");
					}
					if (missing(fightTexts?.won) || missing(fightTexts?.lost)) {
						say("il manque le texte du combat gagné ou perdu.");
					}
				}
				if (outcome.timeGain && missing(texts?.timeGains?.[key])) {
					say("il manque le texte du temps gagné.");
				}
				if (outcome.introVariant !== undefined && missing(entry.text?.introVariants?.[outcome.introVariant])) {
					say("la variante de l’histoire à laisser n’existe pas.");
				}
				if ([required.introVariant, ...required.excludedIntroVariants ?? []].some(variant => variant !== undefined && !left.has(variant))) {
					say("il parle d’une variante de l’histoire qu’aucun résultat ne laisse.");
				}
				if (outcome.removeIntroVariant && required.introVariant === undefined) {
					say("pour remettre l’histoire de départ, il faut la condition « Histoire en cours ».");
				}
			}
			if (name === END && keys.length && !keys.some(key => isForAnyPlayer(choice?.outcomes?.[key] ?? {}))) {
				problems.push("Sans réponse : il faut un résultat que tous les joueurs peuvent avoir.");
			}
		}
		return problems;
	}

	function isForAnyPlayer(outcome) {
		return !["condition", "consumeMaterials", "useBed", "avoidPreviousMap"].some(key => outcome[key])
			&& Object.keys(outcome.requirements ?? {}).every(key => key === "excludedIntroVariants")
			&& !outcome.tags?.includes("moneyUsage");
	}

	// ---------- La liste ----------

	const sortedIds = () => [...new Set([...state.base.keys(), ...state.events.keys()])].sort((a, b) => a - b);
	const choiceNames = entry => [...new Set(["text", "effect"].flatMap(part => Object.keys(entry[part]?.possibilities ?? {})))];
	const outcomeKeys = (entry, name) => [...new Set(["text", "effect"].flatMap(part => Object.keys(entry[part]?.possibilities?.[name]?.outcomes ?? {})))].sort((a, b) => a - b);

	/** L'événement tel qu'on le montre : le dernier état connu s'il est supprimé. */
	const shown = id => state.events.get(id) ?? state.base.get(id);

	function placesOf(entry) {
		const triggers = entry.effect?.triggers ?? [];
		const places = triggers.map(trigger => trigger.mapId ? placeName(trigger.mapId) : trigger.mapAttributes?.map(key => MAP_ATTRIBUTES[key] ?? key).join(", ") ?? "Partout");
		return [...new Set(places)].join(", ") || "Jamais au hasard";
	}

	function matches(id, words) {
		const entry = shown(id);
		const choices = Object.values(entry.text?.possibilities ?? {});
		const text = searchable([id, placesOf(entry), entry.text?.text, ...Object.values(entry.text?.introVariants ?? {}),
			...choices.flatMap(choice => [choice.text, ...Object.values(choice.outcomes ?? {})])].join(" "));
		return words.every(word => text.includes(word));
	}

	const itemContent = id => {
		const entry = shown(id);
		const badge = !state.events.has(id) ? "<span class=\"tool-badge tool-badge--red\">Supprimé</span>"
			: !state.base.has(id) ? "<span class=\"tool-badge tool-badge--green\">Nouveau</span>"
				: state.changed.has(id) ? "<span class=\"tool-badge tool-badge--gold\">Modifié</span>" : "";
		return `<span class="event-item__head"><span class="event-item__number">${esc(id)}</span><strong>${esc(placesOf(entry))}</strong>${badge}</span>
			<span class="event-item__text">${esc(excerpt(entry.text?.text, 110) || "Sans texte")}</span>`;
	};

	function renderList() {
		const query = searchable($("search").value);
		const onlyChanged = $("onlyChanged").checked;
		// Un nombre seul cherche un numéro : « 1 » ne doit pas sortir tous les textes qui contiennent un 1.
		const words = query.split(" ").filter(Boolean);
		const ids = sortedIds().filter(id => (!onlyChanged || state.changed.has(id)) && (/^\d+$/.test(query) ? id.startsWith(query) : matches(id, words)));
		$("list").innerHTML = ids.map(id => `<button class="event-item" type="button" data-id="${esc(id)}"${id === state.selected ? " aria-current=\"true\"" : ""}>${itemContent(id)}</button>`).join("")
			|| `<p class="tool-empty">${onlyChanged && !state.changed.size ? "Tu n’as encore rien modifié." : "Aucun événement ne correspond."}</p>`;
	}

	const listItem = id => $("list").querySelector(`[data-id="${CSS.escape(id)}"]`);

	function renderListItem(id) {
		const item = listItem(id);
		if (item) {
			item.innerHTML = itemContent(id);
		}
	}

	function select(id) {
		state.selected = id;
		$("workspace").classList.toggle("workspace--open", id !== null);
		const url = new URL(location.href);
		if (id === null) {
			url.searchParams.delete("event");
		}
		else {
			url.searchParams.set("event", id);
			if (!state.openChoices.size || ![...state.openChoices].some(key => key.startsWith(`${id}/`))) {
				state.openChoices.add(`${id}/${choiceNames(shown(id))[0]}`);
			}
		}
		history.replaceState(null, "", url);
		renderList();
		renderEditor();
		if (id !== null) {
			const item = listItem(id);
			const list = $("list");
			if (item && (item.offsetTop < list.scrollTop || item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight)) {
				list.scrollTop = item.offsetTop;
			}
		}
	}

	/** Ouvre un événement et remonte à son début s'il est hors de l'écran. */
	function goTo(id) {
		select(id);
		const top = $("workspace").getBoundingClientRect().top;
		if (top < 0) {
			$("workspace").scrollIntoView();
		}
		$("editor").focus({ preventScroll: true });
	}

	function step(direction) {
		const ids = [...$("list").querySelectorAll("[data-id]")].map(item => item.dataset.id);
		const position = ids.indexOf(state.selected);
		const next = ids[position + direction];
		if (position >= 0 && next !== undefined) {
			goTo(next);
		}
	}

	// ---------- L'éditeur ----------

	const area = (path, value, label, rows = 2) =>
		`<textarea class="text-area" rows="${rows}" data-text="${esc(JSON.stringify(path))}" aria-label="${esc(label)}">${esc(value)}</textarea>`;

	const labelled = (label, content, more = "") => `<div class="block"><span class="block__label">${label}</span>${content}${more}</div>`;

	/** Les zones de texte prennent la hauteur de leur contenu. */
	function growAreas(root) {
		if (CSS.supports("field-sizing", "content")) {
			return;
		}
		root.querySelectorAll(".text-area").forEach(grow);
	}

	function grow(element) {
		element.style.height = "auto";
		element.style.height = `${element.scrollHeight + 2}px`;
	}

	function renderEditor() {
		const id = state.selected;
		const editor = $("editor");
		if (id === null) {
			editor.innerHTML = "<div class=\"tool-empty\"><p>Choisis un événement dans la liste.</p></div>";
			return;
		}
		if (!state.events.has(id)) {
			editor.innerHTML = `${backButton()}<div class="tool-empty"><p>L’événement ${esc(id)} est supprimé dans ton patch.</p>
				<button class="tool-button tool-button--secondary" type="button" data-action="restore">Le rétablir</button></div>`;
			return;
		}
		const entry = state.events.get(id);
		editor.innerHTML = `${backButton()}
			<div class="event-head">
				<div class="event-head__title"><h2>Événement ${esc(id)}</h2><p>${esc(placesOf(entry))}</p></div>
				<div class="event-head__actions">
					<button class="tool-button tool-button--secondary tool-button--small" type="button" data-action="previous" title="Alt + ←">Précédent</button>
					<button class="tool-button tool-button--secondary tool-button--small" type="button" data-action="next" title="Alt + →">Suivant</button>
				</div>
			</div>
			<div class="tool-tabs" role="group" aria-label="Affichage">
				<button type="button" data-action="view" data-view="edit" aria-pressed="${state.view === "edit"}" class="${state.view === "edit" ? "active" : ""}">Tout modifier</button>
				<button type="button" data-action="view" data-view="read" aria-pressed="${state.view === "read"}" class="${state.view === "read" ? "active" : ""}">Relire les textes</button>
			</div>
			<div id="eventState"></div>
			${state.view === "read" ? renderReading(entry) : renderEditing(id, entry)}`;
		renderEventState(id);
		growAreas(editor);
		showLinks(editor);
	}

	const backButton = () => "<div class=\"back\"><button class=\"tool-button tool-button--secondary tool-button--small\" type=\"button\" data-action=\"back\">← Tous les événements</button></div>";

	/** Ce qui reste à corriger dans l'événement ouvert, dès qu'il est modifié. */
	function renderEventState(id) {
		const element = $("eventState");
		if (!element || id !== state.selected) {
			return;
		}
		const problems = state.changed.has(id) ? problemsOf(id) : [];
		element.innerHTML = problems.length ? problemsBox(problems) : "";
	}

	const problemsBox = problems => `<div class="problems"><strong>À compléter avant d’envoyer cet événement</strong><ul>${problems.map(text => `<li>${esc(text)}</li>`).join("")}</ul></div>`;

	function renderEditing(id, entry) {
		const variants = introVariants(entry);
		const triggers = entry.effect?.triggers ?? [];
		return `
			<section class="tool-card">
				<h3>L’histoire</h3>
				${area(["text", "text"], entry.text?.text, "Texte de l’histoire", 3)}
				${variants.map(key => labelled(`Variante <code>${esc(key)}</code>`, area(["text", "introVariants", key], entry.text.introVariants[key], `Variante ${key}`),
					`<button class="link-button" type="button" data-action="delete-variant" data-name="${esc(key)}">Supprimer la variante</button>`)).join("")}
				<div class="actions"><button class="tool-button tool-button--secondary tool-button--small" type="button" data-action="add-variant">Ajouter une variante</button>
					${variants.length ? "" : "<span class=\"note\">Elle remplace l’histoire quand un résultat a laissé une trace.</span>"}</div>
			</section>
			<section class="tool-card">
				<h3>Quand il arrive</h3>
				${triggers.map((trigger, index) => `<div class="trigger">
					${renderForm("trigger", ["effect", "triggers", index], entry)}
					<button class="link-button" type="button" data-action="delete-trigger" data-index="${index}">Supprimer ce déclencheur</button>
				</div>`).join("") || "<p class=\"note\">Il n’arrive jamais au hasard : seul un autre événement peut y mener.</p>"}
				<div class="actions"><button class="tool-button tool-button--secondary tool-button--small" type="button" data-action="add-trigger">Ajouter un déclencheur</button></div>
				${Object.keys(entry.effect ?? {}).some(key => !FORMS.root.skip.includes(key)) ? labelled("Pour tout l’événement", renderForm("root", ["effect"], entry)) : ""}
			</section>
			<div class="section-head"><h3>Les choix du joueur</h3>
				<button class="tool-button tool-button--small" type="button" data-action="add-choice">Ajouter un choix</button></div>
			${choiceNames(entry).map(name => renderChoice(id, entry, name)).join("")}
			<div class="actions">
				${state.changed.has(id) && state.base.has(id) ? "<button class=\"tool-button tool-button--secondary tool-button--small\" type=\"button\" data-action=\"restore\">Revenir à la version de la branche</button>" : ""}
				<button class="tool-button tool-button--secondary tool-button--small" type="button" data-action="delete-event">Supprimer l’événement</button>
			</div>`;
	}

	function renderChoice(id, entry, name) {
		const text = entry.text?.possibilities?.[name]?.text;
		const icon = entry.icons?.[name];
		const keys = outcomeKeys(entry, name);
		const isEnd = name === END;
		const emoji = typeof icon === "string" ? icon : Object.values(icon ?? {})[0];
		const extra = Object.keys(entry.effect?.possibilities?.[name] ?? {}).filter(key => !["outcomes", "condition"].includes(key));
		return `<details class="tool-card choice" data-choice="${esc(name)}"${state.openChoices.has(`${id}/${name}`) ? " open" : ""}>
			<summary>
				<span class="choice__emoji" aria-hidden="true">${esc(emoji || NO_EMOJI)}</span>
				<span class="choice__text">${isEnd ? "Sans réponse du joueur" : esc(plain(text) || "Bouton sans texte")}<code>${esc(name)}</code></span>
				<span class="tool-badge">${plural(keys.length, "résultat")}</span>
			</summary>
			${isEnd ? "<p class=\"note\">Joué si le joueur ne choisit rien à temps. Un des résultats doit être possible pour tout le monde.</p>" : `<div class="choice__settings">
				${labelled("Texte du bouton", area(["text", "possibilities", name, "text"], text, "Texte du bouton", 1))}
				${labelled("Emoji", emojiField(["icons", name], icon))}
				${labelled("Qui voit ce choix", renderForm("choice", ["effect", "possibilities", name, "condition"], entry))}
			</div>`}
			${extra.length ? `<p class="note">Aussi dans le fichier, gardé tel quel : ${extra.map(key => `<code>${esc(key)}</code>`).join(", ")}</p>` : ""}
			<div class="outcomes">${keys.map(key => renderOutcome(id, entry, name, key)).join("")}</div>
			<div class="actions">
				<button class="tool-button tool-button--secondary tool-button--small" type="button" data-action="add-outcome">Ajouter un résultat</button>
				${isEnd ? "" : "<button class=\"link-button\" type=\"button\" data-action=\"delete-choice\">Supprimer ce choix</button>"}
			</div>
		</details>`;
	}

	function outcomeHead(entry, name, key) {
		const outcome = entry.effect?.possibilities?.[name]?.outcomes?.[key];
		const conditions = describe(outcome?.requirements, REQUIREMENT_FIELDS, [], entry);
		const consequences = describe(outcome, OUTCOME_FIELDS, FORMS.outcome.skip, entry);
		return `<span class="outcome__number">${esc(key)}</span>
			<span class="outcome__main">
				<span class="outcome__text">${esc(plain(entry.text?.possibilities?.[name]?.outcomes?.[key]) || "Sans texte")}</span>
				${conditions.length ? `<span class="outcome__if"><strong>Si</strong> ${conditions.map(({ text }) => esc(text)).join(" · ")}</span>` : ""}
				<span class="outcome__facts">${consequences.map(factHtml).join("") || "<span class=\"outcome__none\">Aucune conséquence</span>"}</span>
			</span>`;
	}

	/** Une étiquette ne passe pas à la ligne : une longue description est écrite en texte simple. */
	const factHtml = ({ text, tone }) => text.length > 34 ? `<span class="outcome__fact">${esc(text)}</span>`
		: `<span class="tool-badge${tone > 0 ? " tool-badge--green" : tone < 0 ? " tool-badge--red" : ""}">${esc(text)}</span>`;

	function renderOutcome(id, entry, name, key) {
		const isOpen = state.openOutcomes.has(`${id}/${name}/${key}`);
		return `<details class="outcome" data-outcome="${esc(`${name}/${key}`)}"${isOpen ? " open" : ""}>
			<summary>${outcomeHead(entry, name, key)}</summary>
			<div class="outcome__body">${isOpen ? outcomeBody(entry, name, key) : ""}</div>
		</details>`;
	}

	function outcomeBody(entry, name, key) {
		const texts = entry.text?.possibilities?.[name];
		const path = ["effect", "possibilities", name, "outcomes", key];
		const fight = texts?.fights?.[key] ?? (entry.effect?.possibilities?.[name]?.outcomes?.[key]?.fight && {});
		const gain = texts?.timeGains?.[key];
		return `${labelled("Texte du résultat", area(["text", "possibilities", name, "outcomes", key], texts?.outcomes?.[key], `Texte du résultat ${key}`, 3))}
			${fight ? labelled("Texte si le combat est gagné", area(["text", "possibilities", name, "fights", key, "won"], fight.won, "Texte si le combat est gagné"))
				+ labelled("Texte si le combat est perdu", area(["text", "possibilities", name, "fights", key, "lost"], fight.lost, "Texte si le combat est perdu")) : ""}
			${gain === undefined ? "" : labelled("Texte du temps gagné, pendant le trajet", area(["text", "possibilities", name, "timeGains", key], gain, "Texte du temps gagné"))}
			${name === END ? labelled("Emoji", emojiField(["icons", END, key], entry.icons?.[END]?.[key])) : ""}
			<div class="outcome__forms">
				${labelled("Conditions pour l’avoir", renderForm("requirements", [...path, "requirements"], entry))}
				${labelled("Conséquences", renderForm("outcome", path, entry))}
			</div>
			<button class="link-button" type="button" data-action="delete-outcome">Supprimer ce résultat</button>`;
	}

	function renderReading(entry) {
		return `<section class="tool-card reading">
			<h3>L’histoire</h3>
			${area(["text", "text"], entry.text?.text, "Texte de l’histoire")}
			${introVariants(entry).map(key => labelled(`Variante <code>${esc(key)}</code>`, area(["text", "introVariants", key], entry.text.introVariants[key], `Variante ${key}`))).join("")}
		</section>
		${choiceNames(entry).map(name => {
			const texts = entry.text?.possibilities?.[name] ?? {};
			const text = path => ["text", "possibilities", name, ...path];
			return `<section class="tool-card reading">
				<h3>${name === END ? "Sans réponse du joueur" : area(text(["text"]), texts.text, "Texte du bouton", 1)}</h3>
				${Object.entries(texts.outcomes ?? {}).map(([key, value]) => `<div class="reading__row"><span class="outcome__number">${esc(key)}</span><div>
					${area(text(["outcomes", key]), value, `Texte du résultat ${key}`)}
					${texts.fights?.[key] ? labelled("Combat gagné", area(text(["fights", key, "won"]), texts.fights[key].won, "Combat gagné")) + labelled("Combat perdu", area(text(["fights", key, "lost"]), texts.fights[key].lost, "Combat perdu")) : ""}
					${texts.timeGains?.[key] === undefined ? "" : labelled("Temps gagné", area(text(["timeGains", key]), texts.timeGains[key], "Temps gagné"))}
				</div></div>`).join("")}
			</section>`;
		}).join("")}`;
	}

	/** Le formulaire d'un objet du jeu : ce qui est rempli, et un menu pour ajouter le reste. */
	function renderForm(kind, path, entry) {
		const { fields, add, empty, skip = [] } = FORMS[kind];
		const value = getAt(entry, path) ?? {};
		const keys = Object.keys(value).filter(key => !skip.includes(key));
		const missing = Object.keys(fields).filter(key => !(key in value));
		return `<div class="form" data-kind="${kind}" data-path="${esc(JSON.stringify(path))}">
			${keys.map(key => renderField(fieldOf(fields, key), key, value[key], path, entry)).join("") || `<p class="note">${empty}</p>`}
			${missing.length ? `<select class="form__add" data-add aria-label="${add}"><option value="">${add}</option>
				${missing.map(key => `<option value="${key}">${esc(fields[key].label)}</option>`).join("")}</select>` : ""}
		</div>`;
	}

	let fieldCount = 0;

	function renderField(field, key, value, path, entry) {
		const inputId = `field-${++fieldCount}`;
		const invalid = state.invalid.get(invalidKey(state.selected, [...path, key]));
		const grouped = field.type === "fixed" || field.type === "several" || field.type === "range";
		const label = grouped ? `<span class="field__label">${esc(field.label)}</span>` : `<label class="field__label" for="${inputId}">${esc(field.label)}</label>`;
		const hasPreview = ["ids", "json"].includes(field.type) || field.link;
		return `<div class="field field--${field.type}" data-key="${esc(key)}">
			${label}
			<button class="field__remove" type="button" data-action="remove-field" aria-label="Retirer « ${esc(field.label)} »">✕</button>
			${control(field, inputId, value, invalid, entry)}
			${hasPreview ? `<p class="field__preview">${previewOf(field, value, entry)}</p>` : ""}
			${field.hint ? `<p class="note">${esc(field.hint)}</p>` : ""}
			${field.type === "json" ? `<p class="field__error" role="alert">${invalid ? "JSON illisible : cette valeur n’est pas prise en compte." : ""}</p>` : ""}
		</div>`;
	}

	function control(field, inputId, value, invalid, entry) {
		const input = (more, content) => `<input id="${inputId}" data-control ${more} value="${esc(content)}">`;
		switch (field.type) {
			case "fixed":
				return "";
			case "number":
				return `<span class="field__number">${input("type=\"number\" step=\"any\"", value)}${field.unit ? `<span>${field.unit}</span>` : ""}</span>`;
			case "range":
				return `<span class="field__range">de <input data-control type="number" step="any" value="${esc(value.min)}" aria-label="${esc(field.label)} : minimum">
					à <input data-control type="number" step="any" value="${esc(value.max)}" aria-label="${esc(field.label)} : maximum"></span>`;
			case "select": {
				const options = field.options(entry);
				// Une valeur inconnue reste affichée au lieu d'être remplacée par la première de la liste.
				if (!options.some(([key]) => key === String(value))) {
					options.unshift([String(value), String(value) || "À choisir"]);
				}
				return `<select id="${inputId}" data-control>${options.map(([key, name]) => `<option value="${esc(key)}"${key === String(value) ? " selected" : ""}>${esc(name)}</option>`).join("")}</select>`;
			}
			case "several": {
				const options = field.options(entry);
				const all = [...options, ...value.filter(key => !options.some(([known]) => known === key)).map(key => [key, key])];
				return `<span class="field__several">${all.map(([key, name]) => `<label><input type="checkbox" data-control value="${esc(key)}"${value.includes(key) ? " checked" : ""}> ${esc(name)}</label>`).join("") || "Ajoute d’abord une variante de l’histoire."}</span>`;
			}
			case "ids":
			case "words":
				return input("type=\"text\"", value.join(", "));
			default:
				return `<textarea id="${inputId}" class="text-area text-area--code" data-control spellcheck="false"${invalid ? " aria-invalid=\"true\"" : ""}>${esc(invalid?.text ?? JSON.stringify(value, null, 1))}</textarea>`;
		}
	}

	function previewOf(field, value, entry) {
		if (value === undefined) {
			return "";
		}
		if (field.link) {
			return `<span data-link="${esc(value)}"></span>`;
		}
		if (field.type === "ids") {
			return esc(value.map(field.name).join(", "));
		}
		return field.text === undefined ? "" : esc(describe({ value }, { value: field }, [], entry)[0].text);
	}

	function fillPreview(element, field, value, entry) {
		element.innerHTML = previewOf(field, value, entry);
		showLinks(element);
	}

	/** Un trajet imposé se lit « Salle de réception → Boug-Coton » : ses deux bouts sont dans un petit fichier, lu au besoin. */
	const links = new Map();
	function showLinks(root) {
		root.querySelectorAll("[data-link]").forEach(async element => {
			const key = `${state.branch}/${element.dataset.link}`;
			if (!links.has(key)) {
				links.set(key, GameData.json(state.branch, `Core/resources/mapLinks/${element.dataset.link}.json`)
					.then(({ startMap, endMap, tripDuration }) => `${placeName(startMap)} → ${placeName(endMap)}, ${number(tripDuration)} min`)
					.catch(() => "Ce trajet n’existe pas sur la branche."));
			}
			element.textContent = await links.get(key);
		});
	}

	const emojiField = (path, value) => `<span class="emoji-field"><input type="text" value="${esc(value)}" data-emoji="${esc(JSON.stringify(path))}" aria-label="Emoji">
		<button class="tool-button tool-button--secondary tool-button--small" type="button" data-action="pick-emoji">Choisir</button></span>`;

	function renderOutcomeHead(element) {
		const [name, key] = splitOutcome(element);
		element.querySelector("summary").innerHTML = outcomeHead(state.events.get(state.selected), name, key);
	}

	/** Redessine le résultat ou, pour les autres formulaires, tout l'événement. */
	function renderAround(form) {
		const outcome = form.closest(".outcome");
		if (!outcome) {
			renderEditor();
			return;
		}
		const body = outcome.querySelector(".outcome__body");
		body.innerHTML = outcomeBody(state.events.get(state.selected), ...splitOutcome(outcome));
		renderOutcomeHead(outcome);
		growAreas(body);
		showLinks(body);
	}

	function splitOutcome(element) {
		const value = element.dataset.outcome;
		const slash = value.lastIndexOf("/");
		return [value.slice(0, slash), value.slice(slash + 1)];
	}

	// ---------- L'état et les fenêtres ----------

	function renderState() {
		const count = state.changed.size;
		$("changeState").textContent = !count ? "Aucun changement"
			: `${plural(count, "événement")} modifié${count > 1 ? "s" : ""}, ${draftKept ? "gardé" : "non gardé"}${count > 1 ? "s" : ""} dans ce navigateur`;
		$("showChanges").hidden = $("export").hidden = !count;
	}

	function openDialog(title, content, className = "") {
		const dialog = $("dialog");
		dialog.className = `dialog ${className}`;
		dialog.innerHTML = `<form method="dialog" class="dialog__head"><h2 id="dialogTitle">${title}</h2>
			<button class="tool-button tool-button--secondary tool-button--small" value="close" formnovalidate>Fermer</button></form>${content}`;
		dialog.setAttribute("aria-labelledby", "dialogTitle");
		if (!dialog.open) {
			dialog.showModal();
		}
		return dialog;
	}

	function showChanges() {
		const files = changedFiles().map(file => ({ ...file, patch: filePatch(file) }));
		const problems = [...state.changed].sort((a, b) => a - b).map(id => [id, problemsOf(id)]).filter(([, list]) => list.length);
		const blocked = state.invalid.size > 0;
		const dialog = openDialog("Tes changements", `
			<div class="dialog__body">
				${blocked ? "<p class=\"tool-message tool-message--error\">Un champ contient un JSON illisible : corrige-le pour pouvoir exporter.</p>" : ""}
				${problems.length ? `<div class="problems"><strong>À compléter, sinon les tests du jeu échoueront</strong>${problems.map(([id, list]) => `
					<p><button class="link-button" type="button" data-go="${esc(id)}">Événement ${esc(id)}</button></p><ul>${list.map(text => `<li>${esc(text)}</li>`).join("")}</ul>`).join("")}</div>` : ""}
				${files.map(({ path, before, after, patch }) => `<details class="tool-details"${files.length === 1 ? " open" : ""}>
					<summary><span class="tool-badge ${before === null ? "tool-badge--green" : after === null ? "tool-badge--red" : "tool-badge--gold"}">${before === null ? "Créé" : after === null ? "Supprimé" : "Modifié"}</span> <span class="path">${esc(path)}</span></summary>
					<pre class="tool-code">${colourPatch(patch)}</pre>
				</details>`).join("")}
			</div>
			<div class="dialog__foot">
				<span class="dialog__first"><button class="tool-button tool-button--secondary" type="button" id="discard">Tout annuler</button></span>
				<button class="tool-button tool-button--secondary" type="button" id="copyPatch"${blocked ? " disabled" : ""}>Copier le patch</button>
				<button class="tool-button" type="button" id="downloadPatch"${blocked ? " disabled" : ""}>Exporter le patch</button>
			</div>`, "dialog--wide");
		$("copyPatch").addEventListener("click", event => Tools.copy(files.map(file => file.patch).join(""), event.currentTarget));
		$("downloadPatch").addEventListener("click", () => {
			dialog.close();
			exportPatch();
		});
		// Rien ne permet de revenir en arrière : il faut confirmer.
		$("discard").addEventListener("click", event => {
			if (!event.currentTarget.dataset.sure) {
				event.currentTarget.dataset.sure = "yes";
				event.currentTarget.textContent = "Oui, tout perdre";
				return;
			}
			dialog.close();
			state.events = new Map([...state.base].map(([id, entry]) => [id, structuredClone(entry)]));
			state.changed.clear();
			state.conflicts.clear();
			state.invalid.clear();
			$("toast").hidden = true;
			saveDraft();
			Tools.message($("message"), "");
			select(state.events.has(state.selected) ? state.selected : sortedIds()[0]);
		});
		dialog.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => {
			dialog.close();
			goTo(button.dataset.go);
		}));
	}

	const colourPatch = patch => patch.trimEnd().split("\n").map(line => {
		const kind = /^(diff|---|\+\+\+|@@|\\|new file|deleted file)/.test(line) ? "patch-info" : line[0] === "+" ? "patch-add" : line[0] === "-" ? "patch-remove" : "";
		return kind ? `<span class="${kind}">${esc(line)}</span>` : esc(line);
	}).join("\n");

	/** Une petite fenêtre de saisie. fields : [{ name, label, hint, value, html }] ; check renvoie une erreur ou rien. */
	function ask(title, fields, submit, check, onSubmit) {
		const dialog = openDialog(title, `<form class="dialog__body" id="askForm">
			${fields.map(({ name, label, hint = "", html }) => `<div class="tool-field"><label for="ask-${name}">${label}</label>${html(`id="ask-${name}" name="${name}"`)}${hint ? `<p class="note">${hint}</p>` : ""}</div>`).join("")}
			<p class="field__error" role="alert" id="askError"></p>
			<div class="dialog__foot"><button class="tool-button">${submit}</button></div>
		</form>`);
		$("askForm").addEventListener("submit", event => {
			event.preventDefault();
			const values = Object.fromEntries([...new FormData(event.target)].map(([key, value]) => [key, value.trim()]));
			const error = check(values);
			$("askError").textContent = error ?? "";
			if (!error) {
				dialog.close();
				onSubmit(values);
			}
		});
		$(`ask-${fields[0].name}`).focus();
	}

	function askEvent() {
		const free = Math.max(0, ...sortedIds().map(Number)) + 1;
		ask("Nouvel événement", [
			{ name: "id", label: "Numéro", html: more => `<input type="number" min="1" value="${free}" ${more}>` },
			{ name: "place", label: "Lieu où il arrive", html: more => `<select ${more}>${placeOptions().map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join("")}</select>` }
		], "Créer", ({ id }) => {
			if (!/^[1-9]\d*$/.test(id)) {
				return "Le numéro doit être un nombre entier.";
			}
			return state.events.has(id) || state.base.has(id) ? `L’événement ${id} existe déjà.` : undefined;
		}, ({ id, place }) => {
			state.events.set(id, {
				text: { text: "", possibilities: { [END]: { outcomes: { 0: "" } } } },
				effect: { possibilities: { [END]: { outcomes: { 0: {} } } }, triggers: [{ mapId: Number(place) }] },
				icons: { [END]: { 0: "" } }
			});
			$("search").value = "";
			$("onlyChanged").checked = false;
			touch(id);
			goTo(id);
		});
	}

	const CODE_NAME = /^[A-Za-z]\w*$/;

	function askChoice() {
		const id = state.selected;
		const entry = state.events.get(id);
		ask("Nouveau choix", [
			{ name: "text", label: "Texte du bouton", html: more => `<input type="text" placeholder="Aider le pêcheur." ${more}>` },
			{ name: "name", label: "Nom dans le code", hint: "Un mot anglais, sans espace ni accent : helpFisherman", html: more => `<input type="text" autocapitalize="off" spellcheck="false" ${more}>` }
		], "Ajouter", ({ text, name }) => {
			if (!text) {
				return "Écris le texte du bouton.";
			}
			if (!CODE_NAME.test(name) || name === END) {
				return "Le nom dans le code ne peut contenir que des lettres, des chiffres et « _ », et ne peut pas être « end ».";
			}
			return choiceNames(entry).includes(name) ? `Le choix « ${name} » existe déjà.` : undefined;
		}, ({ text, name }) => {
			const existing = Object.values(entry.text?.possibilities ?? {}).find(choice => choice.text !== undefined);
			const outcomesFirst = existing && Object.keys(existing)[0] === "outcomes";
			setAt(entry, ["text", "possibilities"], insertBeforeEnd(entry.text?.possibilities ?? {}, name, outcomesFirst ? { outcomes: { 0: "" }, text } : { text, outcomes: { 0: "" } }));
			setAt(entry, ["effect", "possibilities"], insertBeforeEnd(entry.effect?.possibilities ?? {}, name, { outcomes: { 0: {} } }));
			// Les emojis d'un événement sont rangés par ordre alphabétique.
			entry.icons = Object.fromEntries(Object.entries({ ...entry.icons, [name]: "" }).sort(([a], [b]) => a < b ? -1 : 1));
			state.openChoices.add(`${id}/${name}`);
			state.openOutcomes.add(`${id}/${name}/0`);
			touch(id);
			renderEditor();
			$("editor").querySelector(`[data-choice="${CSS.escape(name)}"]`).scrollIntoView({ block: "center" });
		});
	}

	function askVariant() {
		const id = state.selected;
		const entry = state.events.get(id);
		ask("Nouvelle variante de l’histoire", [
			{ name: "name", label: "Nom dans le code", hint: "Un mot anglais, sans espace ni accent : knottedRope", html: more => `<input type="text" autocapitalize="off" spellcheck="false" ${more}>` }
		], "Ajouter", ({ name }) => !CODE_NAME.test(name) ? "Le nom ne peut contenir que des lettres, des chiffres et « _ »."
			: introVariants(entry).includes(name) ? `La variante « ${name} » existe déjà.` : undefined, ({ name }) => {
			const { text = "", introVariants: variants = {}, ...rest } = entry.text ?? {};
			entry.text = { text, introVariants: { ...variants, [name]: "" }, ...rest };
			touch(id);
			renderEditor();
		});
	}

	/** Les emojis déjà utilisés par le jeu, avec leur nom dans CrowniclesIcons.ts. */
	function gameEmojis() {
		const emojis = new Map();
		for (const [, name, emoji] of state.icons.raw.matchAll(/(\w+)\s*:\s*"([^"]+)"/g)) {
			if (/\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(emoji)) {
				emojis.set(emoji, [...emojis.get(emoji) ?? [], name]);
			}
		}
		return [...emojis].map(([emoji, names]) => ({ emoji, names: [...new Set(names.filter(name => !/^\d+$/.test(name)))] }));
	}

	function pickEmoji(input) {
		const emojis = gameEmojis();
		const dialog = openDialog("Choisir un emoji", `<div class="dialog__body">
			<input class="tool-search" type="search" id="emojiSearch" placeholder="Nom anglais : sword, fish, home…" aria-label="Chercher un emoji">
			<div class="emojis" id="emojis"></div>
			<p class="note">Ce sont les emojis que le jeu utilise déjà. Pour un autre, colle-le directement dans le champ.</p></div>`);
		const draw = () => {
			const query = searchable($("emojiSearch").value);
			$("emojis").innerHTML = emojis.filter(({ names }) => !query || names.some(name => name.toLowerCase().includes(query)))
				.map(({ emoji, names }) => `<button type="button" title="${esc(names.slice(0, 4).join(", "))}" aria-label="${esc(`${emoji} ${names[0] ?? ""}`)}">${esc(emoji)}</button>`).join("") || "<p class=\"note\">Aucun emoji à ce nom.</p>";
		};
		draw();
		$("emojiSearch").addEventListener("input", draw);
		$("emojiSearch").focus();
		$("emojis").addEventListener("click", event => {
			const button = event.target.closest("button");
			if (button) {
				input.value = button.textContent;
				dialog.close();
				commitEmoji(input);
			}
		});
	}

	function commitEmoji(input) {
		const id = state.selected;
		const path = JSON.parse(input.dataset.emoji);
		const emoji = input.value.trim();
		setAt(state.events.get(id), path, emoji);
		if (path.length === 2 || path[2] === outcomeKeys(state.events.get(id), END)[0]) {
			input.closest(".choice").querySelector(".choice__emoji").textContent = emoji || NO_EMOJI;
		}
		touch(id);
	}

	async function useLocalFiles(files) {
		const raws = new Map(state.raws);
		const refused = [];
		for (const file of files) {
			const path = file.name === "events.json" ? TEXTS : file.name === "CrowniclesIcons.ts" ? ICONS : /^\d+\.json$/.test(file.name) ? `${EFFECTS_FOLDER}/${file.name}` : null;
			if (path) {
				raws.set(path, await file.text());
			}
			else {
				refused.push(file.name);
			}
		}
		if (refused.length === files.length) {
			Tools.message($("message"), "Aucun de ces fichiers n’est reconnu : choisis events.json, CrowniclesIcons.ts ou un événement numéroté.", "error");
		}
		else {
			try {
				flushDraft();
				open(raws);
				if (!state.conflicts.size) {
					Tools.message($("message"), `${plural(files.length - refused.length, "fichier")} de ton ordinateur remplace${files.length - refused.length > 1 ? "nt" : ""} la branche ${state.branch}.${refused.length ? ` Ignorés : ${refused.join(", ")}.` : ""}`, "success");
				}
			}
			catch (error) {
				Tools.message($("message"), `Un fichier est illisible, rien n’a changé. ${error.message}`, "error");
			}
		}
		$("message").scrollIntoView({ block: "center" });
	}

	// ---------- Les gestes ----------

	const ACTIONS = {
		back: () => {
			const id = state.selected;
			select(null);
			listItem(id)?.scrollIntoView({ block: "center" });
		},
		previous: () => step(-1),
		next: () => step(1),
		view: button => {
			state.view = button.dataset.view;
			renderEditor();
		},
		restore: () => {
			const id = state.selected;
			changeWithUndo(id, `Événement ${id} : version de la branche rétablie.`, () => state.events.set(id, structuredClone(state.base.get(id))));
		},
		"delete-event": () => {
			const id = state.selected;
			changeWithUndo(id, `Événement ${id} supprimé.`, () => state.events.delete(id));
			// Un événement jamais enregistré disparaît tout à fait.
			if (!state.base.has(id)) {
				select(null);
			}
		},
		"add-choice": askChoice,
		"delete-choice": button => deleteChoice(state.selected, button.closest(".choice").dataset.choice),
		"add-outcome": button => addOutcome(state.selected, button.closest(".choice").dataset.choice),
		"delete-outcome": button => deleteOutcome(state.selected, ...splitOutcome(button.closest(".outcome"))),
		"add-variant": askVariant,
		"delete-variant": button => changeWithUndo(state.selected, "Variante supprimée.", () => {
			const { text } = state.events.get(state.selected);
			delete text.introVariants[button.dataset.name];
			if (!Object.keys(text.introVariants).length) {
				delete text.introVariants;
			}
		}),
		"add-trigger": () => {
			const entry = state.events.get(state.selected);
			setAt(entry, ["effect", "triggers"], [...entry.effect?.triggers ?? [], { mapId: Number(placeOptions()[0][0]) }]);
			touch(state.selected);
			renderEditor();
		},
		"delete-trigger": button => changeWithUndo(state.selected, "Déclencheur supprimé.", () => removeAt(state.events.get(state.selected), ["effect", "triggers", Number(button.dataset.index)])),
		"remove-field": button => removeField(button.closest(".form"), button.closest("[data-key]").dataset.key),
		"pick-emoji": button => pickEmoji(button.parentElement.querySelector("input"))
	};

	$("editor").addEventListener("click", event => {
		const button = event.target.closest("[data-action]");
		if (button) {
			ACTIONS[button.dataset.action](button);
		}
	});

	$("editor").addEventListener("input", event => {
		const { target } = event;
		if (target.matches(".text-area") && !CSS.supports("field-sizing", "content")) {
			grow(target);
		}
		if (!target.dataset.text) {
			return;
		}
		const path = JSON.parse(target.dataset.text);
		setAt(state.events.get(state.selected), path, target.value);
		const outcome = target.closest(".outcome");
		if (outcome) {
			renderOutcomeHead(outcome);
		}
		else if (path.length === 4) {
			const label = target.closest(".choice")?.querySelector(".choice__text");
			if (label) {
				label.firstChild.data = plain(target.value) || "Bouton sans texte";
			}
		}
		touch(state.selected);
	});

	$("editor").addEventListener("change", event => {
		const { target } = event;
		if (target.matches("[data-add]")) {
			if (target.value) {
				addField(target.closest(".form"), target.value);
			}
		}
		else if (target.matches("[data-emoji]")) {
			commitEmoji(target);
		}
		else if (target.matches("[data-control]")) {
			commitField(target);
		}
	});

	// « toggle » ne remonte pas : on l'écoute à la descente. Le détail d'un résultat n'est dessiné qu'à l'ouverture.
	$("editor").addEventListener("toggle", event => {
		const element = event.target;
		const id = state.selected;
		const remember = (set, key) => element.open ? set.add(key) : set.delete(key);
		if (element.matches(".choice")) {
			remember(state.openChoices, `${id}/${element.dataset.choice}`);
			growAreas(element);
		}
		else if (element.matches(".outcome")) {
			remember(state.openOutcomes, `${id}/${element.dataset.outcome}`);
			const body = element.querySelector(".outcome__body");
			if (element.open && !body.innerHTML) {
				body.innerHTML = outcomeBody(state.events.get(id), ...splitOutcome(element));
				growAreas(body);
				showLinks(body);
			}
		}
	}, true);

	$("list").addEventListener("click", event => {
		const item = event.target.closest("[data-id]");
		if (item) {
			goTo(item.dataset.id);
		}
	});
	$("search").addEventListener("input", renderList);
	$("onlyChanged").addEventListener("change", renderList);
	$("newEvent").addEventListener("click", askEvent);
	$("showChanges").addEventListener("click", showChanges);
	$("export").addEventListener("click", exportPatch);
	$("localInput").addEventListener("change", async event => {
		const files = [...event.target.files];
		event.target.value = "";
		if (files.length) {
			await useLocalFiles(files);
		}
	});

	document.addEventListener("keydown", event => {
		if (!state.events.size || $("dialog").open) {
			return;
		}
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
			event.preventDefault();
			if (state.changed.size) {
				document.activeElement?.blur();
				showChanges();
			}
		}
		else if (event.altKey && ["ArrowLeft", "ArrowRight"].includes(event.key) && !event.target.closest("input, textarea, select")) {
			event.preventDefault();
			step(event.key === "ArrowLeft" ? -1 : 1);
		}
	});

	window.addEventListener("pagehide", flushDraft);
	window.addEventListener("beforeunload", event => {
		flushDraft();
		if (state.changed.size && !draftKept) {
			event.preventDefault();
		}
	});

	load(GameData.branchPicker($("branch"), { onChange: load }));
})();
