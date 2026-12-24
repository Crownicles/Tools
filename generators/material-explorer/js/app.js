"use strict";

(function () {
	const { TYPES, RARITIES, LEVELS } = MaterialGame;
	const { escape } = Tools;
	const $ = id => document.getElementById(id);

	const TABS = ["materiaux", "sources", "besoins", "objets", "boss", "biomes", "comparer"];
	const LIST_TABS = ["materiaux", "sources", "besoins"];
	const FILTERS = ["search", "type", "rarity", "source", "use"];
	const MAX_COMPARED = 6;

	let game = null;
	let loading = 0;
	let tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : TABS[0];
	let needsSort = { key: "total", descending: true };
	let selectedItem = null;
	const compared = new Set();

	const number = (value, digits = 0) => value.toLocaleString("fr-FR", { maximumFractionDigits: digits });
	const average = value => value.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
	const percent = value => value.toLocaleString("fr-FR", { style: "percent", maximumFractionDigits: 1 });
	const plural = (count, one, many = `${one}s`) => `${number(count)}\u00a0${count > 1 ? many : one}`;
	const range = ({ min, max }) => min === max ? `×${min}` : `×${min} à ${max}`;
	const plain = text => String(text).normalize("NFD").replace(/\p{M}/gu, "").replace(/’/g, "'").toLowerCase();
	const found = (thing, search) => !search || plain(thing.name).includes(search) || String(thing.id) === search.replace("#", "");
	const byName = (a, b) => a.name.localeCompare(b.name, "fr");
	const nothing = "<span class=\"none\">Aucun</span>";
	const dash = "<span class=\"none\" aria-label=\"Aucune\">–</span>";

	/* ---------- Morceaux communs ---------- */

	const RARITY_BADGES = { 1: "", 2: " tool-badge--green", 3: " tool-badge--gold" };
	const rarityBadge = material => `<span class="tool-badge${RARITY_BADGES[material.rarity] ?? ""}">${escape(material.rarityName)}</span>`;

	/** Le nom d'un matériau, qui ouvre sa fiche. */
	const materialLink = material => `<button type="button" class="link" data-material="${material.id}"><span class="emoji" aria-hidden="true">${escape(material.emoji)}</span>${escape(material.name)}</button>`;
	const itemLink = item => `<button type="button" class="link" data-item="${item.key}"><span class="emoji" aria-hidden="true">${escape(item.emoji)}</span>${escape(item.name)}</button>`;

	/** Une liste de lignes : le texte à gauche, le chiffre à droite. */
	const list = rows => rows.length
		? `<ul class="rows">${rows.map(([text, value]) => `<li><span>${text}</span>${value ? `<span class="rows__value">${value}</span>` : ""}</li>`).join("")}</ul>`
		: nothing;

	const named = entry => `${escape(entry.emoji)} ${escape(entry.name)}`;
	const SOURCES = {
		boss: ["Boss des îles", entry => [`${named(entry)} <small>${escape(entry.place)}</small>`, `${average(entry.average)} par victoire`]],
		biome: ["Expéditions et chemins", entry => [named(entry), `${percent(entry.chance)} du butin`]],
		compost: ["Compost", entry => [named(entry), percent(entry.chance)]],
		recipe: ["Fabriqué en cuisine", entry => [`${named(entry)} <small>niveau ${entry.level}</small>`, `×${entry.quantity}`]],
		event: ["Événements", entry => [
			`${escape(entry.choice)} <small>événement ${entry.event}${entry.among > 1 ? `, un au hasard parmi ${entry.among}` : ""}</small>`, range(entry)
		]]
	};
	const USES = {
		recipe: ["Recettes de cuisine", entry => [`${named(entry)} <small>niveau ${entry.level}</small>`, `×${entry.quantity}`]],
		event: ["Événements", entry => [
			`${escape(entry.choice)} <small>événement ${entry.event}${entry.among > 1 ? `, un des ${entry.among} acceptés` : ""}</small>`, range(entry)
		]],
		other: ["Autres usages", entry => [escape(entry)]]
	};
	const rowsOf = (group, kind, entries) => list(entries.map(group[kind][1]));
	const isEmpty = lists => Object.values(lists).every(entries => !entries.length);
	const totalNeeded = material => material.uses.upgrade.reduce((total, use) => total + use.total, 0);

	/* ---------- Matériaux, sources et besoins : la même liste filtrée ---------- */

	function filteredMaterials() {
		const search = plain($("search").value.trim());
		const [type, rarity, source, use] = FILTERS.slice(1).map(id => $(id).value);
		const has = (lists, kind) => !kind || (kind === "none" ? isEmpty(lists) : lists[kind].length > 0);
		return [...game.materials.values()]
			.filter(material => found(material, search)
				&& (!type || material.type === type)
				&& (!rarity || String(material.rarity) === rarity)
				&& has(material.sources, source)
				&& has(material.uses, use))
			.sort(byName);
	}

	const SOURCE_WORDS = { boss: ["boss", "boss"], biome: ["biome"], compost: ["plante"], recipe: ["recette"], event: ["événement"] };
	const USE_WORDS = { upgrade: ["objet"], recipe: ["recette"], event: ["événement"], other: ["autre"] };
	const summary = (lists, words) => Object.entries(words)
		.filter(([kind]) => lists[kind].length)
		.map(([kind, word]) => plural(lists[kind].length, ...word))
		.join(" · ") || "<strong>Aucun</strong>";

	const materialCard = material => `
		<button type="button" class="tool-card material" data-material="${material.id}">
			<span class="material__emoji" aria-hidden="true">${escape(material.emoji)}</span>
			<span class="material__name">${escape(material.name)}</span>
			<span class="material__type">${escape(material.typeName)}</span>
			${rarityBadge(material)}
			<span class="material__facts"><b>Sources</b><span>${summary(material.sources, SOURCE_WORDS)}</span></span>
			<span class="material__facts"><b>Usages</b><span>${summary(material.uses, USE_WORDS)}</span></span>
		</button>`;

	const identity = material => `${materialLink(material)}<small>${escape(material.typeName)} · ${escape(material.rarityName.toLowerCase())}</small>`;

	/** Une case de tableau, sans la répétition d'un même événement. */
	const cell = lines => lines.length ? [...new Set(lines)].map(line => `<div>${line}</div>`).join("") : dash;

	const sourceRow = material => `
		<tr>
			<th scope="row">${identity(material)}</th>
			<td>${cell(material.sources.boss.map(named))}</td>
			<td>${cell(material.sources.biome.map(named))}</td>
			<td>${cell(material.sources.compost.map(named))}</td>
			<td>${cell(material.sources.recipe.map(named))}</td>
			<td>${material.sources.event.length ? [...new Set(material.sources.event.map(entry => entry.event))].map(id => `n° ${id}`).join(", ") : dash}</td>
		</tr>`;

	const NEEDS = [
		["name", "Matériau"],
		["weapons", "Armes"],
		["armors", "Armures"],
		["total", "Quantité totale"],
		["recipes", "Recettes"]
	];

	function renderNeeds(materials) {
		$("needs-head").innerHTML = `<tr>${NEEDS.map(([key, label]) => {
			const order = needsSort.key === key ? (needsSort.descending ? "descending" : "ascending") : "none";
			return `<th scope="col" class="${key === "name" ? "" : "num"}" aria-sort="${order}"><button type="button" data-sort="${key}">${label}</button></th>`;
		}).join("")}</tr>`;
		const direction = needsSort.descending ? -1 : 1;
		$("needs").innerHTML = materials.map(material => ({
			material,
			name: material.name,
			weapons: material.uses.upgrade.filter(use => use.item.kind === "weapon").length,
			armors: material.uses.upgrade.filter(use => use.item.kind === "armor").length,
			total: totalNeeded(material),
			recipes: material.uses.recipe.length
		})).sort((a, b) => (needsSort.key === "name" ? direction * byName(a, b) : direction * (a[needsSort.key] - b[needsSort.key])) || byName(a, b))
			.map(row => `
				<tr>
					<th scope="row">${identity(row.material)}</th>
					<td class="num">${number(row.weapons)}</td>
					<td class="num">${number(row.armors)}</td>
					<td class="num"><strong>${number(row.total)}</strong></td>
					<td class="num">${number(row.recipes)}</td>
				</tr>`).join("");
	}

	function renderList() {
		const materials = filteredMaterials();
		const orphans = materials.filter(material => isEmpty(material.sources)).length;
		$("count").textContent = `${plural(materials.length, "matériau", "matériaux")}${materials.length < game.materials.size ? ` sur ${game.materials.size}` : ""}${orphans ? `, dont ${orphans} sans source précise` : ""}`;
		$("no-result").hidden = materials.length > 0;
		$(`view-${tab}`).hidden = !materials.length;
		if (tab === "materiaux") {
			$("materials").innerHTML = materials.map(materialCard).join("");
		}
		else if (tab === "sources") {
			$("sources").innerHTML = materials.map(sourceRow).join("");
		}
		else {
			renderNeeds(materials);
		}
	}

	/* ---------- Coût d'un objet ---------- */

	function renderItems() {
		const search = plain($("item-search").value.trim());
		const kind = $("item-kind").value;
		const items = game.items.filter(item => (!kind || item.kind === kind) && found(item, search));
		$("item-list").innerHTML = items.map(item => `
			<button type="button" class="item" data-item="${item.key}" ${item === selectedItem ? "aria-current=\"true\"" : ""}>
				<span class="emoji" aria-hidden="true">${escape(item.emoji)}</span>
				<span>${escape(item.name)}</span>
				<small>${escape(item.rarityName)}</small>
			</button>`).join("") || "<p class=\"note\">Aucun objet ne correspond.</p>";
	}

	function renderItem() {
		const item = selectedItem;
		const total = key => item.levels.reduce((sum, level) => sum + level[key], 0);
		const costRow = (label, key) => `
			<tr>
				<th scope="row">${label}</th>
				${item.levels.map(level => `<td class="num">${level[key] ? number(level[key]) : dash}</td>`).join("")}
				<td class="num"><strong>${number(total(key))}</strong></td>
			</tr>`;
		$("item").innerHTML = `
			<h2>${escape(item.emoji)} ${escape(item.name)}</h2>
			<p class="note">${item.kind === "weapon" ? "Arme" : "Armure"} · ${escape(item.rarityName)} · n° ${item.id}</p>
			<div class="tool-table">
				<table>
					<thead>
						<tr><th scope="col">Matériau</th>${LEVELS.map(level => `<th scope="col" class="num">Niv. ${level}</th>`).join("")}<th scope="col" class="num">Total</th></tr>
					</thead>
					<tbody>
						${item.needs.map(({ material, quantities, total: needed }) => `
							<tr>
								<th scope="row">${materialLink(material)}<small>${escape(material.rarityName)}</small></th>
								${quantities.map(quantity => `<td class="num">${quantity || dash}</td>`).join("")}
								<td class="num"><strong>${needed}</strong></td>
							</tr>`).join("")}
					</tbody>
					<tbody class="costs">
						${costRow("💰 Prix du forgeron", "money")}
						${costRow("💎 Gemmes", "gems")}
						${costRow("💰 Acheter tous les matériaux", "purchase")}
					</tbody>
				</table>
			</div>
			<p class="note">Les niveaux 1 à 4 se font chez le forgeron, le niveau 5 chez le forgeron royal. Les deux vendent les matériaux qui manquent, en plus du prix de l’amélioration ; chaque unité achetée d’un coup renchérit la suivante.</p>`;
	}

	function selectItem(key) {
		selectedItem = game.items.find(item => item.key === key);
		renderItems();
		renderItem();
	}

	/* ---------- Boss et biomes ---------- */

	const lootTable = (columns, loot) => `
		<table class="loot">
			<thead><tr><th scope="col">Matériau</th>${columns.map(([label]) => `<th scope="col" class="num">${label}</th>`).join("")}</tr></thead>
			<tbody>${[...loot].sort((a, b) => b.chance - a.chance || byName(a.material, b.material)).map(entry => `
				<tr>
					<th scope="row">${materialLink(entry.material)}<small>${escape(entry.material.rarityName)}</small></th>
					${columns.map(([, value]) => `<td class="num">${value(entry)}</td>`).join("")}
				</tr>`).join("")}
			</tbody>
		</table>`;

	function renderBosses() {
		const { drops, islands, homeless } = game;
		$("view-boss").innerHTML = `
			<p class="note">Une victoire donne de ${drops.min} à ${drops.max} matériaux, ${number(drops.average, 1)} en moyenne. Chacun est tiré à part ; un commun a six fois plus de chances de sortir qu’un rare.</p>
			${islands.map(island => `
				<h2 class="tool-title">${escape(island.name)}</h2>
				<div class="tool-grid loots">${island.places.flatMap(place => place.monsters.map(monster => `
					<article class="tool-card">
						<h3>${named(monster)}</h3>
						<p class="note">${escape(place.name)}</p>
						${lootTable([["Chance", entry => percent(entry.chance)], ["Par victoire", entry => average(entry.average)]], monster.loot)}
					</article>`)).join("")}
				</div>`).join("")}
			${homeless.length ? `<p class="note">Hors des îles, ces adversaires ne donnent aucun matériau : ${homeless.map(monster => escape(monster.name)).join(", ")}.</p>` : ""}`;
	}

	function renderBiomes() {
		const { expedition, found: quantity, biomes } = game;
		const drops = expedition.byIndex.slice(expedition.from);
		$("view-biomes").innerHTML = `
			<p class="note">Une expédition réussie rapporte de ${Math.min(...drops)} à ${Math.max(...drops)} matériaux du biome, selon son indice de récompense (rien à l’indice 0). Sur la route, le petit événement « matériau trouvé » en donne ${quantity.MIN} à ${quantity.MAX} du même genre, parfois bien plus.</p>
			<div class="tool-grid loots">${biomes.map(biome => `
				<article class="tool-card">
					<h3>${named(biome)}</h3>
					${lootTable([["Expédition", entry => percent(entry.chance)], ["Sur la route", entry => percent(entry.found)]], biome.loot)}
					<details>
						<summary>${plural(biome.locations.length, "lieu", "lieux")}</summary>
						<p>${biome.locations.map(location => escape(location.name)).join(", ")}</p>
					</details>
				</article>`).join("")}
			</div>`;
	}

	/* ---------- Comparer ---------- */

	function renderCompare() {
		const materials = [...compared].map(id => game.materials.get(id));
		const full = materials.length >= MAX_COMPARED;
		$("compare-add").innerHTML = `<option value="">${full ? `${MAX_COMPARED} matériaux au plus` : "Choisir…"}</option>${
			[...game.materials.values()].filter(material => !compared.has(material.id)).sort(byName)
				.map(material => `<option value="${material.id}">${escape(material.emoji)} ${escape(material.name)}</option>`).join("")}`;
		$("compare-add").disabled = full;
		$("compare-clear").disabled = !materials.length;
		if (!materials.length) {
			$("compare").innerHTML = "<div class=\"tool-empty\"><p>Choisis des matériaux pour voir leurs sources et leurs usages côte à côte.</p></div>";
			return;
		}
		const row = (label, content) => `<tr><th scope="row">${label}</th>${materials.map(material => `<td>${content(material)}</td>`).join("")}</tr>`;
		$("compare").innerHTML = `
			<div class="tool-table compare">
				<table>
					<thead><tr><td></td>${materials.map(material => `
						<th scope="col">${materialLink(material)}
							<button type="button" class="remove" data-remove="${material.id}" aria-label="Retirer ${escape(material.name)}">Retirer</button>
						</th>`).join("")}</tr></thead>
					<tbody>
						${row("Type", material => escape(material.typeName))}
						${row("Rareté", rarityBadge)}
						${Object.keys(SOURCES).map(kind => row(SOURCES[kind][0], material => rowsOf(SOURCES, kind, material.sources[kind]))).join("")}
						${row("Améliorations", material => `${plural(material.uses.upgrade.length, "objet")}, ×${number(totalNeeded(material))} en tout`)}
						${Object.keys(USES).map(kind => row(kind === "event" ? "Demandé par des événements" : USES[kind][0], material => rowsOf(USES, kind, material.uses[kind]))).join("")}
					</tbody>
				</table>
			</div>`;
	}

	/* ---------- La fiche d'un matériau ---------- */

	function openSheet(id) {
		const material = game.materials.get(id);
		const { sources, uses } = material;
		const groups = (group, lists) => Object.keys(group).filter(kind => lists[kind].length)
			.map(kind => `<h4>${group[kind][0]}</h4>${rowsOf(group, kind, lists[kind])}`).join("");
		const upgrades = [...uses.upgrade].sort((a, b) => b.total - a.total || byName(a.item, b.item));
		const isCompared = compared.has(id);
		$("sheet").innerHTML = `
			<header class="sheet__head">
				<span class="material__emoji" aria-hidden="true">${escape(material.emoji)}</span>
				<div>
					<h2 id="sheet-title">${escape(material.name)}</h2>
					<p>${escape(material.typeName)} · n° ${id} ${rarityBadge(material)}</p>
				</div>
				<button type="button" class="tool-button tool-button--secondary tool-button--small" data-close>Fermer</button>
			</header>
			<div class="sheet__body">
				<section>
					<h3>Où le trouver</h3>
					${groups(SOURCES, sources) || "<p>Aucune source précise : seulement le marchand de matériaux et les autres sources au hasard.</p>"}
				</section>
				<section>
					<h3>À quoi il sert</h3>
					${upgrades.length ? `
						<h4>Améliorations <small>${plural(upgrades.length, "objet")}, ×${number(totalNeeded(material))} en tout</small></h4>
						<div class="tool-table sheet__upgrades">
							<table>
								<thead><tr><th scope="col">Objet</th>${LEVELS.map(level => `<th scope="col" class="num">N${level}</th>`).join("")}</tr></thead>
								<tbody>${upgrades.map(({ item, quantities }) => `<tr><th scope="row">${itemLink(item)}</th>${quantities.map(quantity => `<td class="num">${quantity || dash}</td>`).join("")}</tr>`).join("")}</tbody>
							</table>
						</div>` : ""}
					${groups(USES, uses)}
					${isEmpty(uses) ? "<p>Rien ne le demande dans le jeu.</p>" : ""}
				</section>
			</div>
			<footer class="sheet__foot">
				<button type="button" class="tool-button tool-button--small" data-compare="${id}" ${!isCompared && compared.size >= MAX_COMPARED ? "disabled" : ""}>${isCompared ? "Voir la comparaison" : "Comparer"}</button>
			</footer>`;
		if (!$("sheet").open) {
			$("sheet").showModal();
		}
		$("sheet").scrollTop = 0;
	}

	/* ---------- Page ---------- */

	const VIEWS = {
		materiaux: renderList, sources: renderList, besoins: renderList,
		boss: renderBosses, biomes: renderBiomes, comparer: renderCompare,
		objets() {
			renderItems();
			renderItem();
		}
	};

	function show(name) {
		tab = name;
		const url = new URL(location.href);
		url.hash = name === TABS[0] ? "" : name;
		history.replaceState(null, "", url);
		for (const other of TABS) {
			const button = $(`tab-${other}`);
			button.classList.toggle("active", other === name);
			button.setAttribute("aria-selected", other === name);
			button.tabIndex = other === name ? 0 : -1;
			$(`view-${other}`).hidden = other !== name;
		}
		const button = $(`tab-${name}`);
		const bar = button.parentElement;
		bar.scrollLeft = button.offsetLeft - (bar.clientWidth - button.offsetWidth) / 2;
		const isList = LIST_TABS.includes(name);
		$("filters").hidden = !isList;
		$("count").hidden = !isList;
		$("no-result").hidden = true;
		VIEWS[name]();
	}

	function renderOtherSources() {
		$("other-sources").innerHTML = [
			"<b>Marchand de matériaux</b> : des lots au hasard, 60 % de communs, 30 % de peu communs et 10 % de rares.",
			"<b>Ferrailleur</b> : démonter une arme ou une armure rend des matériaux de ses propres améliorations.",
			"<b>Jardinier</b> : offre parfois un matériau commun.",
			...game.fireball ? ["<b>Cratère d’une boule de feu</b> : du fer brut et des matériaux rares."] : []
		].map(text => `<li>${text}</li>`).join("");
	}

	async function load(branch) {
		const attempt = ++loading;
		$("retry").hidden = true;
		$("content").classList.toggle("stale", Boolean(game));
		Tools.message($("status"), `Lecture de la branche ${branch}…`, "loading");
		try {
			const loaded = await MaterialGame.load(branch, (done, total) => {
				if (attempt === loading) {
					$("status").textContent = `Lecture de la branche ${branch} : ${number(done)} fichiers sur ${number(total)}`;
				}
			});
			if (attempt !== loading) {
				return;
			}
			game = loaded;
			selectedItem = game.items.find(item => item.key === selectedItem?.key) ?? game.items[0];
			for (const id of compared) {
				if (!game.materials.has(id)) {
					compared.delete(id);
				}
			}
			Tools.message($("status"), "");
			$("content").hidden = false;
			renderOtherSources();
			show(tab);
		}
		catch (error) {
			if (attempt !== loading) {
				return;
			}
			console.warn(error);
			// Les chiffres d'une autre branche ne doivent pas passer pour ceux de celle-ci.
			game = null;
			$("content").hidden = true;
			Tools.message($("status"), error instanceof TypeError ? "GitHub est injoignable. Vérifie ta connexion." : error.message, "error");
			$("retry").hidden = false;
		}
		finally {
			if (attempt === loading) {
				$("content").classList.remove("stale");
			}
		}
	}

	const option = ([value, label]) => new Option(label, value);
	$("type").append(...[["", "Tous"], ...Object.entries(TYPES).map(([type, [name, emoji]]) => [type, `${emoji} ${name}`])].map(option));
	$("rarity").append(...[["", "Toutes"], ...Object.entries(RARITIES)].map(option));

	$("filters").addEventListener("input", renderList);
	$("reset").addEventListener("click", () => {
		$("filters").reset();
		renderList();
		$("search").focus();
	});
	$("item-filters").addEventListener("input", renderItems);
	for (const form of [$("filters"), $("item-filters")]) {
		form.addEventListener("submit", event => event.preventDefault());
	}
	$("needs-head").addEventListener("click", event => {
		const key = event.target.closest("[data-sort]")?.dataset.sort;
		if (!key) {
			return;
		}
		needsSort = { key, descending: needsSort.key === key ? !needsSort.descending : key !== "name" };
		renderList();
		$("needs-head").querySelector(`[data-sort="${key}"]`).focus();
	});

	for (const name of TABS) {
		$(`tab-${name}`).addEventListener("click", () => show(name));
		$(`tab-${name}`).addEventListener("keydown", event => {
			const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
			if (step) {
				const next = TABS[(TABS.indexOf(name) + step + TABS.length) % TABS.length];
				show(next);
				$(`tab-${next}`).focus();
			}
		});
	}

	$("compare-add").addEventListener("change", () => {
		if ($("compare-add").value) {
			compared.add(Number($("compare-add").value));
			renderCompare();
		}
	});
	$("compare-clear").addEventListener("click", () => {
		compared.clear();
		renderCompare();
	});

	document.addEventListener("click", event => {
		const { material, item, remove, compare, close } = event.target.closest("button")?.dataset ?? {};
		if (material) {
			openSheet(Number(material));
		}
		else if (item) {
			const inList = event.target.closest("#item-list");
			if (inList) {
				const { scrollTop } = inList;
				selectItem(item);
				inList.scrollTop = scrollTop;
				inList.querySelector("[aria-current]").focus({ preventScroll: true });
			}
			else {
				$("sheet").close();
				$("item-filters").reset();
				selectedItem = game.items.find(other => other.key === item);
				show("objets");
				const row = $("item-list").querySelector("[aria-current]");
				$("item-list").scrollTop = row.offsetTop - $("item-list").offsetTop;
			}
			// Sur un téléphone, le coût est sous la liste.
			if ($("item").getBoundingClientRect().top > innerHeight * 0.6) {
				$("item").scrollIntoView({ behavior: "smooth" });
			}
		}
		else if (remove) {
			compared.delete(Number(remove));
			renderCompare();
		}
		else if (compare) {
			compared.add(Number(compare));
			$("sheet").close();
			show("comparer");
		}
		else if (close !== undefined || event.target === $("sheet")) {
			$("sheet").close();
		}
	});

	$("retry").addEventListener("click", () => load($("branch").value));
	load(GameData.branchPicker($("branch"), { onChange: load }));
})();
