(() => {
    const GH = window.EventRewritesGithub;
    const $ = (id) => document.getElementById(id);
    const esc = Tools.escape;
    const content = $("content");

    // Current data: a comparison of two GitHub branches (github.js).
    let DATA = null, PETS = {}, CLASSES = {}, NAMES = {}, ICONS = {}, EVENTS = [], byId = {};

    function setData(data) {
        DATA = data;
        PETS = data?.pets || {};
        CLASSES = data?.classes || {};
        NAMES = data?.names || {};
        ICONS = data?.icons || {};
        EVENTS = data?.events || [];
        byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
        for (const e of EVENTS) e.haystack = plain(`${e.id} ${e.place} ${JSON.stringify(e.original)} ${JSON.stringify(e.rewrite && { ...e.rewrite, data: null, icons: null })}`);
        fillProfileOptions();
    }

    // [label when the branch does not name it, minutes] (Lib/src/types/Effect.ts); the emoji comes from CrowniclesIcons.ts
    const EFFECTS = {
        occupied: ["Occupé", 0], sleeping: ["Endormi", 180], drunk: ["Ivre", 240], freezing: ["Gelé", 60], feetHurt: ["Mal aux pieds", 110],
        hurt: ["Blessé", 300], sick: ["Malade", 330], jailed: ["Enfermé", 1440], injured: ["Gravement blessé", 660], starving: ["Affamé", 50],
        confounded: ["Étourdi", 40], scared: ["Effrayé", 15], lost: ["Perdu", 270], fished: ["Pêche", 5], working: ["Au travail", 75],
        burning: ["Brûlé", 25], tired: ["Fatigué", 360], slow: ["Lent", 110], soaked: ["Trempé", 45], wellFed: ["Repu", 240],
    };
    // Tags of an outcome: the missions count some of them, the game reads the others (PossibilityOutcome.ts)
    const TAGS = {
        moneyUsage: ["💳 paiement", "le joueur paie le montant exact ; l'issue lui échappe si une dette gèle son argent"],
        bigFeast: ["🍽️ festin", "soigne comme un repas, et compte pour les missions de festin"],
        drinkAlcohol: ["🍺 boit de l'alcool", "compte pour les missions"],
        meetGruffo: ["🤝 rencontre Gruffo", "compte pour les missions"],
        meetHermit: ["🤝 rencontre un ermite", "compte pour les missions"],
    };
    const EQUIPMENT = { weapon: "arme en main", heavyArmor: "armure lourde", light: "tenue légère" };
    const NOT_CARRIED = { weapon: "mains nues", heavyArmor: "pas d'armure lourde", light: "armure trop lourde" };
    const RANGES = { level: "niveau", karma: "karma", health: "PV", attack: "attaque", defense: "défense", speed: "vitesse", petRarity: "rareté du familier",
        cookingLevel: "niveau de cuisine", weaponLevel: "arme améliorée", armorLevel: "armure améliorée", money: "argent",
        energyPercent: "énergie" };
    // Fallback labels of the pet tags, read from the petTags block of Lang/fr/models.json when it exists
    const PET_TAGS = { flying: "vole", keenNose: "a du flair", mount: "peut vous porter", heavy: "très lourd", intimidating: "impressionnant",
        aquatic: "à l'aise dans l'eau", nocturnal: "voit dans le noir", fire: "maîtrise le feu", climber: "grimpe aux arbres", grazer: "broute l'herbe", diver: "plonge sous l'eau" };
    const WEAPON_TAGS = { blunt: "arme lourde", fire: "arme de feu", ranged: "arme à distance", metallic: "arme en métal", holy: "arme sacrée" };
    // Badges an event outcome may depend on (EVENT_OUTCOME_BADGES in Lib/src/types/Badge.ts)
    const BADGES = { animal_lover: "ami des animaux", expert_expediteur: "expéditeur expert", legendary_pet: "familier légendaire",
        master_chef: "chef cuisinier", sentimental_crafter: "relique reforgée", oracle_patron: "protecteur de l'Oracle",
        mission_completer: "maître des quêtes", top_glory: "champion de gloire", powerful_guild: "guilde puissante", very_powerful_guild: "guilde très puissante" };
    const MATERIAL_TYPES = { metal: "métal", alloy: "alliage", nature: "plantes", spiritual: "objets spirituels", magic: "magie", leather: "cuir",
        rope: "cordes et tissus", poison: "poisons", explosive: "explosifs", wood: "bois" };
    const ENCHANT_TYPES = { damage: "attaque", defense: "défense", speed: "vitesse", health: "énergie", magic: "magie", other: "souffle" };
    // [name, type, slot, highest level that exists in the game]
    const ENCHANT_KINDS = { pvpAttack: ["Attaque PvP", "damage", "weapon", 3], pveAttack: ["Attaque PvE", "damage", "weapon", 3], allAttack: ["Attaque", "damage", "weapon", 3],
        defense: ["Défense", "defense", "armor", 3], speed: ["Vitesse", "speed", "armor", 3], maxEnergy: ["Énergie max", "health", "armor", 3],
        baseBreath: ["Souffle de base", "other", "weapon", 2], maxBreath: ["Souffle max", "other", "armor", 1], burnedDamage: ["Aspect de feu", "magic", "weapon", 1],
        frozenDamage: ["Aspect de givre", "magic", "weapon", 1], poisonedDamage: ["Aspect de venin", "magic", "weapon", 1] };
    const TRIGGER_PERIODS = { day: "une fois par jour", week: "une fois par semaine", month: "une fois par mois", year: "une fois par an" };
    const ITEM_CATEGORIES = { 0: "arme", 1: "armure", 2: "potion", 3: "catégorie objet" };
    // Places the game leaves without a type name
    const MAP_TYPES = { hauntedHouse: "Maison hantée", pveExit: "Sortie de l'île", continent: "Continent", castleEntrance: "Portes du château", castleThrone: "Salle du trône" };
    const STATS = ["level", "karma", "health", "attack", "defense", "speed", "cookingLevel", "weaponLevel", "armorLevel", "money", "energyPercent"];
    // Reasonable bounds, not targets: an outcome is as long as what it tells (write-event-texts skill)
    const TARGETS = { intro: [180, 420], choice: [8, 90], outcome: [60, 420] };

    const plain = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const nf = new Intl.NumberFormat("fr-FR");
    const num = (n) => nf.format(n).replace("-", "−");
    const signed = (n) => (n > 0 ? "+" : "") + num(n);
    const fmtMin = (m) => {
        if (m < 60) return `${m} min`;
        const h = Math.floor(m / 60), r = m % 60;
        return r ? `${h} h ${String(r).padStart(2, "0")}` : `${h} h`;
    };
    const plural = (n, word, many = `${word}s`) => `${num(n)} ${n > 1 ? many : word}`;
    const mapType = (t) => (NAMES.mapTypes || {})[t] || MAP_TYPES[t] || t;
    const petName = (id) => PETS[id]?.name || `familier ${id}`;
    const effectName = (id) => NAMES.effects?.[id] || EFFECTS[id]?.[0] || id;
    const petTagName = (tag) => (NAMES.petTags || {})[tag] || PET_TAGS[tag] || tag;
    const className = (id) => CLASSES[id] || `classe ${id}`;
    const byNumKey = (obj) => Object.keys(obj || {}).sort((a, b) => (+a - +b) || a.localeCompare(b));
    const stableJson = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));

    const formatText = (text) => esc(text.replace(/ (?=[!?:;»])|(?<=«) /g, "\u00a0"))
        .replace(/(\{\{[^}]+\}\}|\{emote:[^}]+\}|\$t\([^)]+\))/g, "<span class=\"ph\">$1</span>")
        .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
        .replace(/\n/g, "<br>");

    // --- conditions & consequences -------------------------------------------------

    function rangeText(label, r) {
        if (!r || typeof r !== "object") return `${label} ?`;
        const hasMin = r.min != null, hasMax = r.max != null;
        if (hasMin && hasMax) return `${label} ${num(r.min)} à ${num(r.max)}`;
        if (hasMin) return `${label} ≥ ${num(r.min)}`;
        if (hasMax) return `${label} ≤ ${num(r.max)}`;
        return label;
    }

    const requirementText = (key, range) => `${rangeText(RANGES[key], range)}${key === "energyPercent" ? " %" : ""}`;

    const shortList = (names, max = 2) => (names.length <= max ? names.join(", ") : `${names.slice(0, max).join(", ")} ou ${plural(names.length - max, "autre")}`);

    // One short line per outcome; the full list goes in the tooltip. An `except` part only hides the outcome from a few
    // players (a pet of the hunted species): the outcome stays a general one, as in validate.mjs of the write-event-texts skill.
    function conditionParts(outcome) {
        const req = outcome?.requirements || {};
        const parts = [];
        for (const key of Object.keys(RANGES)) {
            if (req[key] !== undefined) parts.push({ short: requirementText(key, req[key]) });
        }
        if (req.validClassIds) {
            const names = req.validClassIds.map(className);
            parts.push({ short: `classe : ${shortList(names)}`, full: `classe : ${names.join(", ")}` });
        }
        if (req.validPetTypeIds) {
            const names = req.validPetTypeIds.map(petName);
            parts.push({ short: `familier : ${shortList(names)}`, full: `familier : ${names.join(", ")}` });
        }
        if (req.petTags) {
            const names = req.petTags.map(petTagName);
            parts.push({ short: `familier : ${shortList(names)}`, full: `familier : ${names.join(" ou ")}` });
        }
        if (req.hasPet === false) parts.push({ short: "sans familier", full: "seulement pour un joueur qui n'a aucun familier, même parti en expédition" });
        if (req.hasPet === true) parts.push({ short: "avec un familier", full: "seulement pour un joueur qui a un familier, même parti en expédition" });
        if (req.weaponTags) {
            const names = req.weaponTags.map((t) => WEAPON_TAGS[t] || t);
            parts.push({ short: shortList(names), full: `arme équipée : ${names.join(" ou ")}` });
        }
        if (req.equipment) {
            const names = req.equipment.map((x) => EQUIPMENT[x] || x);
            parts.push({ short: names.join(" · "), full: `équipement : ${names.join(" et ")}` });
        }
        if (req.badges) {
            const names = req.badges.map((b) => BADGES[b] || b);
            parts.push({ short: `badge : ${shortList(names)}`, full: `badge : ${names.join(" ou ")}` });
        }
        if (req.campaignCurrentMissionId !== undefined) parts.push({ short: `mission de campagne ${req.campaignCurrentMissionId}` });
        if (req.materials) parts.push(materialsText(req.materials));
        for (const filter of consumedFilters(outcome)) parts.push(materialsText({ ...filter, quantity: { min: filter.quantity } }));
        if (req.enchantment) parts.push(enchantmentText(req.enchantment));
        if (outcome?.useBed) parts.push({ short: "lit disponible", full: "lit disponible : aucun lit (maison, logis, chambre d'auberge) utilisé depuis 24 h" });
        if (req.introVariant) {
            parts.push({ short: `trace « ${req.introVariant} »`,
                full: `seulement quand l'intro affiche la variante « ${req.introVariant} » : le joueur a eu la dernière fois l'issue qui la laisse` });
        }
        for (const trace of req.traces || []) {
            parts.push({ short: `trace « ${trace.introVariant} » de l'event ${trace.eventId}`,
                full: `seulement quand le joueur porte la trace « ${trace.introVariant} » de l'event ${trace.eventId} : une issue de cet event la lui a laissée, et aucune ne l'a retirée depuis` });
        }
        for (const key of Object.keys(req)) {
            if (!(key in RANGES) && !["validClassIds", "validPetTypeIds", "excludedPetTypeIds", "petTags", "weaponTags", "badges", "campaignCurrentMissionId", "materials", "enchantment", "equipment", "introVariant", "excludedIntroVariants", "traces", "excludedTraces", "hasPet"].includes(key)) {
                parts.push({ short: `${key} : ${JSON.stringify(req[key])}` });
            }
        }
        if (req.excludedPetTypeIds) {
            const names = req.excludedPetTypeIds.map(petName);
            parts.push({ short: `sauf familier : ${shortList(names)}`, full: `masquée pour un familier de la même espèce : ${names.join(", ")}`, except: true });
        }
        if (req.excludedIntroVariants) {
            const names = req.excludedIntroVariants.map((variant) => `« ${variant} »`);
            parts.push({ short: `sauf trace ${names.join(", ")}`, full: `masquée quand l'intro affiche la variante ${names.join(" ou ")}`, except: true });
        }
        if (req.excludedTraces) {
            const names = req.excludedTraces.map((trace) => `« ${trace.introVariant} » de l'event ${trace.eventId}`);
            parts.push({ short: `sauf trace ${names.join(", ")}`, full: `masquée quand le joueur porte la trace ${names.join(" ou ")}`, except: true });
        }
        if (outcome?.condition) {
            parts.push(possibilityCondition(outcome.condition));
        }
        return parts;
    }

    // The condition of a whole possibility or of an outcome (PossibilityCondition.ts, PossibilityOutcomeCondition.ts)
    function possibilityCondition(condition) {
        const { canAcceptPet, level, ...other } = condition;
        const names = [level ? `niveau ≥ ${num(level)}` : "", canAcceptPet ? "place pour un familier de plus" : "",
            Object.keys(other).length ? JSON.stringify(other) : ""].filter(Boolean);
        return { short: names.join(" · "), full: canAcceptPet ? `${names.join(", ")} : aucun familier, ou de la place au refuge de la guilde` : names.join(", ") };
    }

    function failedCondition(condition) {
        const fails = [];
        if (condition?.level && profile.level < condition.level) fails.push(`niveau ≥ ${num(condition.level)}`);
        if (condition?.canAcceptPet && profile.petId !== "" && !profile.shelterRoom) fails.push("pas de place pour un familier");
        return fails;
    }

    const isConditional = (o) => conditionParts(o).some((p) => !p.except);

    // consumeMaterials is one filter, or a list of filters that must all be satisfied
    function consumedFilters(outcome) {
        const c = outcome?.consumeMaterials;
        if (!c) return [];
        return Array.isArray(c) ? c : [c];
    }

    function materialNames(m) {
        const names = [...(m.ids || []).map((id) => NAMES.materials?.[id] || `matériau ${id}`), ...(m.type ? [MATERIAL_TYPES[m.type] || m.type] : [])];
        if (m.rarity) names.push(`${names.length ? "" : "matériau de "}${rangeText("rareté", m.rarity)}`);
        return names.length ? names : ["matériau"];
    }

    function materialsText(m) {
        const q = m.quantity || { min: 1 };
        const none = q.max === 0;
        const quantity = none ? "aucun" : q.min > 1 || q.max != null ? rangeText("quantité", q) : "";
        const base = materialNames(m);
        return {
            short: `${none ? "sans " : "sac : "}${shortList(base)}${quantity && !none ? ` (${quantity})` : ""}`,
            full: `matériaux : ${base.join(", ")}${quantity ? ` (${quantity})` : ""}`,
        };
    }

    function enchantmentText(e) {
        const where = e.slot === "weapon" ? "arme" : e.slot === "armor" ? "armure" : "arme ou armure";
        const what = [...(e.kinds || []).map((k) => ENCHANT_KINDS[k]?.[0] || k), ...(e.types || []).map((t) => ENCHANT_TYPES[t] || t)];
        const level = e.level ? ` ${rangeText("niv.", e.level)}` : "";
        return { short: `${where} enchantée${what.length ? ` : ${shortList(what)}` : ""}${level}`, full: `${where} enchantée${what.length ? ` : ${what.join(", ")}` : ""}${level}` };
    }

    // The game varies the health and the money by 20 % at most (OutcomeVariation.ts), on the branches that have it
    function variation(amount) {
        const gap = Math.floor(Math.abs(amount) * 0.2);
        return gap ? `de ${signed(amount - gap)} à ${signed(amount + gap)} : le jeu fait varier ce montant de 20 % au plus` : "";
    }

    function consequences(o, opts = {}) {
        if (!o) return [{ text: "mécanique manquante", cls: "bad" }];
        const items = [];
        const pn = (n) => (n > 0 ? "pos" : n < 0 ? "neg" : "");
        if (o.oneshot) items.push({ text: "💀 mort (PV à 0)", cls: "neg" });
        if (o.health) items.push({ text: `❤️ ${signed(o.health)} PV`, cls: pn(o.health), title: opts.varies ? variation(o.health) : "" });
        if (o.money) items.push({ text: `💰 ${signed(o.money)}`, cls: pn(o.money), title: opts.varies && !(o.tags || []).includes("moneyUsage") ? variation(o.money) : "" });
        if (o.lostTime) items.push({ text: `⏳ ${fmtMin(o.lostTime)}` });
        if (o.effect && !(o.effect === "occupied" && o.lostTime)) {
            const minutes = EFFECTS[o.effect]?.[1];
            items.push({ text: `${ICONS.effects?.[o.effect] || "❔"} ${effectName(o.effect)}${minutes ? `, ${fmtMin(minutes)}` : ""}`, title: "altération", cls: EFFECTS[o.effect] ? "" : "bad" });
        } else if (o.effect) {
            items[items.length - 1].title = "altération : occupé pendant ce temps";
        }
        if (o.useBed) items.push({ text: "🛏️ dort dans un lit", title: "lance la recharge de 24 h partagée par tous les lits : maison, logis et chambres d'auberge" });
        if (o.karma) items.push({ text: `⚖️ karma ${signed(o.karma)}`, cls: pn(o.karma) });
        if (o.petLove) items.push({ text: `${o.petLove > 0 ? "💕" : "😿"} amour du familier ${signed(o.petLove)}`, cls: pn(o.petLove), title: "points d'amour du familier du joueur" });
        if (o.randomItem) {
            const details = [];
            if (o.randomItem.rarity) details.push(rangeText("rareté", o.randomItem.rarity));
            if (o.randomItem.category !== undefined) details.push(ITEM_CATEGORIES[o.randomItem.category] || `catégorie ${o.randomItem.category}`);
            items.push({ text: `🎁 objet${details.length ? ` (${details.join(", ")})` : ""}`, cls: "pos" });
        }
        if (o.energy) items.push({ text: `⚡ ${signed(o.energy)} énergie`, cls: pn(o.energy) });
        if (o.gems) items.push({ text: `💎 ${signed(o.gems)} ${Math.abs(o.gems) > 1 ? "gemmes" : "gemme"}`, cls: pn(o.gems) });
        if (o.tokens) items.push({ text: `🪙 ${signed(o.tokens)} ${Math.abs(o.tokens) > 1 ? "jetons" : "jeton"}`, cls: pn(o.tokens) });
        if (o.bonusExperience) items.push({ text: `⭐ ${signed(o.bonusExperience)} XP`, cls: pn(o.bonusExperience) });
        if (o.bonusPoints) items.push({ text: `🏆 ${signed(o.bonusPoints)} points`, cls: pn(o.bonusPoints) });
        if (o.randomPet) items.push({ text: `🐾 familier au hasard${o.randomPet.rarity ? ` (${rangeText("rareté", o.randomPet.rarity)})` : ""}`, cls: "pos" });
        if (o.givePet) {
            // The game gives one of the listed pets, drawn at random
            const ids = Array.isArray(o.givePet.petIds) ? o.givePet.petIds : [];
            items.push({ text: `🐾 familier : ${ids.length ? ids.map(petName).join(" ou ") : "?"}`, cls: ids.length ? "pos" : "bad",
                title: ids.length > 1 ? "un de ces familiers, tiré au hasard" : JSON.stringify(o.givePet) });
        }
        if (o.nextEvent !== undefined) items.push({ text: `➡️ event ${o.nextEvent}`, title: "le prochain event du joueur", href: byId[o.nextEvent] ? `#${o.nextEvent}` : "" });
        if (o.introVariant) items.push({ text: `🔁 trace : intro « ${o.introVariant} »`, cls: "trace",
            title: "les prochaines fois que le joueur tombe sur cet event, cette variante remplace l'intro, jusqu'à ce qu'une issue retire la trace" });
        if (o.removeIntroVariant) items.push({ text: `🧹 retire la trace « ${o.requirements?.introVariant ?? "?"} »`, cls: "trace",
            title: "l'issue raconte comment la trace disparaît : la visite suivante retrouve l'intro normale" });
        if (o.mapTypesDestination) items.push(o.avoidPreviousMap
            ? { text: `🧭 vers : ${o.mapTypesDestination.map(mapType).join(", ")}, sauf d'où il vient`,
                title: "le lieu d'où vient le joueur est retiré des destinations ; quand c'était la seule, l'issue n'apparaît pas pour lui" }
            : { text: `🧭 vers : ${o.mapTypesDestination.map(mapType).join(", ")}` });
        if (o.mapTypesExcludeDestination) items.push({ text: `🚫 pas vers : ${o.mapTypesExcludeDestination.map(mapType).join(", ")}` });
        if (o.mapLink) items.push({ text: `🗺️ part vers ${DATA.locations[DATA.linkEnds?.[o.mapLink]]?.name || `le trajet ${o.mapLink}`}`, title: `trajet imposé (n° ${o.mapLink})` });
        for (const filter of consumedFilters(o)) items.push({ text: `🧺 −${num(filter.quantity)} ${shortList(materialNames(filter))}`, cls: "neg", title: `matériaux consommés : ${materialNames(filter).join(", ")}` });
        if (o.goBackToPreviousMap) items.push({ text: "↩️ demi-tour", title: "retour vers le lieu d'où vient le joueur ; sinon, la destination indiquée" });
        if (o.timeGain) items.push({ text: `⏩ +${fmtMin(o.timeGain)} de trajet`, cls: "pos", title: "temps gagné sur le trajet que l'issue lance, raconté au premier report de ce trajet" });
        if (o.giveMaterials) items.push({ text: `🧺 +${o.giveMaterials.quantity} ${shortList(materialNames(o.giveMaterials))}`, cls: "pos", title: `un seul matériau, tiré au hasard : ${materialNames(o.giveMaterials).join(", ")}` });
        if (o.giveFood) items.push({ text: `${ICONS.foods?.[o.giveFood.type] || "🥫"} +${o.giveFood.quantity} ${NAMES.foods?.[`${o.giveFood.type}_${o.giveFood.quantity > 1 ? "other" : "one"}`] || o.giveFood.type} pour la guilde`,
            cls: "pos", title: "un joueur sans guilde ne reçoit rien ; ce qui dépasse la réserve est perdu" });
        if (o.forceStayInCity) items.push({ text: "🏙️ reste en ville" });
        if (o.forceLeaveCity) items.push({ text: "🚪 quitte la ville" });
        if (o.fight) {
            const { monster, level } = o.fight;
            const name = NAMES.monsters?.[monster];
            items.push({ text: `⚔️ combat : ${ICONS.monsters?.[monster] || ""} ${name || monster}, niveau ${level}`, cls: name ? "fightchip" : "bad",
                title: "combat lancé après le texte ; la destination se choisit après le combat" });
        }
        const known = new Set(["requirements", "condition", "oneshot", "health", "money", "lostTime", "effect", "karma", "randomItem", "energy", "gems", "tokens",
            "bonusExperience", "bonusPoints", "randomPet", "givePet", "nextEvent", "mapTypesDestination", "mapTypesExcludeDestination", "mapLink",
            "forceStayInCity", "forceLeaveCity", "tags", "consumeMaterials", "giveMaterials", "giveFood", "goBackToPreviousMap", "avoidPreviousMap", "timeGain", "fight", "useBed", "petLove", "introVariant",
            "removeIntroVariant"]);
        for (const key of Object.keys(o)) {
            if (!known.has(key)) items.push({ text: `${key} : ${JSON.stringify(o[key])}`, cls: "bad", title: "champ inconnu" });
        }
        if (!items.length) items.push({ text: "aucun effet", cls: "none" });
        for (const tag of o.tags || []) items.push({ text: TAGS[tag]?.[0] || `🏷️ ${tag}`, cls: "tag", title: TAGS[tag]?.[1] || "étiquette de l'issue" });
        return items;
    }

    const CHIPS = { pos: "tool-badge--green", neg: "tool-badge--red", bad: "tool-badge--red", fightchip: "tool-badge--gold" };
    const renderConsequences = (o, opts) => `<div class="csq">${consequences(o, opts).map(({ text, cls, title, href }) => {
        const tag = href ? "a" : "span";
        return `<${tag} class="tool-badge ${CHIPS[cls] || ""} ${cls || ""}"${href ? ` href="${esc(href)}"` : ""}${title ? ` title="${esc(title)}"` : ""}>${esc(text)}</${tag}>`;
    }).join("")}</div>`;

    // --- player profile -------------------------------------------------------------

    const store = (key, value) => {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch {
            // without storage, the choice only lasts for this visit
        }
    };
    const PROFILE_KEY = "eventRewrites.profile";
    const profile = { on: false, level: 50, karma: 0, attack: 200, defense: 200, speed: 200, health: 500, classId: "0", petId: "",
        cookingLevel: 0, weaponLevel: 0, armorLevel: 0, money: 30000, energyPercent: 100, hasMaterials: true, bedAvailable: true, shelterRoom: true,
        hasTrace: false, hasOtherTraces: false, fromDestination: false, hasWeapon: true, heavyArmor: false, weaponEnchant: "", armorEnchant: "", weaponTag: "", badges: [] };
    try {
        Object.assign(profile, JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}"));
    } catch {
        // ignore a corrupted saved profile
    }

    // The neighbour an outcome avoiding the previous map hides itself from: its only destination, if it has a single one
    function hiddenArrival(outcome, neighbours) {
        if (!outcome?.avoidPreviousMap || !Array.isArray(neighbours)) return null;
        const { mapTypesDestination: only, mapTypesExcludeDestination: never } = outcome;
        const destinations = neighbours.filter((x) => (!only || only.includes(x.type)) && !never?.includes(x.type));
        return destinations.length === 1 ? destinations[0] : null;
    }

    function failedConditions(outcome, neighbours) {
        const req = outcome?.requirements || {};
        const fails = failedCondition(outcome?.condition);
        for (const key of STATS) {
            const r = req[key];
            if (!r) continue;
            const v = profile[key];
            if ((r.min != null && v < r.min) || (r.max != null && v > r.max)) fails.push(requirementText(key, r));
        }
        if (req.validClassIds && !req.validClassIds.map(String).includes(String(profile.classId))) fails.push("pas la bonne classe");
        const pet = profile.petId !== "" ? PETS[profile.petId] : null;
        if (req.validPetTypeIds && (!pet || !req.validPetTypeIds.map(String).includes(String(profile.petId)))) fails.push("pas le bon familier");
        if (req.excludedPetTypeIds && pet && req.excludedPetTypeIds.map(String).includes(String(profile.petId))) fails.push("familier de la même espèce");
        if (req.petRarity) {
            const r = req.petRarity;
            if (!pet || (r.min != null && pet.rarity < r.min) || (r.max != null && pet.rarity > r.max)) fails.push(rangeText(RANGES.petRarity, r));
        }
        if (req.petTags && !(pet?.tags || []).some((t) => req.petTags.includes(t))) fails.push("pas le bon familier");
        if (req.hasPet !== undefined && Boolean(pet) !== req.hasPet) fails.push(req.hasPet ? "pas de familier" : "a déjà un familier");
        if (req.weaponTags && !(profile.hasWeapon && req.weaponTags.includes(profile.weaponTag))) fails.push("pas la bonne arme");
        const carried = { weapon: profile.hasWeapon, heavyArmor: profile.heavyArmor, light: !profile.heavyArmor };
        for (const asked of req.equipment || []) if (carried[asked] === false) fails.push(NOT_CARRIED[asked]);
        if (req.badges && !req.badges.some((b) => (profile.badges || []).includes(b))) fails.push("pas le badge");
        if (req.campaignCurrentMissionId !== undefined) fails.push("pas à cette mission de campagne");
        if (outcome?.useBed && !profile.bedAvailable) fails.push("lit déjà utilisé");
        if (req.introVariant && !profile.hasTrace) fails.push("pas de trace");
        if (req.excludedIntroVariants && profile.hasTrace) fails.push("porte la trace");
        if (req.traces && !profile.hasOtherTraces) fails.push("pas la trace d'un autre event");
        if (req.excludedTraces && profile.hasOtherTraces) fails.push("porte la trace d'un autre event");
        if (profile.fromDestination && hiddenArrival(outcome, neighbours)) fails.push("vient de sa seule destination");
        const consumed = consumedFilters(outcome).reduce((sum, filter) => sum + filter.quantity, 0);
        for (const m of [req.materials, consumed && { quantity: { min: consumed } }].filter(Boolean)) {
            const q = m.quantity || { min: 1 };
            const owned = profile.hasMaterials ? Infinity : 0;
            if ((q.min != null && owned < q.min) || (q.max != null && owned > q.max)) fails.push(profile.hasMaterials ? "sac plein" : "sac vide");
        }
        if (req.enchantment) {
            const e = req.enchantment;
            const equipped = [["weapon", profile.weaponEnchant], ["armor", profile.armorEnchant]].filter(([slot, id]) => id && (!e.slot || e.slot === slot));
            const matches = equipped.some(([, id]) => {
                const kind = id.replace(/\d+$/, ""), level = Number(id.match(/\d+$/)?.[0] || 1);
                return (!e.kinds || e.kinds.includes(kind)) && (!e.types || e.types.includes(ENCHANT_KINDS[kind]?.[1]))
                    && (!e.level || ((e.level.min == null || level >= e.level.min) && (e.level.max == null || level <= e.level.max)));
            });
            if (!matches) fails.push("pas le bon enchantement");
        }
        return fails;
    }

    function profileSummary() {
        if (!profile.on) return "désactivé";
        return [`niveau ${num(profile.level)}`, `karma ${num(profile.karma)}`, className(profile.classId), profile.petId !== "" ? petName(profile.petId) : "sans familier"].join(" · ");
    }

    const options = (entries) => entries.map(([value, label]) => `<option value="${esc(value)}">${esc(label)}</option>`).join("");
    const profileFields = [...document.querySelectorAll("#profileFields [data-key]")];
    const writeField = (field) => {
        const value = profile[field.dataset.key];
        field.value = typeof value === "boolean" ? Number(value) : value;
    };

    // The classes and the pets are those of the compared branch
    function fillProfileOptions() {
        $("pClass").innerHTML = options(Object.entries(CLASSES).sort((a, b) => a[0] - b[0]));
        $("pPet").innerHTML = options([["", "Aucun"], ...Object.entries(PETS).sort((a, b) => a[1].name.localeCompare(b[1].name, "fr"))
            .map(([id, pet]) => [id, `${pet.name}${pet.rarity !== undefined ? ` (rareté ${pet.rarity})` : ""}`])]);
        [$("pClass"), $("pPet")].forEach(writeField);
        $("profileSummary").textContent = profileSummary();
    }

    function setupProfile() {
        const enchantments = (slot) => options([["", "Aucun"], ...Object.entries(ENCHANT_KINDS).filter(([, kind]) => kind[2] === slot)
            .flatMap(([id, [name, , , highest]]) => Array.from({ length: highest }, (_, i) => [`${id}${i + 1}`, `${name}${highest > 1 ? ` ${"I".repeat(i + 1)}` : ""}`]))]);
        $("pWeaponEnchant").innerHTML = enchantments("weapon");
        $("pArmorEnchant").innerHTML = enchantments("armor");
        $("pWeaponTag").innerHTML = options([["", "autre"], ...Object.entries(WEAPON_TAGS)]);
        $("pBadges").innerHTML = Object.entries(BADGES).map(([id, label]) =>
            `<label class="tool-check"><input type="checkbox" value="${id}"${(profile.badges || []).includes(id) ? " checked" : ""}> ${esc(label)}</label>`).join("");
        $("profileOn").checked = profile.on;
        $("profileFields").disabled = !profile.on;
        profileFields.forEach(writeField);

        $("profile").addEventListener("input", () => {
            profile.on = $("profileOn").checked;
            for (const field of profileFields) {
                const { key } = field.dataset;
                const type = typeof profile[key];
                profile[key] = type === "number" ? Number(field.value) || 0 : type === "boolean" ? field.value === "1" : field.value;
            }
            profile.badges = [...$("pBadges").querySelectorAll(":checked")].map((box) => box.value);
            $("profileFields").disabled = !profile.on;
            $("profileSummary").textContent = profileSummary();
            store(PROFILE_KEY, profile);
            renderBody();
        });
    }

    // --- stats & list ---------------------------------------------------------------

    function stats(e) {
        const orig = Object.values(e.original?.possibilities || {}).reduce((n, p) => n + Object.keys(p.outcomes || {}).length, 0);
        const rw = e.rewrite?.data?.possibilities;
        if (!rw) return { orig, after: null, conditional: 0, fights: 0 };
        let after = 0, conditional = 0, fights = 0;
        for (const p of Object.values(rw)) {
            for (const o of Object.values(p.outcomes || {})) {
                after++;
                if (isConditional(o)) conditional++;
                if (o.fight) fights++;
            }
        }
        return { orig, after, conditional, fights };
    }

    const DIFFS = {
        modified: { cls: "", text: "Modifié" },
        added: { cls: "tool-badge--green", text: "Nouvel event" },
        removed: { cls: "tool-badge--red", text: "Supprimé" },
        same: { cls: "", text: "Identique" },
    };

    // What an outcome that changed brings: its text, its effects or both
    const changeBadge = (what) => `<span class="tool-badge">${what}</span>`;
    const newBadge = (word) => `<span class="tool-badge tool-badge--green">${word}</span>`;

    function figures(s, long = false) {
        if (s.after === null || (!s.orig && !long)) return plural(s.after ?? s.orig, "issue");
        const parts = [s.orig && s.orig !== s.after ? `${s.orig} → ${plural(s.after, "issue")}` : plural(s.after, "issue")];
        if (long) {
            if (s.conditional) parts.push(`${s.conditional} sous condition`);
            if (s.fights) parts.push(plural(s.fights, "combat"));
        }
        return parts.join(" · ");
    }

    // An event the owner reviewed and validated (reviewed.json of the write-event-texts skill)
    const reviewDate = (e) => new Date(e.review.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    const isAwaiting = (e) => !e.review && (e.diff === "modified" || e.diff === "added");

    const FILTERS = {
        all: ["Tous les events", () => true],
        todo: ["À relire", isAwaiting],
        done: ["Relus", (e) => !!e.review],
        added: ["Nouveaux", (e) => e.diff === "added"],
        removed: ["Supprimés", (e) => e.diff === "removed"],
        same: ["Identiques", (e) => e.diff === "same"],
    };

    function fillFilters() {
        const chosen = $("filter").value;
        const counted = Object.entries(FILTERS).map(([key, [label, test]]) => [key, `${label} (${EVENTS.filter(test).length})`, EVENTS.some(test)]).filter(([key, , any]) => any || key === "all");
        $("filter").innerHTML = options(counted);
        $("filter").value = counted.some(([key]) => key === chosen) ? chosen : "all";
    }

    function listedEvents() {
        const words = plain($("search").value).split(/\s+/).filter(Boolean);
        const test = (FILTERS[$("filter").value] || FILTERS.all)[1];
        // A number alone is the id of an event, not any number told in a text
        if (words.length === 1 && /^\d+$/.test(words[0])) return EVENTS.filter((e) => test(e) && e.id.startsWith(words[0]));
        return EVENTS.filter((e) => test(e) && words.every((word) => e.haystack.includes(word)));
    }

    function renderList() {
        const current = currentId();
        const events = listedEvents();
        $("listCount").textContent = EVENTS.length ? (events.length === EVENTS.length ? num(events.length) : `${events.length} sur ${EVENTS.length}`) : "";
        $("eventList").innerHTML = events.map((e) => `<li><a href="#${esc(e.id)}"${e.id === current ? " aria-current=\"true\"" : ""}>
                <span class="li-id">${esc(e.id)}</span>
                <span class="li-name">${esc(e.place)}</span>
                ${e.review ? "<span class=\"li-done\" role=\"img\" title=\"relu et validé\" aria-label=\"relu\">✓</span>" : ""}
                <span class="li-sub">${e.diff === "modified" ? "" : `${DIFFS[e.diff].text} · `}${esc(figures(stats(e)))}</span></a></li>`).join("")
            || (EVENTS.length ? "<li class=\"muted small\">Aucun event ne correspond.</li>" : "");
    }

    // --- event sheet ----------------------------------------------------------------

    function lengthWarning(text, kind) {
        const [lo, hi] = TARGETS[kind];
        const n = (text || "").length;
        return n && (n < lo || n > hi)
            ? `<span class="tool-badge tool-badge--gold" title="longueur conseillée : de ${lo} à ${hi} caractères">${n < lo ? "court" : "long"} : ${n} caractères</span>` : "";
    }

    // --- appearance conditions of an event (its triggers, Core/src/data/events/BigEventTrigger.ts) ---

    const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
    const MAP_ATTRIBUTES = { continent1: "sur le continent", pve_island_entry: "au ponton de l'île des combats" };
    const dayName = (day) => (day === 1 ? "1er" : String(day));
    const bounds = (range, unit = "") => (range.from === range.to ? `${range.from}${unit}` : `${range.from ?? "…"}${unit} à ${range.to ?? "…"}${unit}`);

    // The date window of a trigger: each part (month, day, hour…) is checked on its own by the game
    function dateText(date) {
        const parts = [];
        const { month, day } = date;
        if (month && day && month.from === month.to) {
            parts.push(day.from === day.to ? `le ${dayName(day.from)} ${MONTHS[month.from - 1]}` : `du ${dayName(day.from)} au ${dayName(day.to)} ${MONTHS[month.from - 1]}`);
        } else {
            if (month) parts.push(month.from === month.to ? `en ${MONTHS[month.from - 1]}` : `de ${MONTHS[month.from - 1]} à ${MONTHS[month.to - 1]}`);
            if (day) parts.push(`les jours ${bounds(day)} du mois`);
        }
        if (date.year) parts.push(`en ${bounds(date.year)}`);
        if (date.hour) parts.push(`entre ${bounds(date.hour, " h")}`);
        if (date.minute) parts.push(`minutes ${bounds(date.minute)}`);
        if (date.second) parts.push(`secondes ${bounds(date.second)}`);
        if (date.dayOfTheWeek) parts.push("jour de la semaine (ignoré par le jeu)");
        return parts.join(", ");
    }

    // One trigger in words: the place, the date window, the level and how often
    function triggerLabel(t, placeName) {
        const parts = [];
        if (t.mapId !== undefined) parts.push(placeName(t.mapId) ? `à « ${placeName(t.mapId)} »` : `sur la carte ${t.mapId}`);
        for (const attribute of t.mapAttributes || []) parts.push(MAP_ATTRIBUTES[attribute] || `lieux « ${attribute} »`);
        if (t.mapId === undefined && !(t.mapAttributes || []).length) parts.push("n'importe où");
        if (t.date) parts.push(dateText(t.date));
        // The game requires a level strictly above the trigger's one
        if (t.level) parts.push(`à partir du niveau ${t.level + 1}`);
        if (t.oncePer) parts.push(TRIGGER_PERIODS[t.oncePer] || `une fois par ${t.oncePer}`);
        if (t.questSteps) {
            const { questId, min = 0, max } = t.questSteps;
            const steps = max === undefined ? `au moins ${plural(min, "étape faite", "étapes faites")}` : min === max ? plural(min, "étape faite", "étapes faites") : `${min} à ${max} étapes faites`;
            parts.push(`avec ${steps} dans la quête « ${NAMES.quests?.[questId] || questId} »`);
        }
        return parts.join(", ");
    }

    // When and where the event appears: its triggers (any of them), and the outcomes that force it next
    function appearanceText(e) {
        const placeName = (mapId) => (mapId === e.mapId ? e.place : DATA.locations?.[mapId]?.name);
        const triggers = (e.triggers || []).map((t) => triggerLabel(t, placeName));
        const sources = otherEventOutcomes((outcome) => String(outcome.nextEvent) === e.id);
        const parts = [];
        if (triggers.length) parts.push(triggers.join(" ; ou "));
        if (sources.length) parts.push(`juste après ${sources.join(" ou ")}`);
        if (!triggers.length && !sources.length) parts.push("jamais au hasard : seulement quand un autre event y conduit");
        return parts.join(" ; ou ");
    }

    function renderAppearance(e) {
        const changed = e.diff === "modified" && stableJson(e.triggersBefore) !== stableJson(e.triggers);
        const before = changed ? e.triggersBefore.map((t) => triggerLabel(t, (mapId) => DATA.locations?.[mapId]?.name)).join(" ; ou ") : "";
        return `<p class="appear">Apparaît ${esc(appearanceText(e))}.</p>${changed
            ? `<p class="appear muted">Avant : ${esc(before || "jamais au hasard")}.</p>` : ""}`;
    }

    const openFolds = new Set();
    const fold = (key, title, sub, body) => `<details class="tool-details" data-fold="${key}"${openFolds.has(key) ? " open" : ""}>
        <summary>${esc(title)} <span class="fold-sub">${esc(sub)}</span></summary>${body}</details>`;

    function renderCity(city) {
        const name = (group, id) => NAMES[group]?.[id] || id;
        const table = (heads, rows) => `<div class="tool-table"><table><thead><tr>${heads.map((head, i) => `<th${i ? " class=\"num\"" : ""}>${head}</th>`).join("")}</tr></thead>
            <tbody>${rows.map((row) => `<tr>${row.map((cell, i) => `<td${i ? " class=\"num\"" : ""}>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
        const inns = (city.inns || []).map((inn) => `<h4>${esc(name("inns", inn.id))}</h4><div class="inn">
            ${table(["Repas", "Prix", "Énergie"], (inn.meals || []).map((meal) => [name("meals", meal.id), num(meal.price), signed(meal.energy)]))}
            ${table(["Chambre", "Prix", "Points de vie"], (inn.rooms || []).map((room) => [name("rooms", room.id), num(room.price), signed(room.health)]))}</div>`).join("");
        const list = (group, ids, none) => esc((ids || []).map((id) => name(group, id)).join(", ") || none);
        return `<h4>Dans la ville</h4>
            <p>Services : ${list("services", city.services, "aucun")}<br>Boutiques : ${list("shops", city.shops, "aucune")}<br>
            Appartement : ${num(city.apartmentPrice || 0)} pièces, prix des maisons × ${num(city.homePriceMultiplier || 1)}</p>${inns}`;
    }

    // The place of the event, folded: what the game says of it, where the player may come from and go next
    function renderPlace(e) {
        const type = e.placeType ? mapType(e.placeType) : "";
        const neighbours = e.neighbours === null ? "<li class=\"muted\">Lecture des trajets…</li>" : e.neighbours.map((x) =>
            `<li>${esc(x.name)} <span class="muted">${esc([x.type ? mapType(x.type) : "", fmtMin(x.minutes)].filter(Boolean).join(", "))}</span></li>`).join("")
            || `<li class="muted">${DATA.placesFailed ? "La lecture des trajets a échoué." : "Aucun"}</li>`;
        const sub = [type, e.neighbours?.length ? plural(e.neighbours.length, "lieu voisin", "lieux voisins") : "", e.city ? plural((e.city.inns || []).length, "auberge") : ""];
        return fold("place", "Le lieu", sub.filter(Boolean).join(" · "), `<div class="place">
            ${e.placeDescription ? `<p>${esc(e.placeDescription)}</p>` : ""}
            <h4>Lieux voisins</h4><ul class="neighbours">${neighbours}</ul>
            ${e.city ? renderCity(e.city) : ""}</div>`);
    }

    const choiceName = (e, name) => {
        if (name === "end") return "Sans réponse";
        return (e.rewrite?.possibilities?.[name]?.text || e.original.possibilities[name]?.text || name).replace(/[*]{2}/g, "").replace(/\.$/, "");
    };

    // The outcomes of an event that pass a test, as « choice #id, #id », to name them in a sentence
    function namedOutcomes(e, test) {
        return Object.entries(e.rewrite?.data?.possibilities || {}).flatMap(([name, possibility]) => {
            const ids = Object.entries(possibility.outcomes || {}).filter(([, outcome]) => test(outcome)).map(([id]) => `#${id}`);
            if (!ids.length) return [];
            const all = ids.length > 1 && ids.length === Object.keys(possibility.outcomes).length;
            return [`« ${choiceName(e, name)} »${all ? "" : ` ${ids.join(", ")}`}`];
        });
    }

    // The same among the other loaded events, grouped by event
    const otherEventOutcomes = (test) => EVENTS.flatMap((other) => {
        const outcomes = namedOutcomes(other, test);
        return outcomes.length ? [`l'event ${other.id} (${outcomes.join(", ")})`] : [];
    });

    const SIDES = { before: "Avant", after: "Après" };
    const sideHead = (side, details = "") => `<div class="side-head">${SIDES[side]}${details ? ` <span>${details}</span>` : ""}</div>`;
    const textCell = (side, text, missing) => `<div class="cell ${side}" data-side="${SIDES[side]}"><p class="prose">${text ? formatText(text) : `<span class="${side === "after" ? "bad" : "muted"}">${missing}</span>`}</p></div>`;
    const characters = (text) => (text ? plural(text.length, "caractère") : "");

    // Two texts face to face, or the only one there is
    function textPair(e, before, after, missing) {
        const sides = [];
        if (e.diff !== "added") sides.push(["before", before, "", "N'existait pas"]);
        if (e.rewrite) sides.push(["after", after, lengthWarning(after, "intro"), missing]);
        return `<div class="pair ${sides.length === 1 ? "single" : ""}">
            ${sides.map(([side, text, warning]) => sideHead(side, warning || characters(text))).join("")}
            ${sides.map(([side, text, , none]) => textCell(side, text, none)).join("")}</div>`;
    }

    // An intro variant, shown the next times the player gets the event after one of the outcomes that leave it
    function renderIntroVariant(e, key) {
        const before = e.original.introVariants[key], after = e.rewrite?.introVariants?.[key];
        const left = namedOutcomes(e, (o) => o.introVariant === key);
        const removed = namedOutcomes(e, (o) => o.removeIntroVariant && o.requirements?.introVariant === key);
        const readers = otherEventOutcomes((o) => [...o.requirements?.traces || [], ...o.requirements?.excludedTraces || []]
            .some((trace) => String(trace.eventId) === e.id && trace.introVariant === key));
        const badge = e.diff === "added" || !e.rewrite || before === after ? "" : before === undefined ? newBadge("nouvelle") : changeBadge("modifiée");
        const facts = !e.rewrite ? "" : `<ul class="facts">
            <li>${left.length ? `Laissée par ${esc(left.join(", "))}` : "<span class=\"bad\">Aucune issue ne la laisse</span>"}</li>
            <li>${removed.length ? `Retirée par ${esc(removed.join(", "))}` : "<span class=\"bad\">Aucune issue ne la retire : elle resterait toujours</span>"}</li>
            ${readers.length ? `<li>Lue par ${esc(readers.join(", "))}</li>` : ""}</ul>`;
        return `<div class="variant"><h4 title="cette intro remplace la première, jusqu'à ce qu'une issue retire la trace">Intro quand le joueur porte la trace <code>${esc(key)}</code> ${badge}</h4>
            ${facts}${textPair(e, before, after, "Texte manquant")}</div>`;
    }

    function renderIntro(e) {
        const { text: before, introVariants } = e.original;
        const after = e.rewrite?.text;
        const left = Object.values(e.rewrite?.data?.possibilities || {}).flatMap((p) => Object.values(p.outcomes || {})).map((o) => o.introVariant).filter(Boolean);
        const variants = [...new Set([...Object.keys(introVariants), ...Object.keys(e.rewrite?.introVariants || {}), ...left])];
        return `<section class="tool-card" id="intro"><h3>Introduction ${e.diff === "modified" && after !== before ? changeBadge("modifiée") : ""}</h3>
            ${textPair(e, before, after, "Introduction manquante")}
            ${variants.map((key) => renderIntroVariant(e, key)).join("")}</section>`;
    }

    // What an outcome asks of the player
    function renderConditions(mech, neighbours) {
        const parts = conditionParts(mech);
        const needed = parts.filter((p) => !p.except);
        const tags = [];
        if (needed.length) tags.push([`si ${needed.map((p) => p.short).join(" · ")}`, needed.map((p) => p.full || p.short).join(" · ")]);
        for (const p of parts.filter((x) => x.except)) tags.push([p.short, p.full || p.short]);
        const hidden = hiddenArrival(mech, neighbours);
        if (hidden) tags.push([`sauf s'il vient de ${hidden.name}`, `c'est la seule destination de l'issue, et elle ne renvoie jamais le joueur d'où il vient`]);
        return tags.map(([text, title]) => `<span class="cond" title="${esc(title)}">${esc(text)}</span>`).join("");
    }

    /**
     * One outcome: its conditions, its text and what it does.
     * outcome: { id, text, mech, fights, timeGain }, badge: already HTML, possible: how many outcomes the player may get
     */
    function outcomeCell(e, side, outcome, { icon = "", badge = "", possible = 0 } = {}) {
        const { id, text, mech } = outcome;
        const tested = side === "after" && profile.on;
        const fails = tested ? failedConditions(mech, e.neighbours) : [];
        const verdict = !tested ? "" : fails.length ? `<span class="muted">impossible : ${esc(fails.join(", "))}</span>`
            : `<span class="muted" title="le jeu tire au hasard parmi les issues possibles">1 chance sur ${possible}</span>`;
        const varies = side === "after" ? DATA.varies : DATA.variedBefore;
        return `<div class="cell ${side} ${fails.length ? "impossible" : ""}" data-side="${SIDES[side]}">
            <div class="o-meta"><span class="oid">#${esc(id)}</span>${icon ? `<span aria-hidden="true">${esc(icon)}</span>` : ""}${badge}${renderConditions(mech, e.neighbours)}${side === "after" ? lengthWarning(text, "outcome") : ""}${verdict}</div>
            <p class="prose">${text ? formatText(text) : "<span class=\"bad\">Texte manquant</span>"}</p>
            ${renderConsequences(mech, { varies })}
            ${mech?.fight ? ["won", "lost"].map((end) => renderFightEnd(end, outcome.fights?.[end], mech.fight[end], varies)).join("") : ""}
            ${mech?.timeGain ? `<div class="then"><p class="prose"><b>Au premier rapport du trajet.</b> ${outcome.timeGain ? formatText(outcome.timeGain) : "<span class=\"bad\">Texte manquant</span>"}</p></div>` : ""}
        </div>`;
    }

    // The text told once the fight of an outcome is won or lost, with what it gives or takes
    function renderFightEnd(end, text, { experience, ...rest } = {}, varies) {
        return `<div class="then"><p class="prose"><b>${end === "won" ? "Victoire." : "Défaite."}</b> ${text ? formatText(text) : "<span class=\"bad\">Texte manquant</span>"}</p>
            ${renderConsequences(experience ? { ...rest, bonusExperience: experience } : rest, { varies })}</div>`;
    }

    // The outcomes of a choice on one side, from its texts and its mechanics
    function outcomesOf(texts, data) {
        return new Map(byNumKey({ ...texts?.outcomes, ...data?.outcomes }).map((id) => [id,
            { id, text: texts?.outcomes?.[id], mech: data?.outcomes?.[id], fights: texts?.fights?.[id], timeGain: texts?.timeGains?.[id] }]));
    }

    function outcomeChange(before, after) {
        const texts = (o) => stableJson([o.text, o.fights, o.timeGain]);
        const changed = [texts(before) !== texts(after) ? "texte" : "", stableJson(before.mech || {}) !== stableJson(after.mech || {}) ? "effets" : ""].filter(Boolean);
        return changed.length ? changeBadge(changed.length > 1 ? "texte et effets modifiés" : changed[0] === "texte" ? "texte modifié" : "effets modifiés") : "";
    }

    function renderPossibility(e, name) {
        const isEnd = name === "end";
        const texts = { before: e.original.possibilities[name], after: e.rewrite?.possibilities?.[name] };
        const data = { before: e.originalData[name], after: e.rewrite?.data?.possibilities?.[name] };
        const before = outcomesOf(texts.before, data.before), after = outcomesOf(texts.after, data.after);
        const icons = e.rewrite?.icons || {};
        const possible = [...after.values()].filter((o) => !failedConditions(o.mech, e.neighbours).length).length;
        const cell = (side, outcome, badge = "") => outcomeCell(e, side, outcome,
            { icon: isEnd && side === "after" ? icons.end?.[outcome.id] : "", badge, possible });
        const conditional = [...after.values()].filter((o) => isConditional(o.mech)).length;
        const afterDetails = [plural(after.size, "issue"), conditional ? `${conditional} sous condition` : "",
            profile.on ? `<span class="${possible ? "" : "bad"}">${plural(possible, "possible")} pour ce joueur</span>` : ""].filter(Boolean).join(" · ");

        let rows;
        if (before.size && after.size) {
            const added = [...after.values()].filter((o) => !before.has(o.id));
            rows = `<div class="pair">${sideHead("before", plural(before.size, "issue"))}${sideHead("after", afterDetails)}
                ${[...before.values()].map((o) => cell("before", o) + (after.has(o.id) ? cell("after", after.get(o.id), outcomeChange(o, after.get(o.id)))
                    : `<div class="cell after" data-side="Après"><p class="muted">Issue supprimée</p></div>`)).join("")}</div>
                ${added.length ? `<h4 class="added">${plural(added.length, "nouvelle issue", "nouvelles issues")}</h4><div class="grid">${added.map((o) => cell("after", o)).join("")}</div>` : ""}`;
        } else {
            const side = after.size ? "after" : "before";
            rows = `${sideHead(side, after.size ? afterDetails : plural(before.size, "issue"))}<div class="grid">${[...(after.size ? after : before).values()].map((o) => cell(side, o)).join("")}</div>`;
        }

        const label = texts.after?.text ?? (texts.after || data.after ? "" : texts.before?.text);
        const renamed = e.diff === "modified" && texts.before && texts.after && !isEnd && texts.before.text !== texts.after.text;
        const badge = e.diff !== "modified" ? "" : !texts.before && !data.before ? newBadge("nouveau")
            : !texts.after && !data.after ? "<span class=\"tool-badge tool-badge--red\">supprimé</span>" : "";
        const condition = (data.after || data.before)?.condition;
        const blocked = data.after && profile.on ? failedCondition(condition) : [];
        const icon = !isEnd && typeof icons[name] === "string" ? icons[name] : "";
        return `<section class="tool-card" id="p-${esc(name)}">
            <h3>${icon ? `<span aria-hidden="true">${esc(icon)}</span> ` : ""}${isEnd ? "Sans réponse du joueur" : label ? formatText(label) : "<span class=\"bad\">Texte du choix manquant</span>"}
                ${badge} ${isEnd ? "" : lengthWarning(texts.after?.text, "choice")} <code title="nom du choix dans les fichiers du jeu">${esc(name)}</code></h3>
            ${renamed ? `<p class="renamed muted">Avant : ${formatText(texts.before.text)}</p>` : ""}
            ${condition ? `<p class="renamed"><span class="cond" title="${esc(possibilityCondition(condition).full)}">si ${esc(possibilityCondition(condition).short)}</span>${blocked.length ? " <span class=\"bad\">choix caché à ce joueur</span>" : ""}</p>` : ""}
            ${rows}</section>`;
    }

    // The choices of both sides, then what happens without an answer
    function possibilityNames(e) {
        const names = new Set([e.original.possibilities, e.originalData, e.rewrite?.possibilities, e.rewrite?.data?.possibilities].flatMap((p) => Object.keys(p || {})));
        return names.delete("end") ? [...names, "end"] : [...names];
    }

    // The events before and after this one in the list as it is filtered
    function neighbourEvents(e) {
        const at = (event) => EVENTS.indexOf(event);
        const events = listedEvents();
        return [events.filter((x) => at(x) < at(e)).pop(), events.find((x) => at(x) > at(e))];
    }

    function renderTop(e) {
        const [previous, next] = neighbourEvents(e);
        const step = (event, label, path) => (event ? `<a class="tool-button tool-button--secondary tool-button--small" href="#${esc(event.id)}" aria-label="${label} : ${esc(event.id)}, ${esc(event.place)}" title="${esc(event.id)} · ${esc(event.place)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></a>` : "");
        const review = e.review ? `<span class="tool-badge tool-badge--green" title="relu et validé par le propriétaire du jeu">Relu le ${esc(reviewDate(e))}</span>` : isAwaiting(e) ? "<span class=\"tool-badge\">À relire</span>" : "";
        const notes = { added: "", removed: `Cet event n'existe plus sur ${DATA.head} : voici sa version de ${DATA.base}.`, same: "Cet event est identique sur les deux branches." };
        return `<div class="event-head">
                <h2>${esc(e.place)}</h2>
                <div class="steps">${step(previous, "Event précédent", "m15 18-6-6 6-6")}${step(next, "Event suivant", "m9 18 6-6-6-6")}</div>
            </div>
            <p class="event-facts"><span class="tool-badge">Event ${esc(e.id)}</span>${e.diff === "modified" ? "" : `<span class="tool-badge ${DIFFS[e.diff].cls}">${DIFFS[e.diff].text}</span>`}${review}
                <span class="muted">${esc(figures(stats(e), true))}</span></p>
            ${renderAppearance(e)}
            ${notes[e.diff] ? `<p class="tool-message">${esc(notes[e.diff])}</p>` : ""}
            ${renderPlace(e)}`;
    }

    function renderBody() {
        const e = byId[currentId()];
        if (!e) return;
        const names = possibilityNames(e);
        const link = (target, label) => `<a href="#${esc(e.id)}" data-scroll="${esc(target)}">${esc(label)}</a>`;
        const [, next] = neighbourEvents(e);
        $("eventBody").innerHTML = `<nav class="jump" aria-label="Les choix de l'event">${link("intro", "Introduction")}${names.map((name) => link(`p-${name}`, choiceName(e, name))).join("")}</nav>
            ${renderIntro(e)}
            ${names.map((name) => renderPossibility(e, name)).join("")}
            ${next ? `<a class="tool-button next" href="#${esc(next.id)}">Event suivant : ${esc(next.id)} · ${esc(next.place)}</a>` : ""}`;
    }

    function wantedId() {
        try {
            return decodeURIComponent(location.hash.slice(1));
        } catch {
            return "";
        }
    }

    // The event of the address, or the first one. An event asked for but left out of the comparison is told, not replaced
    function currentId() {
        const wanted = wantedId();
        return byId[wanted] || DATA?.ids.includes(wanted) ? wanted : EVENTS[0]?.id;
    }

    function render() {
        renderList();
        const id = currentId();
        const e = byId[id];
        $("sheet").hidden = !e;
        document.title = e ? `Event ${id} · ${e.place} | Crownicles` : "Réécriture des events | Crownicles";
        if (!DATA) return;
        Tools.message($("message"), e ? "" : EVENTS.length || id
            ? `L'event ${id} est identique sur les deux branches. Coche « Voir aussi les events identiques » pour le lire.`
            : "Aucun event ne change entre ces deux branches. Coche « Voir aussi les events identiques » pour les lire quand même.");
        if (e) {
            $("eventTop").innerHTML = renderTop(e);
            renderBody();
        }
    }

    // --- moving around -----------------------------------------------------------------

    // On a small screen the page scrolls and the list is folded; on a large one each column scrolls on its own
    const small = matchMedia("(max-width: 860px)");
    const placeList = () => {
        $("sidebar").open = !small.matches;
    };
    small.addEventListener("change", placeList);
    placeList();

    $("eventTop").addEventListener("toggle", (ev) => {
        const key = ev.target.dataset.fold;
        if (key) ev.target.open ? openFolds.add(key) : openFolds.delete(key);
    }, true);

    content.addEventListener("click", (ev) => {
        const link = ev.target.closest("[data-scroll]");
        if (!link) return;
        ev.preventDefault();
        const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.getElementById(link.dataset.scroll)?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    });

    const showInList = () => $("eventList").querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });

    window.addEventListener("hashchange", () => {
        render();
        if (small.matches) {
            placeList();
            content.scrollIntoView({ block: "start" });
        } else {
            content.scrollTop = 0;
        }
        if (!small.matches) showInList();
        content.focus({ preventScroll: true });
    });

    $("filters").addEventListener("input", () => {
        renderList();
        const e = byId[currentId()];
        if (!e) return;
        // the previous and next events follow the filtered list
        $("eventTop").innerHTML = renderTop(e);
        renderBody();
    });

    // --- source: two GitHub branches -----------------------------------------------------

    const SOURCE_KEY = "eventRewrites.github";
    let loadToken = 0;

    function fillBranches(names) {
        for (const select of [$("base"), $("head")]) {
            const chosen = select.value || select.dataset.chosen;
            select.innerHTML = options([...new Set([...names, chosen])].map((name) => [name, name]));
            select.value = chosen;
        }
    }

    async function compareBranches() {
        const base = $("base").value, head = $("head").value, all = $("all").checked;
        const token = ++loadToken;
        const isLast = () => token === loadToken;
        store(SOURCE_KEY, { base, head, all });
        const params = new URLSearchParams({ base, head });
        if (all) params.set("all", "1");
        history.replaceState(null, "", `${location.pathname}?${params}${location.hash}`);

        setData(null);
        render();
        fillFilters();
        $("retry").hidden = true;
        $("status").textContent = "";
        $("subtitle").textContent = "Les textes et les effets des events, avant et après leur réécriture.";
        if (base === head) {
            Tools.message($("message"), "Choisis deux branches différentes pour les comparer.");
            return;
        }
        const progress = (text) => {
            if (isLast()) Tools.message($("message"), text, "loading");
        };
        try {
            const data = await GH.loadComparison({ base, head, all, onProgress: progress });
            if (!isLast()) return;
            setData(data);
            fillFilters();
            render();
            content.scrollTop = 0;
            if (!small.matches) showInList();
            const { counts, fork } = data;
            $("subtitle").textContent = `${plural(counts.changed, "event changé", "events changés")} sur ${counts.total}, ${plural(fork.ahead, "commit")} d'avance sur ${base}.`;
            const read = `Lu sur GitHub à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.`;
            $("status").textContent = fork.behind ? `${read} « Avant » montre ${base} là où ${head} s'en est séparée : ${base} a ${plural(fork.behind, "commit")} de plus depuis.` : read;
            await GH.loadPlaces(data).catch(() => {
                data.placesFailed = true;
                data.events.forEach((e) => { e.neighbours ??= []; });
            });
            if (!isLast()) return;
            const { scrollTop } = content;
            fillProfileOptions();
            render();
            content.scrollTop = scrollTop;
        } catch (err) {
            if (!isLast()) return;
            // The files still being read must not write their progress over the error
            loadToken++;
            Tools.message($("message"), err instanceof TypeError ? "Impossible de joindre GitHub. Vérifie ta connexion." : err.message, "error");
            $("retry").hidden = false;
        }
    }

    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(SOURCE_KEY)) || {};
    } catch {
        // ignore a corrupted saved source
    }
    const params = new URLSearchParams(location.search);
    // Without a choice, what is being written (develop) against what the players have (master)
    const source = params.get("base") && params.get("head") ? { base: params.get("base"), head: params.get("head"), all: params.get("all") === "1" }
        : saved.base && saved.head ? saved : { base: "master", head: "develop", all: false };
    $("base").dataset.chosen = source.base;
    $("head").dataset.chosen = source.head;
    $("all").checked = !!source.all;
    fillBranches(["develop", "master"]);
    GameData.branches().then(fillBranches).catch(() => {
        // the main branches are still offered, and the comparison tells what is wrong
    });
    $("source").addEventListener("change", compareBranches);
    $("retry").addEventListener("click", compareBranches);
    setupProfile();
    compareBranches();
})();
