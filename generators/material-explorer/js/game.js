"use strict";

/*
 * Tout ce que le jeu dit des matériaux, lu sur une branche : d'où ils viennent, à quoi ils servent, et ce que
 * coûte chaque amélioration. MaterialGame.load(branche) renvoie un objet complet, sans toucher à la page.
 */
window.MaterialGame = (function () {
	const RESOURCES = "Core/resources";
	const CONSTANTS = "Lib/src/constants";

	const TYPES = {
		metal: ["Métal", "⚙️"], alloy: ["Alliage", "🔩"], nature: ["Nature", "🌿"], spiritual: ["Spirituel", "✨"],
		magic: ["Magie", "🔮"], leather: ["Cuir", "🐄"], rope: ["Tissu et fil", "🪢"], poison: ["Poison", "☠️"],
		explosive: ["Explosif", "💥"], wood: ["Bois", "🪵"]
	};
	const RARITIES = { 1: "Commun", 2: "Peu commun", 3: "Rare" };
	const ITEM_RARITIES = ["Basique", "Commun", "Peu commun", "Exotique", "Rare", "Spécial", "Épique", "Légendaire", "Mythique"];

	// Les clés des énumérations ItemRarity et MaterialRarity du jeu.
	const ITEM_RARITY_KEYS = ["BASIC", "COMMON", "UNCOMMON", "EXOTIC", "RARE", "SPECIAL", "EPIC", "LEGENDARY", "MYTHICAL"];
	const RARITY_KEYS = { 1: "COMMON", 2: "UNCOMMON", 3: "RARE" };

	const LEVELS = [1, 2, 3, 4, 5];
	const BIOME_EMOJIS = {
		forest: "🌲", mountain: "⛰️", desert: "🏜️", swamp: "🐊", ruins: "🏚️", cave: "🦇", plains: "🌾", coast: "🏖️"
	};

	// Cent numéros de lieux par île, dans cet ordre. Les textes du jeu ne nomment que les deux premières.
	const ISLANDS = ["Île volcanique", "Île de glace", "Troisième île"];
	const FIRST_ISLAND_MAP = 1000;

	const sum = numbers => numbers.reduce((total, number) => total + number, 0);
	const byName = (a, b) => a.name.localeCompare(b.name, "fr");

	/** La valeur d'une constante écrite dans un fichier TypeScript du jeu, si elle ne contient que des littéraux. */
	function readConstant(source, name) {
		const start = new RegExp(`static readonly ${name}\\b[^=]*=\\s*`).exec(source);
		if (!start) {
			throw new Error(`La constante ${name} a changé dans le jeu : l'outil ne sait plus la lire.`);
		}
		const text = source.slice(start.index + start[0].length)
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/\/\/.*$/gm, "")
			.replace(/\bas const\b/g, "");
		if (!/^[[{]/.test(text)) {
			return JSON.parse(/^[\d._-]+/.exec(text)[0].replaceAll("_", ""));
		}
		let depth = 0;
		let end = 0;
		do {
			depth += "[{".includes(text[end]) ? 1 : "]}".includes(text[end]) ? -1 : 0;
			end++;
		} while (depth > 0 && end < text.length);
		return JSON.parse(text.slice(0, end)
			.replace(/\[\w+\.(\w+)\]\s*:/g, "$1:")
			.replace(/([{,]\s*)(\w+)\s*:/g, "$1\"$2\":")
			.replace(/,(\s*[}\]])/g, "$1"));
	}

	/** Une table d'emojis de CrowniclesIcons.ts : { identifiant: emoji }. */
	function readIcons(source, name) {
		const start = new RegExp(`\\n\\t${name}: \\{\\s*\\w+: "`).exec(source);
		if (!start) {
			return {};
		}
		const block = source.slice(start.index + 1, source.indexOf("\n\t}", start.index + 1));
		return Object.fromEntries([...block.matchAll(/(\w+): "([^"]+)"/g)].map(([, id, emoji]) => [id, emoji]));
	}

	/** Les matériaux du compost de chaque plante : { numéro de la plante: [numéros] }. */
	function readCompost(source) {
		const numbers = Object.fromEntries([...source.matchAll(/^\t([A-Z_]+) = (\d+)/gm)].map(([, key, id]) => [key, id]));
		return Object.fromEntries(
			[...source.matchAll(/id: PlantId\.(\w+),[^[]*?compostMaterials: \[([^\]]*)\]/g)]
				.map(([, key, list]) => [numbers[key], (list.replace(/\/\/.*$/gm, "").match(/\d+/g) ?? []).map(Number)])
		);
	}

	/** RandomUtils.deterministicShuffle : le même mélange que le jeu, au même arrondi près. */
	function shuffle(list, seed) {
		const result = [...list];
		let state = (seed >>> 0) || 1;
		for (let i = result.length - 1; i > 0; i--) {
			state = (state * 1103515245 + 12345) >>> 0;
			const j = state % (i + 1);
			[result[i], result[j]] = [result[j], result[i]];
		}
		return result;
	}

	/** MainItem.computeUpgradeMaterials : les matériaux d'un objet pour un niveau, dans l'ordre du jeu. */
	function upgradeRecipe(item, level, { totals, distincts, pools }) {
		const total = totals[ITEM_RARITY_KEYS[item.rarity]]?.[level];
		const distinct = distincts[item.rarity]?.levels[level - 1];
		const pool = pools[item.category];
		if (!total || !distinct || !pool) {
			return [];
		}
		return ["common", "uncommon", "rare"].flatMap((key, index) => {
			const rarity = index + 1;
			const quantity = total[RARITY_KEYS[rarity]];
			const count = Math.min(distinct[key], pool[key].length, quantity);
			if (count <= 0) {
				return [];
			}
			const order = shuffle(pool[key], item.id * 31 + rarity);
			return Array.from({ length: count }, (_, i) => ({
				id: order[(level - 1 + i) % order.length],
				rarity,
				quantity: Math.floor(quantity / count) + (i < quantity % count ? 1 : 0)
			}));
		});
	}

	/** BlacksmithUtils.getMaterialsPurchasePrice : chaque matériau acheté renchérit le suivant. */
	function purchasePrice(recipe, prices) {
		let bought = 0;
		let price = 0;
		for (const { rarity, quantity } of recipe) {
			for (let i = 0; i < quantity; i++) {
				price += Math.round(prices.material[RARITY_KEYS[rarity]] * (1 + bought * prices.bulk / 100));
				bought++;
			}
		}
		return price;
	}

	/** BlacksmithUtils.getUpgradePrice : l'épique sert de référence. */
	function upgradePrice(level, rarity, prices) {
		return Math.round(prices.base[level] * (1 + (rarity - ITEM_RARITY_KEYS.indexOf("EPIC")) * prices.rarityPercent / 100));
	}

	async function load(branch, onProgress) {
		const paths = new Set(await GameData.paths(branch));
		const counts = new Map();
		const folder = async name => {
			const files = await GameData.jsonFolder(branch, `${RESOURCES}/${name}`, (done, total) => {
				counts.set(name, [done, total]);
				onProgress?.(sum([...counts.values()].map(count => count[0])), sum([...counts.values()].map(count => count[1])));
			});
			if (!files.length) {
				throw new Error(`Le dossier ${name} n'existe pas sur la branche ${branch}.`);
			}
			return files;
		};
		const constants = name => GameData.text(branch, `${CONSTANTS}/${name}.ts`);
		// Des fichiers plus récents que d'autres : une branche ancienne s'en passe.
		const optional = name => paths.has(`${CONSTANTS}/${name}.ts`) ? constants(name) : null;

		const [
			materialFiles, poolFiles, distinctFiles, recipeFiles, weaponFiles, armorFiles, monsterFiles, biomeFiles,
			locationFiles, eventFiles, models, eventTexts, icons, itemSource, smithSource, plantSource, lootSource,
			expeditionSource, pveSource, smallEventSource, sailSource, veilSource
		] = await Promise.all([
			folder("materials"), folder("itemMaterialCategories"), folder("itemUpgradeMaterialCounts"),
			folder("cooking/recipes"), folder("weapons"), folder("armors"), folder("monsters"), folder("biomes"),
			folder("mapLocations"), folder("events"),
			GameData.json(branch, "Lang/fr/models.json"), GameData.json(branch, "Lang/fr/events.json"),
			GameData.text(branch, "Lib/src/CrowniclesIcons.ts"),
			constants("ItemConstants"), constants("BlacksmithConstants"), constants("PlantConstants"),
			constants("MaterialLootConstants"), constants("ExpeditionConstants"), constants("PVEConstants"),
			constants("SmallEventConstants"), optional("SailConstants"), optional("VeilTalismanConstants")
		]);

		const byId = files => Object.fromEntries(files.map(file => [file.id, file.data]));
		const placeName = id => models.map_locations[id]?.name ?? `Lieu n° ${id}`;

		/* Les matériaux */
		const materialIcons = readIcons(icons, "materials");
		const materials = new Map(materialFiles.map(({ id, data }) => {
			const [typeName, typeEmoji] = TYPES[data.type] ?? [data.type, "🧱"];
			return [Number(id), {
				id: Number(id),
				name: models.materials[id] ?? `Matériau n° ${id}`,
				emoji: materialIcons[id] ?? typeEmoji,
				type: data.type,
				typeName,
				rarity: data.rarity,
				rarityName: RARITIES[data.rarity] ?? "Rareté inconnue",
				sources: { boss: [], biome: [], compost: [], recipe: [], event: [] },
				uses: { recipe: [], upgrade: [], event: [], other: [] }
			}];
		}));
		const everyMaterial = [...materials.values()];

		/* Les butins : chaque unité est tirée à part, avec un poids par rareté. */
		const weights = readConstant(lootSource, "RARITY_WEIGHTS");
		const weightedLoot = ids => {
			const loot = ids.map(id => materials.get(id)).filter(Boolean)
				.map(material => ({ material, weight: weights[RARITY_KEYS[material.rarity]] }));
			const total = sum(loot.map(entry => entry.weight));
			return loot.map(({ material, weight }) => ({ material, chance: weight / total }));
		};

		const { MIN_DROPS: minDrops, MAX_DROPS: maxDrops } = readConstant(pveSource, "BOSS_LOOT");
		const averageDrops = (minDrops + maxDrops) / 2;
		const monsterIcons = readIcons(icons, "monsters");
		const monsters = monsterFiles.map(({ id, data }) => ({
			name: models.monsters[id]?.name ?? id,
			emoji: monsterIcons[id] ?? "⚔️",
			maps: data.maps ?? [],
			loot: weightedLoot(data.materialLoot ?? []).map(entry => ({ ...entry, average: entry.chance * averageDrops }))
		})).sort(byName);
		const places = [...new Set(monsters.flatMap(monster => monster.maps))].sort((a, b) => a - b).map(map => ({
			name: placeName(map),
			island: Math.floor((map - FIRST_ISLAND_MAP) / 100),
			monsters: monsters.filter(monster => monster.maps.includes(map))
		}));
		const islands = ISLANDS.map((name, index) => ({ name, places: places.filter(place => place.island === index) }))
			.filter(island => island.places.length);
		for (const place of places) {
			for (const monster of place.monsters) {
				for (const { material, average } of monster.loot) {
					material.sources.boss.push({ emoji: monster.emoji, name: monster.name, place: place.name, average });
				}
			}
		}

		/* Les biomes : le butin des expéditions, et celui du petit événement qui tire d'abord la rareté. */
		const drops = readConstant(expeditionSource, "MATERIAL_LOOT");
		const found = readConstant(smallEventSource, "FIND_MATERIAL");
		const foundChance = { 1: 1 - found.UNCOMMON_PROBABILITY - found.RARE_PROBABILITY, 2: found.UNCOMMON_PROBABILITY, 3: found.RARE_PROBABILITY };
		const locations = locationFiles.map(({ id, data }) => ({
			id: Number(id), name: placeName(id), biomes: data.biomes ?? []
		})).sort(byName);
		const biomes = biomeFiles.map(({ id, data }) => {
			const loot = weightedLoot(data.materialLoot);
			return {
				name: models.biomes?.[id] ?? id,
				emoji: BIOME_EMOJIS[id] ?? "🌍",
				locations: locations.filter(location => location.biomes.includes(id)),
				loot: loot.map(entry => ({
					...entry,
					found: foundChance[entry.material.rarity] / loot.filter(other => other.material.rarity === entry.material.rarity).length
				}))
			};
		}).sort(byName);
		for (const biome of biomes) {
			for (const { material, chance } of biome.loot) {
				material.sources.biome.push({ emoji: biome.emoji, name: biome.name, chance });
			}
		}

		/* Le compost */
		const plantIcons = readIcons(icons, "plants");
		for (const [plant, ids] of Object.entries(readCompost(plantSource))) {
			for (const id of ids) {
				materials.get(id)?.sources.compost.push({
					emoji: plantIcons[plant] ?? "🪴", name: models.plants[plant] ?? `Plante n° ${plant}`, chance: 1 / ids.length
				});
			}
		}

		/* Les recettes de cuisine. Le nom d'un remède renvoie à celui de sa potion. */
		const recipeIcons = readIcons(icons, "cookingRecipeTypes");
		const recipeName = id => (models.cooking.recipes[id] ?? id)
			.replace(/\$t\(models:(\w+)\.(\w+)\)/g, (reference, group, key) => models[group]?.[key] ?? reference);
		for (const { id, data } of recipeFiles) {
			const recipe = { emoji: recipeIcons[data.recipeType] ?? "🍳", name: recipeName(id), level: data.level };
			for (const { materialId, quantity } of data.materials ?? []) {
				materials.get(materialId)?.uses.recipe.push({ ...recipe, quantity });
			}
			if (data.outputType === "material") {
				materials.get(data.outputMaterialId)?.sources.recipe.push({ ...recipe, quantity: data.outputMaterialQuantity ?? 1 });
			}
		}

		/* Les événements : un choix peut donner un matériau, tiré parmi plusieurs, ou en demander. */
		const matching = filter => everyMaterial.filter(material =>
			(!filter.ids || filter.ids.includes(material.id))
			&& (!filter.type || filter.type === material.type)
			&& material.rarity >= (filter.rarity?.min ?? 0)
			&& material.rarity <= (filter.rarity?.max ?? Infinity));
		const addEvent = (list, entry) => {
			const known = list.find(other => other.event === entry.event && other.choice === entry.choice);
			if (known) {
				known.min = Math.min(known.min, entry.min);
				known.max = Math.max(known.max, entry.max);
				known.among = Math.min(known.among, entry.among);
			}
			else {
				list.push(entry);
			}
		};
		for (const { id, data } of eventFiles) {
			for (const [key, possibility] of Object.entries(data.possibilities ?? {})) {
				const choice = eventTexts[id]?.possibilities?.[key]?.text ?? "Ne rien choisir";
				for (const outcome of Object.values(possibility.outcomes ?? {})) {
					for (const [property, listOf] of [
						["giveMaterials", material => material.sources.event],
						["consumeMaterials", material => material.uses.event]
					]) {
						for (const filter of [outcome[property] ?? []].flat()) {
							const candidates = matching(filter);
							for (const material of candidates) {
								addEvent(listOf(material), {
									event: Number(id), choice, min: filter.quantity, max: filter.quantity, among: candidates.length
								});
							}
						}
					}
				}
			}
		}

		/* Les améliorations d'objets */
		const tables = {
			totals: readConstant(itemSource, "UPGRADE_MATERIALS_PER_ITEM_RARITY_AND_LEVEL"),
			distincts: byId(distinctFiles),
			pools: byId(poolFiles)
		};
		const prices = {
			base: readConstant(smithSource, "BASE_UPGRADE_PRICES"),
			rarityPercent: readConstant(smithSource, "RARITY_PRICE_MODIFIER_PERCENT"),
			material: readConstant(smithSource, "MATERIAL_BASE_PRICE"),
			bulk: readConstant(smithSource, "MATERIAL_BULK_PRICE_INCREASE_PERCENT"),
			gems: readConstant(smithSource, "GEM_COST_PER_RARITY")
		};
		const readItems = (files, kind, names, itemIcons) => files.map(({ id, data }) => {
			const item = {
				key: `${kind}-${id}`, kind, id: Number(id), name: names[id] ?? `Objet n° ${id}`,
				emoji: itemIcons[id] ?? (kind === "weapon" ? "🗡️" : "🛡️"),
				rarity: data.rarity, rarityName: ITEM_RARITIES[data.rarity] ?? "Rareté inconnue", category: data.materialCategory
			};
			item.levels = LEVELS.map(level => {
				const recipe = upgradeRecipe(item, level, tables);
				return {
					recipe,
					money: recipe.length ? upgradePrice(level, item.rarity, prices) : 0,
					// Le niveau 5 se fait chez le forgeron royal, qui demande aussi des gemmes.
					gems: recipe.length && level === 5 ? prices.gems[ITEM_RARITY_KEYS[item.rarity]] : 0,
					purchase: purchasePrice(recipe, prices)
				};
			});
			return item;
		});
		const items = [
			...readItems(weaponFiles, "weapon", models.weapons, readIcons(icons, "weapons")),
			...readItems(armorFiles, "armor", models.armors, readIcons(icons, "armors"))
		].filter(item => item.levels.some(level => level.recipe.length))
			.sort((a, b) => b.rarity - a.rarity || byName(a, b));
		for (const item of items) {
			const needs = new Map();
			item.levels.forEach(({ recipe }, index) => {
				for (const { id, quantity } of recipe) {
					if (!needs.has(id)) {
						needs.set(id, LEVELS.map(() => 0));
					}
					needs.get(id)[index] += quantity;
				}
			});
			item.needs = [...needs].filter(([id]) => materials.has(id))
				.map(([id, quantities]) => ({ material: materials.get(id), quantities, total: sum(quantities) }))
				.sort((a, b) => a.material.rarity - b.material.rarity || byName(a.material, b.material));
			for (const { material, quantities, total } of item.needs) {
				material.uses.upgrade.push({ item, quantities, total });
			}
		}

		/* Les autres usages, chacun propre à une règle du jeu */
		for (const material of everyMaterial) {
			if (material.type === "wood") {
				material.uses.other.push("🔥 Allumer le four de la cuisine (×1)");
			}
			if (sailSource && material.type === "rope" && material.rarity === 1) {
				material.uses.other.push(`⛵ Renforcer la voile au retour d'une île (×${readConstant(sailSource, "MATERIAL_QUANTITY")}, seul ou avec un autre tissu ou fil commun)`);
			}
		}
		if (veilSource) {
			for (const { materialId, quantity } of Object.values(readConstant(veilSource, "MATERIALS")).flat()) {
				materials.get(materialId)?.uses.other.push(`💠 Quête du Talisman du Voile (×${quantity})`);
			}
		}
		for (const { sources } of everyMaterial) {
			sources.boss.sort((a, b) => b.average - a.average);
			sources.event.sort((a, b) => a.event - b.event);
		}

		return {
			materials, items, islands, biomes,
			homeless: monsters.filter(monster => !monster.maps.length),
			drops: { min: minDrops, max: maxDrops, average: averageDrops },
			expedition: { from: drops.MIN_REWARD_INDEX_FOR_MATERIAL_LOOT, byIndex: drops.DROPS_BY_REWARD_INDEX },
			found: found.QUANTITY,
			fireball: paths.has(`${CONSTANTS}/SkyConstants.ts`)
		};
	}

	return { load, TYPES, RARITIES, LEVELS };
})();
