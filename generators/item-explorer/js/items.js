"use strict";

/*
 * Les objets du jeu : leur lecture sur GitHub, leurs statistiques et leur note.
 * Les formules sont celles de Core/src/data (Weapon.ts, Armor.ts, MainItem.ts, SupportItem.ts, Potion.ts).
 */
window.Items = (function () {
	const CATEGORIES = {
		weapons: { label: "Armes", one: "Arme", add: "Une arme", emoji: "⚔️", raw: "rawAttack", main: "attack" },
		armors: { label: "Armures", one: "Armure", add: "Une armure", emoji: "🛡️", raw: "rawDefense", main: "defense" },
		objects: { label: "Objets", one: "Objet", add: "Un objet", emoji: "🧸" },
		potions: { label: "Potions", one: "Potion", add: "Une potion", emoji: "⚗️" }
	};
	const STATS = ["attack", "defense", "speed"];
	const RARITIES = ["Basique", "Commun", "Peu commun", "Exotique", "Rare", "Spécial", "Épique", "Légendaire", "Mythique"];
	const NATURES = ["Aucun effet", "Vie", "Vitesse", "Attaque", "Défense", "Temps", "Argent", "Énergie", "Remède"];
	const NATURE = { NONE: 0, SPEED: 2, ATTACK: 3, DEFENSE: 4, TIME: 5, REMEDY: 8 };
	const FIGHT_STATS = { [NATURE.SPEED]: "speed", [NATURE.ATTACK]: "attack", [NATURE.DEFENSE]: "defense" };

	/** Lib/src/types/MaterialType.ts */
	const MATERIALS = {
		metal: "Métal", alloy: "Alliage", nature: "Nature", spiritual: "Spirituel", magic: "Magie",
		leather: "Cuir", rope: "Corde", poison: "Poison", explosive: "Explosif", wood: "Bois"
	};

	/** Les titres de other/item-material-categories.md, dans l'ordre. */
	const MATERIAL_CATEGORIES = Object.fromEntries([
		"Lames forgées", "Métal sur base bois", "Éléments naturels", "Bois et cordes",
		"Boucliers bois et placage métal/cuir", "Plaques en métal", "Textiles, cuir", "Chantier et structures",
		"Magie de lumière / métaux précieux", "Parties animales", "Chimie, biologie, polymères",
		"Armes à distance, à feu ou à sorts", "Nouvelles techs", "Magie sombre et métaux précieux", "Immatériel, conceptuel"
	].map((name, index) => [index + 1, name]));

	/** Lib/src/constants/ItemConstants.ts (TAGS), et « drinkAlcohol » des potions. */
	const TAGS = {
		holy: "Sacré", ranged: "À distance", fire: "Feu", metallic: "Métallique", blunt: "Contondant", blade: "Lame", fist: "Poing",
		shield: "Bouclier", heavyArmor: "Armure lourde", lightClothing: "Vêtement léger", drinkAlcohol: "Alcool"
	};

	// Relus sur la branche ; ces valeurs servent si elle range ses constantes ailleurs.
	const RARITY_MULTIPLIERS = [1, 1.5, 2.1, 2.8, 3.6, 4.5, 5.5, 6.6, 6.7];
	const LEVEL_MULTIPLIERS = [1, 1.05, 1.1, 1.16, 1.23, 1.32];
	let rarityMultipliers = RARITY_MULTIPLIERS;
	let levelMultipliers = LEVEL_MULTIPLIERS;

	const isMain = category => category === "weapons" || category === "armors";

	/** La liste de nombres qui suit « NOM = » dans un fichier TypeScript. */
	function readNumbers(source, name, fallback) {
		const list = source.match(new RegExp(`${name}\\s*=\\s*\\[([^\\]]*)\\]`))?.[1];
		const numbers = list?.match(/\d+(\.\d+)?/g)?.map(Number);
		return numbers?.length === fallback.length ? numbers : fallback;
	}

	/** Les emojis d'une partie de CrowniclesIcons.ts : un objet « numéro: "emoji" » ou une liste. */
	function readIcons(source, name) {
		const block = source.match(new RegExp(`\\n\\t${name}: [{[]\\n(\\t\\t(?:\\d+: )?"[\\s\\S]*?)\\n\\t[}\\]]`))?.[1] ?? "";
		return Object.fromEntries([...block.matchAll(/^\t\t(?:(\d+): )?"(.*)"/gm)].map((line, index) => [line[1] ?? index, line[2]]));
	}

	/** Tout ce que la page lit d'une branche. onProgress(lus, total) suit l'avancement. */
	async function load(branch, onProgress) {
		const categories = Object.keys(CATEGORIES);
		const progress = {};
		const optional = path => GameData.text(branch, path).catch(() => "");
		const [names, icons, inventory, constants, ...folders] = await Promise.all([
			GameData.json(branch, "Lang/fr/models.json"),
			optional("Lib/src/CrowniclesIcons.ts"),
			optional("Lib/src/constants/InventoryConstants.ts"),
			optional("Lib/src/constants/ItemConstants.ts"),
			...categories.map(category => GameData.jsonFolder(branch, `Core/resources/${category}`, (done, total) => {
				progress[category] = { done, total };
				const parts = Object.values(progress);
				onProgress(parts.reduce((sum, part) => sum + part.done, 0), parts.reduce((sum, part) => sum + part.total, 0));
			}))
		]);

		return {
			items: categories.flatMap((category, index) => {
				const emojis = readIcons(icons, category);
				return folders[index].map(({ id, data }) => ({
					category, id: Number(id), file: data, emoji: emojis[id] ?? CATEGORIES[category].emoji, gameName: names[category]?.[id] ?? `${CATEGORIES[category].one} ${id}`
				}));
			}),
			icons: { rarity: readIcons(icons, "rarity"), nature: readIcons(icons, "itemNatures") },
			rarityMultipliers: readNumbers(inventory, "ITEMS_MAPPER", RARITY_MULTIPLIERS),
			levelMultipliers: readNumbers(constants, "UPGRADE_LEVEL_STATS_MULTIPLIER", LEVEL_MULTIPLIERS)
		};
	}

	function useMultipliers(loaded) {
		({ rarityMultipliers, levelMultipliers } = loaded);
	}

	/** L'attaque d'une arme ou la défense d'une armure, avant son bonus. */
	function fromRaw(raw, rarity) {
		const multiplier = rarityMultipliers[rarity];
		return Math.round(1.15053 * multiplier ** 2.3617 * (1.0569 + 0.1448 / multiplier) ** raw);
	}

	/** Les statistiques données au joueur. L'amélioration n'augmente que les valeurs positives d'une arme ou d'une armure. */
	function stats({ category, data }, level = 0) {
		const { raw, main } = CATEGORIES[category];
		return Object.fromEntries(STATS.map(stat => {
			if (!isMain(category)) {
				return [stat, stat === FIGHT_STATS[data.nature] ? data.power ?? 0 : 0];
			}
			const base = (data[stat] ?? 0) + (stat === main ? fromRaw(data[raw] ?? 0, data.rarity) : 0);
			return [stat, base > 0 ? Math.round(base * levelMultipliers[level]) : base];
		}));
	}

	const isFight = ({ data }) => data.nature in FIGHT_STATS;

	/** Les potions de combat servent plusieurs fois ; les autres se boivent d'un coup. */
	const usages = item => item.category === "potions" && isFight(item) ? item.data.usages || 1 : 0;

	/*
	 * La note : la force d'un objet pour sa rareté. Ce n'est pas une règle du jeu, seulement un repère pour l'équilibrer.
	 * Le poids compense la rareté : à force égale, l'objet le plus courant est le mieux noté.
	 */
	const RARITY_WEIGHTS = [0, 9, 7.5, 6, 5, 3.5, 2.8, 2.1, 2];
	const GRADES = [["S", 0.1], ["A", 0.25], ["B", 0.5], ["C", 0.75], ["D", 1]];

	function score(item) {
		const weight = RARITY_WEIGHTS[item.data.rarity];
		if (!isMain(item.category)) {
			return item.data.power * weight * Math.sqrt(usages(item) || 1);
		}
		const { main } = CATEGORIES[item.category];
		return Object.entries(stats(item)).reduce((sum, [stat, value]) =>
			sum + (stat === main ? value * weight : Math.sign(value) * Math.abs(value) ** 1.2), 0);
	}

	/** On ne compare que ce qui se compare : 6 h de voyage et 14 points de vie n'ont pas la même échelle. */
	const comparedWith = ({ category, data }) => isMain(category) ? category : `${category}-${data.nature}`;

	/** Donne à chaque objet sa note et son rang : item.rank = { grade, position, total }, ou null s'il n'y a rien à noter. */
	function rank(items) {
		const groups = new Map();
		for (const item of items) {
			item.rank = null;
			if (item.data.rarity === 0 || (!isMain(item.category) && !item.data.power)) {
				continue;
			}
			const group = comparedWith(item);
			groups.set(group, [...groups.get(group) ?? [], { item, score: score(item) }]);
		}
		for (const group of groups.values()) {
			group.sort((a, b) => b.score - a.score);
			let position = 1;
			group.forEach((entry, index) => {
				if (index > 0 && entry.score < group[index - 1].score) {
					position = index + 1;
				}
				// Le premier est toujours S, même dans un petit groupe.
				const share = (position - 1) / group.length;
				entry.item.rank = { grade: GRADES.find(([, limit]) => share < limit)[0], position, total: group.length };
			});
		}
	}

	return {
		CATEGORIES, STATS, RARITIES, NATURES, NATURE, MATERIALS, MATERIAL_CATEGORIES, TAGS,
		load, useMultipliers, isMain, isFight, fromRaw, stats, usages, rank, comparedWith,
		levels: () => levelMultipliers
	};
})();
