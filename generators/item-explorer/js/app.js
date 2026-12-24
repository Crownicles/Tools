"use strict";

(function () {
	const { CATEGORIES, STATS, RARITIES, NATURES, NATURE, MATERIALS, MATERIAL_CATEGORIES, TAGS, isMain, isFight } = Items;
	const { escape } = Tools;
	const $ = id => document.getElementById(id);
	const STAT_NAMES = { attack: "Attaque", defense: "Défense", speed: "Vitesse" };
	const NUMBER_FIELDS = ["rawAttack", "rawDefense", "attack", "defense", "speed", "power", "usages"];
	const REPOSITORY = "https://github.com/Crownicles/Crownicles/blob";
	const number = value => value.toLocaleString("fr-FR").replace("-", "−");
	const signed = value => (value > 0 ? "+" : "") + number(value);
	const simplify = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").toLowerCase();

	const state = { branch: "", items: [], icons: { rarity: {}, nature: {} }, category: "all", rarities: new Set(), sort: null, shown: [], opened: null };

	/** Les modifications : « weapons/50 » → { created, fields: { rawAttack: 12 } }. Elles suivent d'une branche à l'autre. */
	let changes = new Map();
	let unsaved = false;
	let loading = 0;

	// ---------- Les objets et leurs modifications ----------

	const keyOf = item => `${item.category}/${item.id}`;
	const find = key => state.items.find(item => keyOf(item) === key);
	const isCreated = item => !item.file;

	/** Le contenu d'un nouvel objet, avec les champs que le jeu attend. */
	const blank = category => isMain(category)
		? { rarity: 1, [CATEGORIES[category].raw]: 0, type: "metal", materialCategory: 1 }
		: { rarity: 1, power: 0, nature: NATURE.NONE };

	/** La valeur d'un champ, un champ absent du fichier valant zéro ou rien. */
	function normal(field, value) {
		if (field === "tags") {
			return value ?? [];
		}
		return NUMBER_FIELDS.includes(field) ? value ?? 0 : value ?? null;
	}

	const original = (item, field) => field === "name" ? item.gameName : normal(field, (item.file ?? blank(item.category))[field]);
	const current = (item, field) => field === "name" ? item.name : normal(field, item.data[field]);
	const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

	/** Applique les modifications d'un objet à ce que dit le jeu. */
	function refreshItem(item) {
		const { name, ...fields } = changes.get(keyOf(item))?.fields ?? {};
		item.name = name ?? item.gameName;
		item.data = { ...item.file ?? blank(item.category), ...fields };
	}

	/** Écrit un champ. Revenir à la valeur du jeu efface la modification. */
	function setField(item, field, value) {
		const key = keyOf(item);
		const change = changes.get(key) ?? { fields: {} };
		if (same(normal(field, value), original(item, field))) {
			delete change.fields[field];
		}
		else {
			change.fields[field] = value;
		}
		if (change.created || Object.keys(change.fields).length) {
			changes.set(key, change);
		}
		else {
			changes.delete(key);
		}
		unsaved = true;
		refreshItem(item);
		Items.rank(state.items);
	}

	/** Le fichier du jeu tel qu'il serait avec les modifications. Les champs facultatifs revenus à zéro n'y sont plus. */
	function gameFile(item) {
		const file = { ...item.data };
		for (const field of [...STATS, "tags"]) {
			if (field in file && !(item.file && same(file[field], item.file[field])) && (!file[field] || file[field].length === 0)) {
				delete file[field];
			}
		}
		if (item.category === "potions" && !isFight(item)) {
			delete file.usages;
		}
		return `${JSON.stringify(file, null, 2)}\n`;
	}

	/** Un nouvel objet, au premier numéro libre. */
	function createItem(category, id = null) {
		const taken = new Set(state.items.filter(item => item.category === category).map(item => item.id));
		let free = id ?? 1;
		while (id === null && taken.has(free)) {
			free++;
		}
		const { one, emoji } = CATEGORIES[category];
		const item = { category, id: free, file: null, emoji, gameName: `${one} sans nom` };
		state.items.push(item);
		return item;
	}

	/** Remet les modifications sur les objets qui viennent d'être lus. Celles d'un objet absent de la branche attendent. */
	function applyChanges() {
		for (const [key, change] of changes) {
			const [category, id] = key.split("/");
			if (change.created && !find(key)) {
				createItem(category, Number(id));
			}
		}
		state.items.forEach(refreshItem);
		Items.rank(state.items);
	}

	function undo(item) {
		changes.delete(keyOf(item));
		if (isCreated(item)) {
			state.items = state.items.filter(other => other !== item);
		}
		else {
			refreshItem(item);
		}
		Items.rank(state.items);
	}

	// ---------- Les textes ----------

	function duration(minutes) {
		const hours = Math.floor(minutes / 60);
		return [hours && `${number(hours)} h`, (minutes % 60 || !hours) && `${minutes % 60} min`].filter(Boolean).join(" ");
	}

	/** La valeur d'un effet, dans son unité. */
	function powerText({ data }) {
		if (data.nature === NATURE.NONE || data.nature === NATURE.REMEDY) {
			return "–";
		}
		return data.nature === NATURE.TIME ? duration(data.power ?? 0) : signed(data.power ?? 0);
	}

	/** L'effet en une phrase, comme dans le jeu (Lang/fr/items.json). */
	function effectText(item) {
		const { category, data } = item;
		const isObject = category === "objects";
		if (data.nature === NATURE.NONE) {
			return "Aucun effet";
		}
		if (data.nature === NATURE.REMEDY) {
			return "Soigne des altérations";
		}
		if (data.nature === NATURE.TIME) {
			return `Avance le temps de ${powerText(item)}${isObject ? " chaque jour" : ""}`;
		}
		if (isFight(item)) {
			const uses = Items.usages(item);
			return `${NATURES[data.nature]} ${powerText(item)} pendant ${isObject ? "les combats" : uses > 1 ? `${uses} combats` : "le prochain combat"}`;
		}
		return `${NATURES[data.nature]} ${powerText(item)}${isObject ? " par jour" : ""}`;
	}

	const rarityText = rarity => `${state.icons.rarity[rarity] ?? ""} ${RARITIES[rarity]}`.trim();
	const natureText = nature => `${state.icons.nature[nature] ?? ""} ${NATURES[nature] ?? `Effet ${nature}`}`.trim();
	const tagText = tag => TAGS[tag] ?? tag;
	const byName = (a, b) => a[1].localeCompare(b[1], "fr");

	/** Les choix d'un champ à liste. */
	const CHOICES = {
		rarity: () => RARITIES.map((_, rarity) => [rarity, rarityText(rarity)]),
		nature: item => NATURES.map((_, nature) => [nature, natureText(nature)]).filter(([nature]) => nature !== NATURE.REMEDY || item.category === "potions"),
		type: () => [["", "Aucune"], ...Object.entries(MATERIALS).sort(byName)],
		materialCategory: () => Object.entries(MATERIAL_CATEGORIES)
	};

	/** La valeur d'un champ, à lire dans la liste des modifications. */
	function fieldText(field, value) {
		if (field === "tags") {
			return value.map(tagText).join(", ") || "aucune";
		}
		if (field in CHOICES) {
			return { rarity: RARITIES, nature: NATURES, type: MATERIALS, materialCategory: MATERIAL_CATEGORIES }[field][value] ?? "aucune";
		}
		return field === "name" ? value : number(value);
	}

	function fieldName(item, field) {
		const { main } = CATEGORIES[item.category];
		return {
			name: "Nom", rarity: "Rareté", rawAttack: "Attaque brute", rawDefense: "Défense brute", type: "Matière",
			materialCategory: "Matériaux d’amélioration", nature: "Effet", power: item.data.nature === NATURE.TIME ? "Durée (minutes)" : "Valeur",
			usages: "Nombre de combats", tags: "Étiquettes"
		}[field] ?? (field === main ? `Bonus ${field === "attack" ? "d’attaque" : "de défense"}` : STAT_NAMES[field]);
	}

	function gradeBadge(item) {
		if (!item.rank) {
			return "<span class=\"none\">–</span>";
		}
		const { grade, position, total } = item.rank;
		const kind = { S: "tool-badge--gold", A: "tool-badge--green", D: "tool-badge--red" }[grade] ?? "";
		return `<span class="tool-badge ${kind}" title="${number(position)}${position === 1 ? "er" : "e"} sur ${number(total)}">${grade}</span>`;
	}

	// ---------- Les champs, dans le tableau et dans la fiche ----------

	function control(item, field) {
		const value = current(item, field);
		const label = `${fieldName(item, field)} de ${item.name}`;
		const attributes = `data-field="${field}" id="${field}-${item.category}-${item.id}" aria-label="${escape(label)}"`;
		if (field in CHOICES) {
			const options = CHOICES[field](item).map(([key, text]) =>
				`<option value="${key}"${String(value ?? "") === String(key) ? " selected" : ""}>${escape(text)}</option>`);
			return `<select ${attributes}>${options.join("")}</select>`;
		}
		if (field === "name") {
			return `<input type="text" ${attributes} value="${escape(value)}" required maxlength="100">`;
		}
		const minimum = { usages: 1, rawAttack: 0, rawDefense: 0, power: 0 }[field];
		return `<input type="number" step="1" ${minimum === undefined ? "" : `min="${minimum}"`} ${attributes} value="${field === "usages" ? value || 1 : value}">`;
	}

	/** Lit un champ que l'on vient de changer. Une saisie incomplète ne change rien et se signale. */
	function readControl(input, item) {
		const { field } = input.dataset;
		const valid = input.checkValidity() && input.value.trim() !== "" || field === "type";
		input.setAttribute("aria-invalid", String(!valid));
		if (!valid) {
			return;
		}
		const isNumber = NUMBER_FIELDS.includes(field) || ["rarity", "nature", "materialCategory"].includes(field);
		setField(item, field, isNumber ? Number(input.value) : input.value.trim() || null);
	}

	document.addEventListener("input", event => {
		const input = event.target.closest("[data-field], [data-tag]");
		const item = find(input?.closest("[data-item]")?.dataset.item);
		if (!item) {
			return;
		}
		if (input.dataset.tag) {
			const tags = item.data.tags ?? [];
			setField(item, "tags", input.checked ? [...tags, input.dataset.tag] : tags.filter(tag => tag !== input.dataset.tag));
		}
		else {
			readControl(input, item);
		}
		refreshRows();
		drawChanges();
		if (state.opened === item) {
			// L'effet choisi décide des autres champs.
			if (input.dataset.field === "nature") {
				drawSheet();
				$("sheet").querySelector("[data-field=nature]").focus();
			}
			else {
				refreshSheet();
			}
		}
	});

	// Une saisie laissée incomplète revient à la dernière valeur retenue.
	document.addEventListener("focusout", ({ target }) => {
		if (target.getAttribute?.("aria-invalid") === "true") {
			const item = find(target.closest("[data-item]")?.dataset.item);
			target.value = item ? current(item, target.dataset.field) : target.value;
			target.removeAttribute("aria-invalid");
		}
	});

	// ---------- Le tableau ----------

	const statColumn = stat => ({
		key: stat, label: STAT_NAMES[stat], numeric: true, heat: true, field: stat,
		value: item => Items.stats(item, Number($("level").value))[stat],
		html: value => value ? number(value) : "<span class=\"none\">0</span>"
	});

	const COLUMNS = {
		name: {
			key: "name", label: "Objet", value: item => item.name,
			html: (value, item) => `<button class="item" type="button" data-open>
				<span class="item__emoji" aria-hidden="true">${escape(item.emoji)}</span>
				<span><span class="item__name">${escape(value)}</span><span class="item__id">n° ${item.id}${isCreated(item) ? " · nouveau" : ""}</span></span>
			</button>`
		},
		category: { key: "category", label: "Type", value: item => CATEGORIES[item.category].one, html: escape },
		rarity: { key: "rarity", label: "Rareté", field: "rarity", value: item => item.data.rarity, html: value => escape(rarityText(value)) },
		raw: {
			key: "raw", label: "Brute", numeric: true, title: "La valeur écrite dans le fichier : la rareté la transforme en attaque ou en défense",
			field: item => CATEGORIES[item.category].raw, value: item => item.data[CATEGORIES[item.category].raw] ?? 0, html: number
		},
		attack: statColumn("attack"),
		defense: statColumn("defense"),
		speed: statColumn("speed"),
		effect: {
			key: "effect", label: "Effet", value: item => isMain(item.category) ? -1 : item.data.nature * 1e6 + (item.data.power ?? 0),
			html: (_, item) => isMain(item.category) ? "<span class=\"none\">–</span>" : escape(`${natureText(item.data.nature)}${powerText(item) === "–" ? "" : ` ${powerText(item)}`}${Items.usages(item) > 1 ? ` × ${Items.usages(item)}` : ""}`)
		},
		nature: { key: "nature", label: "Effet", field: "nature", value: item => item.data.nature, html: value => escape(natureText(value)) },
		power: {
			key: "power", label: "Valeur", numeric: true, heat: true, field: item => [NATURE.NONE, NATURE.REMEDY].includes(item.data.nature) ? null : "power",
			value: item => item.data.power ?? 0, html: (_, item) => escape(powerText(item))
		},
		usages: {
			key: "usages", label: "Combats", numeric: true, title: "Le nombre de combats que dure la potion", field: item => isFight(item) ? "usages" : null,
			value: Items.usages, html: value => value ? number(value) : "<span class=\"none\">–</span>"
		},
		grade: {
			key: "grade", label: "Note", title: "La force de l’objet pour sa rareté",
			value: item => item.rank ? 1 - item.rank.position / (item.rank.total + 1) : -1, html: (_, item) => gradeBadge(item)
		},
		type: { key: "type", label: "Matière", field: "type", value: item => MATERIALS[item.data.type] ?? item.data.type ?? "", html: value => escape(value || "–") },
		materialCategory: {
			key: "materialCategory", label: "Matériaux d’amélioration", wrap: true, field: "materialCategory", value: item => MATERIAL_CATEGORIES[item.data.materialCategory] ?? "", html: value => escape(value || "–")
		},
		tags: { key: "tags", label: "Étiquettes", value: item => (item.data.tags ?? []).map(tagText).join(", "), html: value => escape(value || "–") }
	};

	const MAIN_COLUMNS = ["name", "rarity", "raw", "attack", "defense", "speed", "grade", "type", "materialCategory", "tags"];
	const LAYOUTS = {
		all: ["name", "category", "rarity", "attack", "defense", "speed", "effect", "grade", "tags"],
		weapons: MAIN_COLUMNS,
		armors: MAIN_COLUMNS,
		objects: ["name", "rarity", "nature", "power", "grade", "tags"],
		potions: ["name", "rarity", "nature", "power", "usages", "grade", "tags"]
	};
	const columns = () => LAYOUTS[state.category].map(key => COLUMNS[key]);

	/** Le champ que la case modifie, s'il y en a un : l'attaque d'une arme se calcule, elle ne s'écrit pas. */
	function editedField(column, item) {
		const field = typeof column.field === "function" ? column.field(item) : column.field;
		const isComputed = STATS.includes(field) && (!isMain(item.category) || field === CATEGORIES[item.category].main);
		return isComputed ? null : field;
	}

	/** Les seuils de couleur de chaque colonne, parmi les objets affichés que l'on peut comparer. Un zéro ne compte pas. */
	function heatLimits() {
		const limits = new Map();
		for (const column of $("colours").checked ? columns().filter(({ heat }) => heat) : []) {
			const groups = Map.groupBy(state.shown.filter(item => column.value(item) !== 0), Items.comparedWith);
			limits.set(column.key, new Map([...groups].map(([group, items]) => {
				const values = items.map(column.value).sort((a, b) => a - b);
				const margin = Math.floor(values.length / 5);
				return [group, margin ? { low: values[margin - 1], high: values[values.length - margin] } : null];
			})));
		}
		return limits;
	}

	function heatClass(column, item, value, limits) {
		const limit = limits.get(column.key)?.get(Items.comparedWith(item));
		if (!limit || value === 0 || limit.low === limit.high) {
			return "";
		}
		return value >= limit.high ? "high" : value <= limit.low ? "low" : "";
	}

	function rowHtml(item, limits) {
		const before = !isCreated(item) && changes.has(keyOf(item)) && { ...item, data: item.file, name: item.gameName };
		return columns().map(column => {
			const value = column.value(item);
			const field = $("editing").checked && editedField(column, item);
			const old = before && column.key !== "grade" ? column.value(before) : value;
			const isChanged = old !== value;
			const classes = [column.numeric && "num", column.wrap && "wrap", heatClass(column, item, value, limits), isChanged && "changed", field && "edit"].filter(Boolean).join(" ");
			const was = isChanged && before
				? `<span class="was" title="Valeur du jeu">${column.key === "name" ? escape(old) : column.html(old, before)}</span>`
				: "";
			return `<td class="${classes}">${field ? control(item, field) : column.html(value, item)}${was}</td>`;
		}).join("");
	}

	/** Met les lignes à jour sans les redessiner : le champ où l'on écrit garde sa place et son curseur. */
	function refreshRows() {
		const limits = heatLimits();
		const fresh = document.createElement("tr");
		for (const row of $("rows").rows) {
			const item = find(row.dataset.item);
			if (!item) {
				continue;
			}
			fresh.innerHTML = rowHtml(item, limits);
			[...fresh.cells].forEach((cell, index) => {
				const shown = row.cells[index];
				if (shown.contains(document.activeElement)) {
					shown.className = cell.className;
				}
				else if (shown.outerHTML !== cell.outerHTML) {
					shown.replaceWith(cell.cloneNode(true));
				}
			});
		}
	}

	/** Le texte où cherche la recherche. */
	const searched = item => simplify([item.name, ...(item.data.tags ?? []).map(tagText), MATERIALS[item.data.type] ?? ""].join(" "));

	function matches(item, { search, id, nature, tag }) {
		return (state.category === "all" || item.category === state.category)
			&& (!search || item.id === id || searched(item).includes(search))
			&& (nature === "" || (!isMain(item.category) && item.data.nature === Number(nature)))
			&& (!tag || item.data.tags?.includes(tag));
	}

	function readFilters() {
		const search = simplify($("search").value.trim());
		return {
			search,
			id: /^(n°? ?|#)?\d+$/.test(search) ? Number(search.match(/\d+/)[0]) : null,
			nature: isMain(state.category) ? "" : $("nature").value,
			tag: $("tag").value
		};
	}

	function sorted(items) {
		const order = Object.keys(CATEGORIES);
		const standard = (a, b) => isCreated(b) - isCreated(a) || order.indexOf(a.category) - order.indexOf(b.category) || a.id - b.id;
		if (!state.sort) {
			return items.sort(standard);
		}
		const { value } = COLUMNS[state.sort.key];
		const direction = state.sort.descending ? -1 : 1;
		return items
			.map(item => ({ item, value: value(item) }))
			.sort((a, b) => direction * (typeof a.value === "string" ? a.value.localeCompare(b.value, "fr") : a.value - b.value) || standard(a.item, b.item))
			.map(({ item }) => item);
	}

	function drawHead() {
		$("head").innerHTML = `<tr>${columns().map(({ key, label, numeric, title }) => {
			const direction = state.sort?.key === key ? ` aria-sort="${state.sort.descending ? "descending" : "ascending"}"` : "";
			return `<th scope="col" class="${numeric ? "num" : ""}"${direction}><button type="button" data-sort="${key}"${title ? ` title="${title}"` : ""}>${label}</button></th>`;
		}).join("")}</tr>`;
	}

	function drawRarities(items) {
		const counts = Object.groupBy(items, item => item.data.rarity);
		$("rarities").innerHTML = RARITIES.map((_, rarity) => `<button type="button" data-rarity="${rarity}" aria-pressed="${state.rarities.has(rarity)}">
			${escape(rarityText(rarity))} <span>${counts[rarity]?.length ?? 0}</span>
		</button>`).join("");
	}

	/** Redessine toute la liste : après un filtre, un tri ou un changement d'onglet. */
	function draw() {
		const filters = readFilters();
		const found = state.items.filter(item => matches(item, filters));
		state.shown = sorted(found.filter(item => !state.rarities.size || state.rarities.has(item.data.rarity)));
		drawRarities(found);
		drawHead();
		const limits = heatLimits();
		$("rows").innerHTML = state.shown.map(item => `<tr data-item="${keyOf(item)}">${rowHtml(item, limits)}</tr>`).join("");

		const total = state.items.filter(item => state.category === "all" || item.category === state.category).length;
		const isFiltered = state.shown.length < total;
		$("count").textContent = isFiltered ? `${number(state.shown.length)} sur ${number(total)}` : `${number(total)} au total`;
		$("reset").hidden = !isFiltered;
		$("frame").hidden = !state.shown.length;
		$("empty").hidden = state.shown.length > 0;
	}

	/** Les réglages qui dépendent de l'onglet : le nombre d'objets, les étiquettes, l'effet et le niveau. */
	function drawSettings() {
		const counts = Object.groupBy(state.items, item => item.category);
		$("tabs").innerHTML = [["all", { label: "Tout" }], ...Object.entries(CATEGORIES)].map(([key, { label }]) => {
			const isActive = key === state.category;
			const count = key === "all" ? state.items.length : counts[key]?.length ?? 0;
			return `<button type="button" data-category="${key}" class="${isActive ? "active" : ""}" aria-pressed="${isActive}">${label}${count ? ` <span class="tab-count">${number(count)}</span>` : ""}</button>`;
		}).join("");

		const items = state.category === "all" ? state.items : counts[state.category] ?? [];
		const tags = [...new Set(items.flatMap(item => item.data.tags ?? []))].map(tag => [tag, tagText(tag)]).sort(byName);
		const tag = $("tag").value;
		$("tag").replaceChildren(new Option("Toutes", ""), ...tags.map(([key, text]) => new Option(text, key, false, key === tag)));

		const nature = $("nature").value;
		$("nature").replaceChildren(new Option("Tous", ""), ...NATURES
			.map((_, key) => new Option(natureText(key), key, false, String(key) === nature))
			.filter(({ value }) => value === nature || items.some(item => item.data.nature === Number(value))));
		$("nature-field").hidden = isMain(state.category);

		const level = $("level").value;
		$("level").replaceChildren(...Items.levels().map((multiplier, key) =>
			new Option(key ? `Niveau ${key} (+${number(Math.round((multiplier - 1) * 100))} %)` : "Aucune", key, false, String(key) === level)));
		$("level-field").hidden = state.category === "objects" || state.category === "potions";
	}

	function drawAll() {
		drawSettings();
		draw();
		drawChanges();
	}

	// ---------- Les modifications ----------

	function changeHtml(item) {
		const { fields } = changes.get(keyOf(item));
		const values = Object.keys(fields).map(field => {
			const before = isCreated(item) ? "" : `<s>${escape(fieldText(field, original(item, field)))}</s> `;
			return `<span class="changes__value">${escape(fieldName(item, field))} : ${before}<strong>${escape(fieldText(field, current(item, field)))}</strong></span>`;
		});
		return `<li data-item="${keyOf(item)}">
			<button class="item" type="button" data-open>
				<span class="item__emoji" aria-hidden="true">${escape(item.emoji)}</span>
				<span><span class="item__name">${escape(item.name)}</span><span class="item__id">${CATEGORIES[item.category].one} n° ${item.id}${isCreated(item) ? " · nouveau" : ""}</span></span>
			</button>
			<div class="changes__values">${values.join("")}</div>
			<div class="changes__actions">
				<button class="tool-button tool-button--secondary tool-button--small" type="button" data-copy>Copier le fichier</button>
				<button class="tool-button tool-button--secondary tool-button--small" type="button" data-undo>${isCreated(item) ? "Supprimer" : "Annuler"}</button>
			</div>
		</li>`;
	}

	function drawChanges() {
		const { size } = changes;
		const items = [...changes.keys()].map(find).filter(Boolean);
		const absent = size - items.length;
		$("changes-list").innerHTML = items.map(changeHtml).join("")
			+ (absent ? `<li class="hint">${absent > 1 ? `${number(absent)} autres objets modifiés n’existent` : "Un autre objet modifié n’existe"} pas sur cette branche.</li>` : "");
		$("changes-hint").hidden = size > 0;
		$("export").hidden = $("undo-all").hidden = !size;
		$("changes-link").hidden = !size;
		$("changes-link").textContent = `${number(size)} ${size > 1 ? "objets modifiés" : "objet modifié"}`;
	}

	function create(category) {
		const item = createItem(category);
		changes.set(keyOf(item), { created: true, fields: {} });
		unsaved = true;
		refreshItem(item);
		Items.rank(state.items);
		drawAll();
		openSheet(item);
		$("sheet").querySelector("[data-field=name]").select();
	}

	function exportChanges() {
		const date = new Date();
		Tools.download(`crownicles-objets-${state.branch.replace(/[^\w.-]+/g, "-")}-${date.toISOString().slice(0, 10)}.json`,
			JSON.stringify({ version: 2, branch: state.branch, date, changes: Object.fromEntries(changes) }, null, 2));
		unsaved = false;
	}

	/** Vrai si la valeur d'un fichier importé a sa place dans ce champ. */
	function isValid(field, value) {
		if (NUMBER_FIELDS.includes(field)) {
			return Number.isInteger(value);
		}
		return {
			name: () => typeof value === "string" && value.trim() !== "",
			rarity: () => value in RARITIES,
			nature: () => value in NATURES,
			materialCategory: () => value in MATERIAL_CATEGORIES,
			type: () => value === null || value in MATERIALS,
			tags: () => Array.isArray(value) && value.every(tag => typeof tag === "string")
		}[field]?.() ?? false;
	}

	const fieldsOf = category => ["name", "rarity", "tags", ...isMain(category)
		? [CATEGORIES[category].raw, ...STATS, "type", "materialCategory"]
		: ["nature", "power", ...category === "potions" ? ["usages"] : []]];

	function importChange(item, fields) {
		for (const field of fieldsOf(item.category)) {
			if (field in fields && isValid(field, fields[field])) {
				setField(item, field, fields[field]);
			}
		}
	}

	/** Les fichiers de l'ancienne page contiennent tous les objets, avec l'attaque ou la défense déjà calculée. */
	function importOldFile(saved) {
		for (const category of Object.keys(CATEGORIES)) {
			for (const old of saved.items[category] ?? []) {
				const { main, raw } = CATEGORIES[category];
				const { type, materialCategory, ...fields } = old;
				if (isMain(category)) {
					fields[main] = (old[main] ?? 0) - Items.fromRaw(old[raw] ?? 0, old.rarity);
				}
				let item = find(`${category}/${old.id}`);
				if (!item && Number.isInteger(old.id)) {
					item = createItem(category, old.id);
					changes.set(keyOf(item), { created: true, fields: {} });
					refreshItem(item);
				}
				if (item) {
					importChange(item, fields);
				}
			}
		}
	}

	async function importFile(file) {
		let saved;
		try {
			saved = JSON.parse(await file.text());
		}
		catch {
			saved = null;
		}
		if (typeof saved?.branch !== "string" || !(saved.changes ?? saved.items)) {
			Tools.message($("message"), "Ce fichier ne vient pas de cette page : rien n’a été repris.", "error");
			$("message").scrollIntoView({ block: "center" });
			return;
		}
		changes = new Map();
		if (![...$("branch").options].some(option => option.value === saved.branch)) {
			$("branch").add(new Option(saved.branch, saved.branch));
		}
		$("branch").value = saved.branch;
		if (!await load(saved.branch)) {
			return;
		}
		if (saved.changes) {
			for (const [key, change] of Object.entries(saved.changes)) {
				const [category, id] = key.split("/");
				let item = find(key);
				if (!item && change.created && category in CATEGORIES && /^\d+$/.test(id)) {
					item = createItem(category, Number(id));
					changes.set(key, { created: true, fields: {} });
					refreshItem(item);
				}
				if (item) {
					importChange(item, change.fields ?? {});
				}
			}
		}
		else {
			importOldFile(saved);
		}
		unsaved = false;
		drawAll();
		Tools.message($("message"), changes.size ? `${number(changes.size)} ${changes.size > 1 ? "objets modifiés repris" : "objet modifié repris"}.` : "Ce fichier ne change rien à cette branche.", "success");
		$("message").scrollIntoView({ block: "center" });
	}

	// ---------- La fiche d'un objet ----------

	/** Ce qui se recalcule pendant que l'on écrit. */
	function sheetLive(item) {
		const { position, total, grade } = item.rank ?? {};
		const others = isMain(item.category)
			? CATEGORIES[item.category].label.toLowerCase()
			: `${CATEGORIES[item.category].label.toLowerCase()} du même effet`;
		const rank = item.rank
			? `<p class="sheet__rank">${gradeBadge(item)} ${number(position)}${position === 1 ? (item.category === "objects" ? "er" : "re") : "e"} sur ${number(total)} ${others}, à rareté compensée</p>`
			: "";
		if (!isMain(item.category)) {
			const cap = item.category === "objects" && isFight(item) ? "<p class=\"hint\">Le bonus ne dépasse jamais 2 fois la valeur que donne la classe du joueur.</p>" : "";
			return `<p class="sheet__effect">${escape(`${state.icons.nature[item.data.nature] ?? ""} ${effectText(item)}`)}</p>${cap}${rank}`;
		}
		const values = Items.levels().map((_, level) => Items.stats(item, level));
		return `<div class="tool-stats sheet__stats">${STATS.map(stat => `<div class="tool-stat">${STAT_NAMES[stat]}<strong>${number(values[0][stat])}</strong></div>`).join("")}</div>
			${rank}
			<div class="tool-table"><table>
				<thead><tr><th scope="col">Niveau</th>${values.map((_, level) => `<th scope="col" class="num">${level}</th>`).join("")}</tr></thead>
				<tbody>${STATS.map(stat => `<tr><th scope="row">${STAT_NAMES[stat]}</th>${values.map(value => `<td class="num">${number(value[stat])}</td>`).join("")}</tr>`).join("")}</tbody>
			</table></div>`;
	}

	/** Les actions et le fichier, qui changent aussi avec la saisie. */
	function sheetFoot(item) {
		const path = `Core/resources/${item.category}/${item.id}.json`;
		const link = isCreated(item) ? escape(path) : `<a href="${REPOSITORY}/${state.branch.split("/").map(encodeURIComponent).join("/")}/${path}" target="_blank" rel="noopener">${path}</a>`;
		const undoText = isCreated(item) ? "Supprimer cet objet" : "Revenir aux valeurs du jeu";
		return `<h3>Fichier du jeu</h3>
			<p class="hint">${link}${changes.get(keyOf(item))?.fields.name ? "<br>Le nom se change à part, dans Lang/fr/models.json." : ""}</p>
			<pre class="tool-code" tabindex="0">${escape(gameFile(item).trimEnd())}</pre>
			<div class="sheet__actions">
				<button class="tool-button" type="button" data-copy>Copier le fichier</button>
				<button class="tool-button tool-button--secondary" type="button" data-download>Télécharger</button>
				${changes.has(keyOf(item)) ? `<button class="tool-button tool-button--secondary" type="button" data-undo>${undoText}</button>` : ""}
			</div>`;
	}

	const sheetTitle = item => `<span aria-hidden="true">${escape(item.emoji)}</span> ${escape(item.name)}`;
	const sheetSubtitle = item => `${CATEGORIES[item.category].one} n° ${item.id} · ${escape(rarityText(item.data.rarity))}`;

	function drawSheet() {
		const item = state.opened;
		const { category } = item;
		const inputs = fieldsOf(category).filter(field => field !== "tags"
			&& !(field === "usages" && !isFight(item))
			&& !(field === "power" && [NATURE.NONE, NATURE.REMEDY].includes(item.data.nature)));
		const known = new Set([...state.items.filter(other => other.category === category).flatMap(other => other.data.tags ?? []), ...item.data.tags ?? []]);
		const index = state.shown.indexOf(item);
		const arrow = (step, label, path) => `<button class="icon" type="button" data-step="${step}" aria-label="${label}"${state.shown[index + step] && index >= 0 ? "" : " disabled"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
		$("sheet").innerHTML = `<div class="sheet__body" data-item="${keyOf(item)}">
			<header class="sheet__head">
				<div class="sheet__names"><h2 id="sheet-title">${sheetTitle(item)}</h2><p>${sheetSubtitle(item)}</p></div>
				${arrow(-1, "Objet précédent", "m18 15-6-6-6 6")}
				${arrow(1, "Objet suivant", "m6 9 6 6 6-6")}
				<button class="icon" type="button" data-close aria-label="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
			</header>
			<div class="sheet__live">${sheetLive(item)}</div>
			<h3>Valeurs</h3>
			<div class="sheet__fields">${inputs.map(field => `<div class="tool-field${field === "name" || field === "materialCategory" ? " sheet__wide" : ""}">
				<label for="${field}-${category}-${item.id}">${fieldName(item, field)}</label>${control(item, field)}
			</div>`).join("")}</div>
			${known.size ? `<fieldset class="sheet__tags"><legend>Étiquettes</legend>${[...known].map(tag => [tag, tagText(tag)]).sort(byName).map(([tag, text]) =>
				`<label class="tool-check"><input type="checkbox" data-tag="${escape(tag)}"${item.data.tags?.includes(tag) ? " checked" : ""}> ${escape(text)}</label>`).join("")}</fieldset>` : ""}
			<div class="sheet__foot">${sheetFoot(item)}</div>
		</div>`;
	}

	function refreshSheet() {
		const sheet = $("sheet");
		sheet.querySelector("h2").innerHTML = sheetTitle(state.opened);
		sheet.querySelector(".sheet__names p").innerHTML = sheetSubtitle(state.opened);
		sheet.querySelector(".sheet__live").innerHTML = sheetLive(state.opened);
		sheet.querySelector(".sheet__foot").innerHTML = sheetFoot(state.opened);
	}

	function openSheet(item) {
		state.opened = item;
		drawSheet();
		if (!$("sheet").open) {
			$("sheet").showModal();
		}
		$("sheet").scrollTop = 0;
	}

	$("sheet").addEventListener("close", () => {
		const key = state.opened && keyOf(state.opened);
		state.opened = null;
		// La fiche a pu changer ce que les filtres et le tri retiennent.
		drawAll();
		$("rows").querySelector(`[data-item="${key}"] [data-open]`)?.focus();
	});

	// ---------- Les actions ----------

	document.addEventListener("click", async event => {
		const button = event.target.closest("button");
		const item = find(event.target.closest("[data-item]")?.dataset.item);
		if (event.target === $("sheet") || button?.matches("[data-close]")) {
			$("sheet").close();
		}
		else if (!button || !item) {
			return;
		}
		else if (button.matches("[data-open]")) {
			openSheet(item);
		}
		else if (button.matches("[data-step]")) {
			const step = Number(button.dataset.step);
			openSheet(state.shown[state.shown.indexOf(item) + step]);
			$("sheet").querySelector(`[data-step="${step}"]:not(:disabled), [data-close]`).focus();
		}
		else if (button.matches("[data-copy]")) {
			Tools.copy(gameFile(item), button);
		}
		else if (button.matches("[data-download]")) {
			Tools.download(`${item.id}.json`, gameFile(item));
		}
		else if (button.matches("[data-undo]")) {
			undo(item);
			if (state.opened && !isCreated(item)) {
				drawSheet();
				$("sheet").querySelector("[data-close]").focus();
			}
			else if (state.opened) {
				$("sheet").close();
				return;
			}
			drawAll();
		}
	});

	$("tabs").addEventListener("click", ({ target }) => {
		const button = target.closest("[data-category]");
		if (!button || button.dataset.category === state.category) {
			return;
		}
		state.category = button.dataset.category;
		if (state.sort && !LAYOUTS[state.category].includes(state.sort.key)) {
			state.sort = null;
		}
		drawAll();
		$("frame").scrollTo(0, 0);
		$("tabs").querySelector(".active").focus();
	});

	$("rarities").addEventListener("click", ({ target }) => {
		const button = target.closest("[data-rarity]");
		if (button) {
			const rarity = Number(button.dataset.rarity);
			if (!state.rarities.delete(rarity)) {
				state.rarities.add(rarity);
			}
			draw();
			$("rarities").querySelector(`[data-rarity="${rarity}"]`).focus();
		}
	});

	// Un premier clic trie dans le sens utile, le suivant l'inverse, le troisième rend l'ordre du jeu.
	$("head").addEventListener("click", ({ target }) => {
		const key = target.closest("[data-sort]")?.dataset.sort;
		if (!key) {
			return;
		}
		const first = Boolean(COLUMNS[key].numeric) || key === "grade";
		if (state.sort?.key !== key) {
			state.sort = { key, descending: first };
		}
		else {
			state.sort = state.sort.descending === first ? { key, descending: !first } : null;
		}
		draw();
		$("head").querySelector(`[data-sort="${key}"]`).focus();
	});

	$("search").addEventListener("input", draw);
	for (const id of ["nature", "tag", "level", "editing", "colours"]) {
		$(id).addEventListener("change", draw);
	}

	$("reset").addEventListener("click", () => {
		$("search").value = "";
		$("nature").value = "";
		$("tag").value = "";
		state.rarities.clear();
		draw();
		$("search").focus();
	});

	$("add").innerHTML = Object.entries(CATEGORIES).map(([category, { add }]) =>
		`<button class="tool-button tool-button--secondary tool-button--small" type="button" data-add="${category}">${add}</button>`).join("");
	$("add").addEventListener("click", ({ target }) => {
		if (target.dataset.add) {
			create(target.dataset.add);
		}
	});

	$("export").addEventListener("click", exportChanges);
	$("undo-all").addEventListener("click", () => {
		if (confirm(`Annuler toutes tes modifications (${changes.size}) ?`)) {
			[...changes.keys()].map(find).filter(Boolean).forEach(undo);
			changes.clear();
			unsaved = false;
			drawAll();
		}
	});
	$("import").addEventListener("change", ({ target }) => {
		if (target.files[0]) {
			importFile(target.files[0]).finally(() => {
				target.value = "";
			});
		}
	});
	$("retry").addEventListener("click", () => load(state.branch));
	window.addEventListener("beforeunload", event => {
		if (unsaved && changes.size) {
			event.preventDefault();
		}
	});

	// ---------- Le chargement ----------

	/** Lit une branche. Renvoie faux si la lecture a échoué, ou si une autre branche a été choisie entre-temps. */
	async function load(branch) {
		const request = ++loading;
		const isLatest = () => request === loading;
		state.branch = branch;
		$("content").hidden = $("retry").hidden = true;
		Tools.message($("message"), `Lecture des objets de la branche ${branch}…`, "loading");
		try {
			const loaded = await Items.load(branch, (done, total) => {
				if (isLatest()) {
					$("message").textContent = `Lecture des objets : ${number(done)} sur ${number(total)}`;
				}
			});
			if (!isLatest()) {
				return false;
			}
			Items.useMultipliers(loaded);
			state.items = loaded.items;
			state.icons = loaded.icons;
			applyChanges();
			drawAll();
			$("content").hidden = false;
			Tools.message($("message"), "");
			return true;
		}
		catch (error) {
			if (isLatest()) {
				console.warn(error);
				Tools.message($("message"), `La branche ${branch} n’a pas pu être lue. ${error instanceof TypeError ? "Vérifie ta connexion à internet." : error.message}`, "error");
				$("retry").hidden = false;
			}
			return false;
		}
	}

	drawSettings();
	drawRarities([]);
	load(GameData.branchPicker($("branch"), { onChange: load }));
})();
