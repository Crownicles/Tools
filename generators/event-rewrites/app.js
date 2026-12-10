(() => {
    const GH = window.EventRewritesGithub;
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
    const content = $("content");

    // Current data: a comparison of two GitHub branches (github.js).
    let DATA = null, PETS = {}, CLASSES = {}, NAMES = {}, EVENTS = [], byId = {};

    function setData(data) {
        DATA = data;
        PETS = data?.pets || {};
        CLASSES = data?.classes || {};
        NAMES = data?.names || {};
        EVENTS = data?.events || [];
        byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
        fillProfileOptions();
    }

    const EFFECTS = {
        occupied: ["🕑", "occupé"], sleeping: ["😴", "endormi", 180], drunk: ["🥴", "ivre", 240], freezing: ["🥶", "gelé", 60],
        feetHurt: ["🦶", "pieds endoloris", 110], hurt: ["🤕", "blessé", 300], sick: ["🤢", "malade", 330], jailed: ["🔒", "emprisonné", 1440],
        injured: ["🚑", "gravement blessé", 660], starving: ["🍽️", "affamé", 50], confounded: ["😵‍💫", "étourdi", 40], scared: ["😱", "effrayé", 15],
        lost: ["🌫️", "perdu", 270], fished: ["🎣", "pêché", 5], working: ["⚒️", "au travail", 75], burning: ["🔥", "brûlé", 25],
    };
    const RANGES = { level: "niveau", karma: "karma", health: "PV", attack: "attaque", defense: "défense", speed: "vitesse", petRarity: "rareté du familier",
        cookingLevel: "cuisine", weaponLevel: "arme améliorée", armorLevel: "armure améliorée", money: "argent porté",
        energyPercent: "énergie (%)" };
    // Monsters an outcome may fight (Core/resources/monsters): the event ones (without island) and the island ones reused
    const MONSTERS = { bandit: ["🥷", "bandit"], corruptGuard: ["💂", "garde corrompu"], mercenary: ["🤺", "mercenaire"], boar: ["🐗", "sanglier"],
        giantFish: ["🐟", "poisson géant"], skeleton: ["💀", "squelette"], spider: ["🕷️", "araignée"], forestTroll: ["🧌", "troll de la forêt"],
        whiteWolf: ["🐺", "loup blanc"], crocodile: ["🐊", "crocodile"] };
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
    const ITEM_CATEGORIES = { 0: "arme", 1: "armure", 2: "potion", 3: "objet" };
    const STATS = ["level", "karma", "health", "attack", "defense", "speed", "cookingLevel", "weaponLevel", "armorLevel", "money", "energyPercent"];
    // Reasonable bounds, not targets: an outcome is as long as what it tells (write-event-texts skill)
    const TARGETS = { intro: [180, 420], choice: [8, 90], outcome: [60, 420] };

    const nf = new Intl.NumberFormat("fr-FR");
    const num = (n) => nf.format(n).replace("-", "−");
    const signed = (n) => (n > 0 ? "+" : "") + num(n);
    const fmtMin = (m) => {
        if (m < 60) return `${m} min`;
        const h = Math.floor(m / 60), r = m % 60;
        return r ? `${h} h ${String(r).padStart(2, "0")}` : `${h} h`;
    };
    const plural = (n, word, many = `${word}s`) => `${n} ${n > 1 ? many : word}`;
    const mapType = (t) => (NAMES.mapTypes || {})[t] || t;
    const petName = (id) => PETS[id]?.name || `familier ${id}`;
    const petTagName = (tag) => (NAMES.petTags || {})[tag] || PET_TAGS[tag] || tag;
    const className = (id) => CLASSES[id] || `classe ${id}`;
    const byNumKey = (obj) => Object.keys(obj || {}).sort((a, b) => (+a - +b) || a.localeCompare(b));
    const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
    const stableJson = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));

    const formatText = (text) => esc(text)
        .replace(/(\{\{[^}]+\}\}|\{emote:[^}]+\}|\$t\([^)]+\))/g, "<span class=\"ph\">$1</span>")
        .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
        .replace(/\n/g, "<br>");

    const inline = (s) => esc(s)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
        .replace(/(^|[^*])\*([^*]+)\*/g, "$1<i>$2</i>");

    function markdown(md) {
        const out = [];
        const stack = [];
        const closeTo = (depth) => {
            while (stack.length > depth) out.push("</li></ul>"), stack.pop();
        };
        for (const line of String(md || "").split("\n")) {
            const heading = line.match(/^(#{1,6})\s+(.*)$/);
            const item = line.match(/^(\s*)[-*]\s+(.*)$/);
            if (heading) {
                closeTo(0);
                out.push(`<h4>${inline(heading[2])}</h4>`);
            } else if (item) {
                const depth = Math.floor(item[1].length / 2) + 1;
                if (stack.length >= depth) {
                    closeTo(depth);
                    out.push("</li><li>");
                } else {
                    while (stack.length < depth) out.push("<ul><li>"), stack.push(1);
                }
                out.push(inline(item[2]));
            } else if (line.trim()) {
                closeTo(0);
                out.push(`<p>${inline(line)}</p>`);
            }
        }
        closeTo(0);
        return out.join("");
    }

    const fold = (title, sub, body, { open = false, cls = "" } = {}) =>
        `<details class="fold ${cls}"${open ? " open" : ""}><summary><span class="fold-title">${title}</span>${sub ? ` <span class="fold-sub">${sub}</span>` : ""}</summary><div class="fold-body">${body}</div></details>`;

    // --- conditions & consequences -------------------------------------------------

    function rangeText(label, r) {
        if (!r || typeof r !== "object") return `${label} ?`;
        const hasMin = r.min != null, hasMax = r.max != null;
        if (hasMin && hasMax) return `${label} ${num(r.min)} à ${num(r.max)}`;
        if (hasMin) return `${label} ≥ ${num(r.min)}`;
        if (hasMax) return `${label} ≤ ${num(r.max)}`;
        return label;
    }

    const shortList = (names, max = 2) => (names.length <= max ? names.join(", ") : `${names.slice(0, max).join(", ")} +${names.length - max}`);

    // One short line per outcome; the full list goes in the tooltip. An `except` part only hides the outcome from a few
    // players (a pet of the hunted species): the outcome stays a general one, as in validate.mjs of the write-event-texts skill.
    function conditionParts(outcome) {
        const req = outcome?.requirements || {};
        const parts = [];
        for (const [key, label] of Object.entries(RANGES)) {
            if (req[key] !== undefined) parts.push({ short: rangeText(label, req[key]) });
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
            if (!(key in RANGES) && !["validClassIds", "validPetTypeIds", "excludedPetTypeIds", "petTags", "weaponTags", "badges", "campaignCurrentMissionId", "materials", "enchantment", "introVariant", "excludedIntroVariants", "traces", "excludedTraces", "hasPet"].includes(key)) {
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
            parts.push({ short: outcome.condition.canAcceptPet ? "peut accueillir un familier" : `condition : ${JSON.stringify(outcome.condition)}` });
        }
        return parts;
    }

    const isConditional = (o) => conditionParts(o).some((p) => !p.except);

    // consumeMaterials is one filter, or a list of filters that must all be satisfied
    function consumedFilters(outcome) {
        const c = outcome?.consumeMaterials;
        if (!c) return [];
        return Array.isArray(c) ? c : [c];
    }

    function materialLabel(m) {
        const label = [...(m.ids || []).map((id) => (NAMES.materials || {})[id] || `matériau ${id}`), ...(m.type ? [MATERIAL_TYPES[m.type] || m.type] : [])];
        if (m.rarity) label.push(rangeText("rareté", m.rarity));
        return label.length ? shortList(label) : "matériau";
    }

    function materialsText(m) {
        const what = [];
        if (m.ids) what.push(m.ids.map((id) => (NAMES.materials || {})[id] || `matériau ${id}`));
        if (m.type) what.push([MATERIAL_TYPES[m.type] || m.type]);
        if (m.rarity) what.push([rangeText("rareté", m.rarity)]);
        const label = what.flat();
        const q = m.quantity || { min: 1 };
        const none = q.max === 0;
        const quantity = none ? "aucun" : q.min > 1 || q.max != null ? rangeText("quantité", q) : "";
        const base = label.length ? label : ["matériaux"];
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

    function consequences(o) {
        if (!o) return [{ text: "mécanique manquante", cls: "bad" }];
        const items = [];
        const pn = (n) => (n > 0 ? "pos" : n < 0 ? "neg" : "");
        if (o.oneshot) items.push({ text: "💀 mort (PV à 0)", cls: "neg" });
        if (o.health) items.push({ text: `❤️ ${signed(o.health)} PV`, cls: pn(o.health) });
        if (o.money) items.push({ text: `💰 ${signed(o.money)}`, cls: pn(o.money) });
        if (o.lostTime) items.push({ text: `⏳ ${fmtMin(o.lostTime)}` });
        if (o.effect && !(o.effect === "occupied" && o.lostTime)) {
            const [emoji, label, duration] = EFFECTS[o.effect] || ["❓", o.effect];
            items.push({ text: `${emoji} ${label}${duration ? ` ${fmtMin(duration)}` : ""}`, title: `altération : ${o.effect}`, cls: EFFECTS[o.effect] ? "" : "bad" });
        } else if (o.effect) {
            items[items.length - 1].title = "altération : occupé";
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
        if (o.gems) items.push({ text: `💎 ${signed(o.gems)} gemmes`, cls: pn(o.gems) });
        if (o.tokens) items.push({ text: `🪙 ${signed(o.tokens)} jetons`, cls: pn(o.tokens) });
        if (o.bonusExperience) items.push({ text: `⭐ ${signed(o.bonusExperience)} XP`, cls: pn(o.bonusExperience) });
        if (o.bonusPoints) items.push({ text: `🏆 ${signed(o.bonusPoints)} points`, cls: pn(o.bonusPoints) });
        if (o.randomPet) items.push({ text: `🐾 familier au hasard${o.randomPet.rarity ? ` (${rangeText("rareté", o.randomPet.rarity)})` : ""}`, cls: "pos" });
        if (o.givePet) {
            // The game gives one of the listed pets, drawn at random
            const ids = Array.isArray(o.givePet.petIds) ? o.givePet.petIds : [];
            items.push({ text: `🐾 familier : ${ids.length ? ids.map(petName).join(" ou ") : "?"}`, cls: ids.length ? "pos" : "bad",
                title: ids.length > 1 ? "un de ces familiers, tiré au hasard" : JSON.stringify(o.givePet) });
        }
        if (o.nextEvent !== undefined) items.push({ text: `➡️ event ${o.nextEvent}` });
        if (o.introVariant) items.push({ text: `🔁 trace : intro « ${o.introVariant} »`, cls: "trace",
            title: "les prochaines fois que le joueur tombe sur cet event, cette variante remplace l'intro, jusqu'à ce qu'une issue retire la trace" });
        if (o.removeIntroVariant) items.push({ text: `🧹 retire la trace « ${o.requirements?.introVariant ?? "?"} »`, cls: "trace",
            title: "l'issue raconte comment la trace disparaît : la visite suivante retrouve l'intro normale" });
        if (o.mapTypesDestination) items.push(o.avoidPreviousMap
            ? { text: `🧭 vers : ${o.mapTypesDestination.map(mapType).join(", ")}, sauf d'où il vient`,
                title: "le lieu d'où vient le joueur est retiré des destinations ; quand c'était la seule, l'issue n'apparaît pas pour lui" }
            : { text: `🧭 vers : ${o.mapTypesDestination.map(mapType).join(", ")}` });
        if (o.mapTypesExcludeDestination) items.push({ text: `🚫 pas vers : ${o.mapTypesExcludeDestination.map(mapType).join(", ")}` });
        if (o.mapLink) items.push({ text: "🗺️ trajet imposé", title: JSON.stringify(o.mapLink) });
        for (const filter of consumedFilters(o)) items.push({ text: `🧺 −${filter.quantity} ${materialLabel(filter)}`, cls: "neg", title: "matériaux consommés" });
        if (o.goBackToPreviousMap) items.push({ text: "↩️ demi-tour", title: "retour vers le lieu d'où vient le joueur ; sinon, la destination indiquée" });
        if (o.timeGain) items.push({ text: `⏩ +${fmtMin(o.timeGain)} de trajet`, cls: "pos", title: "temps gagné sur le trajet que l'issue lance, raconté au premier report de ce trajet" });
        if (o.giveMaterials) items.push({ text: `🧺 +${o.giveMaterials.quantity} ${materialLabel(o.giveMaterials)}`, cls: "pos", title: "matériau donné (un seul, au hasard parmi ceux qui passent les filtres)" });
        if (o.forceStayInCity) items.push({ text: "🏙️ reste en ville" });
        if (o.forceLeaveCity) items.push({ text: "🚪 quitte la ville" });
        if (o.fight) {
            const [emoji, name] = MONSTERS[o.fight.monster] || ["❓", o.fight.monster];
            items.push({ text: `⚔️ combat : ${emoji} ${name} niv. ${o.fight.level}`, cls: MONSTERS[o.fight.monster] ? "fightchip" : "bad",
                title: "combat lancé après le texte ; la destination se choisit après le combat" });
        }
        const known = new Set(["requirements", "condition", "oneshot", "health", "money", "lostTime", "effect", "karma", "randomItem", "energy", "gems", "tokens",
            "bonusExperience", "bonusPoints", "randomPet", "givePet", "nextEvent", "mapTypesDestination", "mapTypesExcludeDestination", "mapLink",
            "forceStayInCity", "forceLeaveCity", "tags", "consumeMaterials", "giveMaterials", "goBackToPreviousMap", "avoidPreviousMap", "timeGain", "fight", "useBed", "petLove", "introVariant",
            "removeIntroVariant"]);
        for (const key of Object.keys(o)) {
            if (!known.has(key)) items.push({ text: `${key} : ${JSON.stringify(o[key])}`, cls: "bad", title: "champ inconnu" });
        }
        if (!items.length) items.push({ text: "aucun effet", cls: "none" });
        for (const tag of o.tags || []) items.push({ text: `🏷️ ${tag}`, cls: "tag", title: "tag de mission" });
        return items;
    }

    const renderConsequences = (o) => `<div class="csq">${consequences(o)
        .map((c) => `<span class="c ${c.cls || ""}"${c.title ? ` title="${esc(c.title)}"` : ""}>${esc(c.text)}</span>`).join("")}</div>`;

    // --- player profile -------------------------------------------------------------

    const PROFILE_KEY = "eventRewrites.profile";
    const profileInputs = { level: "pLevel", karma: "pKarma", attack: "pAttack", defense: "pDefense", speed: "pSpeed", health: "pHealth",
        cookingLevel: "pCooking", weaponLevel: "pWeaponLevel", armorLevel: "pArmorLevel", money: "pMoney", energyPercent: "pEnergy" };
    const profile = { on: false, level: 50, karma: 0, attack: 200, defense: 200, speed: 200, health: 500, classId: "0", petId: "",
        cookingLevel: 0, weaponLevel: 0, armorLevel: 0, money: 30000, energyPercent: 100, hasMaterials: true, bedAvailable: true, hasTrace: false, hasOtherTraces: false, fromDestination: false, weaponEnchant: "", armorEnchant: "", weaponTag: "", badges: [] };
    try {
        Object.assign(profile, JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}"));
    } catch {
        // ignore a corrupted saved profile
    }

    // The neighbour an outcome avoiding the previous map hides itself from: its only destination, if it has a single one
    function hiddenArrival(outcome, neighbours) {
        if (!outcome?.avoidPreviousMap || !Array.isArray(neighbours)) return null;
        const destinations = neighbours.filter((x) => (outcome.mapTypesDestination || []).includes(x.type));
        return destinations.length === 1 ? destinations[0] : null;
    }

    function failedConditions(outcome, neighbours) {
        const req = outcome?.requirements || {};
        const fails = [];
        for (const key of STATS) {
            const r = req[key];
            if (!r) continue;
            const v = profile[key];
            if ((r.min != null && v < r.min) || (r.max != null && v > r.max)) fails.push(rangeText(RANGES[key], r));
        }
        if (req.validClassIds && !req.validClassIds.map(String).includes(String(profile.classId))) fails.push("classe");
        const pet = profile.petId !== "" ? PETS[profile.petId] : null;
        if (req.validPetTypeIds && (!pet || !req.validPetTypeIds.map(String).includes(String(profile.petId)))) fails.push("familier");
        if (req.excludedPetTypeIds && pet && req.excludedPetTypeIds.map(String).includes(String(profile.petId))) fails.push("familier de la même espèce");
        if (req.petRarity) {
            const r = req.petRarity;
            if (!pet || (r.min != null && pet.rarity < r.min) || (r.max != null && pet.rarity > r.max)) fails.push(rangeText(RANGES.petRarity, r));
        }
        if (req.petTags && !(pet?.tags || []).some((t) => req.petTags.includes(t))) fails.push("familier");
        if (req.hasPet !== undefined && Boolean(pet) !== req.hasPet) fails.push(req.hasPet ? "familier" : "a déjà un familier");
        if (req.weaponTags && !req.weaponTags.includes(profile.weaponTag)) fails.push("arme");
        if (req.badges && !req.badges.some((b) => (profile.badges || []).includes(b))) fails.push("badge");
        if (req.campaignCurrentMissionId !== undefined) fails.push("mission de campagne");
        if (outcome?.useBed && !profile.bedAvailable) fails.push("lit en recharge");
        if (req.introVariant && !profile.hasTrace) fails.push("sans la trace");
        if (req.excludedIntroVariants && profile.hasTrace) fails.push("avec la trace");
        if (req.traces && !profile.hasOtherTraces) fails.push("sans la trace d'un autre event");
        if (req.excludedTraces && profile.hasOtherTraces) fails.push("avec la trace d'un autre event");
        if (profile.fromDestination && hiddenArrival(outcome, neighbours)) fails.push("vient de sa seule destination");
        const consumed = consumedFilters(outcome).reduce((sum, filter) => sum + filter.quantity, 0);
        for (const m of [req.materials, consumed && { quantity: { min: consumed } }].filter(Boolean)) {
            const q = m.quantity || { min: 1 };
            const owned = profile.hasMaterials ? Infinity : 0;
            if ((q.min != null && owned < q.min) || (q.max != null && owned > q.max)) fails.push("matériaux");
        }
        if (req.enchantment) {
            const e = req.enchantment;
            const equipped = [["weapon", profile.weaponEnchant], ["armor", profile.armorEnchant]].filter(([slot, id]) => id && (!e.slot || e.slot === slot));
            const matches = equipped.some(([, id]) => {
                const kind = id.replace(/\d+$/, ""), level = Number(id.match(/\d+$/)?.[0] || 1);
                return (!e.kinds || e.kinds.includes(kind)) && (!e.types || e.types.includes(ENCHANT_KINDS[kind]?.[1]))
                    && (!e.level || ((e.level.min == null || level >= e.level.min) && (e.level.max == null || level <= e.level.max)));
            });
            if (!matches) fails.push("enchantement");
        }
        return fails;
    }

    function profileSummary() {
        if (!profile.on) return "désactivé";
        const pet = profile.petId !== "" ? petName(profile.petId) : "sans familier";
        return `niv. ${profile.level} · karma ${num(profile.karma)} · ${className(profile.classId)} · ${pet}`;
    }

    function fillProfileOptions() {
        $("pClass").innerHTML = Object.keys(CLASSES).sort((a, b) => +a - +b).map((id) => `<option value="${esc(id)}">${esc(CLASSES[id])}</option>`).join("");
        $("pPet").innerHTML = "<option value=\"\">Aucun familier</option>" + Object.keys(PETS)
            .sort((a, b) => PETS[a].name.localeCompare(PETS[b].name, "fr"))
            .map((id) => `<option value="${esc(id)}">${esc(PETS[id].name)}${PETS[id].rarity !== undefined ? ` (rareté ${PETS[id].rarity})` : ""}</option>`).join("");
        $("pClass").value = profile.classId;
        $("pPet").value = profile.petId;
        const enchantOptions = (slot) => "<option value=\"\">Aucun</option>" + Object.entries(ENCHANT_KINDS).filter(([, k]) => k[2] === slot)
            .flatMap(([id, k]) => Array.from({ length: k[3] }, (_, i) => i + 1)
                .map((l) => `<option value="${id}${l}">${esc(k[0])}${k[3] > 1 ? ` ${"I".repeat(l)}` : ""}</option>`)).join("");
        $("pWeaponEnchant").innerHTML = enchantOptions("weapon");
        $("pArmorEnchant").innerHTML = enchantOptions("armor");
        $("pWeaponEnchant").value = profile.weaponEnchant;
        $("pArmorEnchant").value = profile.armorEnchant;
        $("pMaterials").value = profile.hasMaterials ? "1" : "0";
        $("pBed").value = profile.bedAvailable ? "1" : "0";
        $("pTrace").value = profile.hasTrace ? "1" : "0";
        $("pOtherTraces").value = profile.hasOtherTraces ? "1" : "0";
        $("pArrival").value = profile.fromDestination ? "1" : "0";
        $("pWeaponTag").innerHTML = "<option value=\"\">Autre</option>" + Object.entries(WEAPON_TAGS)
            .map(([id, label]) => `<option value="${id}">${esc(label)}</option>`).join("");
        $("pWeaponTag").value = profile.weaponTag || "";
        $("pBadges").innerHTML = Object.entries(BADGES).map(([id, label]) => `<option value="${id}">${esc(label)}</option>`).join("");
        for (const option of $("pBadges").options) option.selected = (profile.badges || []).includes(option.value);
    }

    function setupProfile() {
        $("profileOn").checked = profile.on;
        for (const [key, id] of Object.entries(profileInputs)) $(id).value = profile[key];
        const sync = () => {
            $("profileFields").classList.toggle("disabled", !profile.on);
            $("profileSummary").textContent = profileSummary();
        };
        sync();

        const update = () => {
            profile.on = $("profileOn").checked;
            for (const [key, id] of Object.entries(profileInputs)) profile[key] = Number($(id).value) || 0;
            profile.classId = $("pClass").value;
            profile.petId = $("pPet").value;
            profile.weaponEnchant = $("pWeaponEnchant").value;
            profile.armorEnchant = $("pArmorEnchant").value;
            profile.hasMaterials = $("pMaterials").value === "1";
            profile.bedAvailable = $("pBed").value === "1";
            profile.hasTrace = $("pTrace").value === "1";
            profile.hasOtherTraces = $("pOtherTraces").value === "1";
            profile.fromDestination = $("pArrival").value === "1";
            profile.weaponTag = $("pWeaponTag").value;
            profile.badges = [...$("pBadges").selectedOptions].map((option) => option.value);
            sync();
            localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
            const scroll = content.scrollTop;
            render();
            content.scrollTop = scroll;
        };
        $("profile").addEventListener("input", update);
        $("profile").addEventListener("change", update);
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
        modified: { cls: "ok", text: "modifié" },
        added: { cls: "warn", text: "nouveau" },
        removed: { cls: "err", text: "supprimé" },
        same: { cls: "pending", text: "identique" },
    };

    const status = (e) => DIFFS[e.diff] || DIFFS.same;

    function figures(s) {
        return s.after === null ? plural(s.orig, "issue")
            : `${s.orig} → ${s.after} issues · ${pct(s.conditional, s.after)} % cond.${s.fights ? ` · ⚔️ ${s.fights}` : ""}`;
    }

    // ✅ an event the owner reviewed and validated, ⚠️ when it changed since (write-event-texts skill, reviewed.json)
    function reviewMark(e) {
        if (!e.review) return "";
        const date = new Date(e.review.date).toLocaleDateString("fr-FR");
        return e.review.changed
            ? ` <span class="review changed" title="Relu et validé le ${esc(date)}, modifié depuis : à relire">⚠️ à relire</span>`
            : ` <span class="review" title="Relu et validé le ${esc(date)}">✅ relu</span>`;
    }

    function renderList(current) {
        if (!DATA) {
            $("eventList").innerHTML = "";
            $("subtitle").textContent = "Comparaison avant / après des big events.";
            $("generated").textContent = "";
            return;
        }
        $("eventList").innerHTML = EVENTS.map((e) => {
            const st = status(e);
            return `<li class="${e.id === current ? "active" : ""}"><a href="#${esc(e.id)}" title="${esc(st.text)}">
                <div class="li-top"><span class="dot ${st.cls}"></span><b title="ID de l'event dans le jeu">Event ${esc(e.id)}</b> · ${esc(e.place || "?")}${reviewMark(e)}</div>
                <div class="li-sub">${esc(st.text)} · ${esc(figures(stats(e)))}</div></a></li>`;
        }).join("") || "<li class=\"muted small\">Aucun event à afficher.</li>";
        const { total, changed } = DATA.counts;
        const fork = DATA.fork?.behind ? ` « Avant » est lu au point de divergence (${DATA.fork.sha.slice(0, 7)}) : ${DATA.base} a ${plural(DATA.fork.behind, "commit")} de plus depuis.` : "";
        const ahead = DATA.fork?.ahead !== undefined ? ` (${plural(DATA.fork.ahead, "commit")} d'avance)` : "";
        $("subtitle").textContent = `${DATA.base} → ${DATA.head}${ahead} : ${plural(changed, "event modifié", "events modifiés")} sur ${total}.${fork}`;
        $("generated").textContent = `Chargé depuis GitHub le ${new Date(DATA.generatedAt).toLocaleString("fr-FR")}`;
    }

    // --- event sheet ----------------------------------------------------------------

    function lengthWarning(text, kind) {
        const [lo, hi] = TARGETS[kind];
        const n = (text || "").length;
        return n && (n < lo || n > hi) ? `<span class="len-warn" title="cible ${lo} à ${hi} caractères">${n} car.</span>` : "";
    }

    // --- appearance conditions of an event (its triggers, Core/src/data/events/BigEventTrigger.ts) ---

    const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
    const MAP_ATTRIBUTES = { continent1: "sur le continent", pve_island_entry: "au ponton de l'île des combats (PvE)" };
    const ONCE_PER = { day: "une fois par jour", week: "une fois par semaine", month: "une fois par mois", year: "une fois par an" };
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
        if (t.mapId !== undefined) parts.push(`sur ${placeName(t.mapId) || `la carte ${t.mapId}`}`);
        for (const attribute of t.mapAttributes || []) parts.push(MAP_ATTRIBUTES[attribute] || `lieux « ${attribute} »`);
        if (t.mapId === undefined && !(t.mapAttributes || []).length) parts.push("sur n'importe quelle carte");
        if (t.date) parts.push(dateText(t.date));
        // The game requires a level strictly above the trigger's one
        if (t.level) parts.push(`à partir du niveau ${t.level + 1}`);
        if (t.oncePer) parts.push(ONCE_PER[t.oncePer] || `une fois par ${t.oncePer}`);
        return parts.join(", ");
    }

    // The outcomes of the loaded events that force this one next (nextEvent), grouped by event
    function nextEventSources(e) {
        const sources = [];
        for (const other of EVENTS) {
            const outcomes = Object.entries(other.rewrite?.data?.possibilities || {}).flatMap(([name, possibility]) => Object.entries(possibility.outcomes || {})
                .filter(([, outcome]) => String(outcome.nextEvent) === String(e.id))
                .map(([id]) => `${name === "end" ? "sans réponse" : name} #${id}`));
            if (outcomes.length) sources.push(`l'event ${other.id} (${outcomes.join(", ")})`);
        }
        return sources;
    }

    // When and where the event appears: its triggers (any of them), and the outcomes that force it next
    function appearanceText(e) {
        const placeName = (mapId) => (mapId === e.mapId ? e.place : DATA.locations?.[mapId]?.name);
        const triggers = (e.triggers || []).map((t) => triggerLabel(t, placeName));
        const sources = nextEventSources(e);
        const parts = [];
        if (triggers.length) parts.push(triggers.join(" ; ou "));
        if (sources.length) parts.push(`juste après ${sources.join(", ")}`);
        if (!triggers.length && !sources.length) parts.push("jamais au hasard : seulement juste après l'issue d'un autre event qui le force (nextEvent)");
        return parts.join(" ; ou ");
    }

    function renderAppearance(e) {
        const changed = e.diff === "modified" && stableJson(e.triggersBefore || []) !== stableJson(e.triggers || []);
        const before = changed ? (e.triggersBefore || []).map((t) => triggerLabel(t, (mapId) => DATA.locations?.[mapId]?.name)).join(" ; ou ") : "";
        return `<p class="appear" title="${esc(JSON.stringify(e.triggers || []))}">🗓️ Apparaît ${esc(appearanceText(e))}${changed
            ? ` <span class="badge changed" title="${esc(`avant : ${before || "aucun déclencheur"}`)}">déclencheurs modifiés</span>` : ""}</p>`;
    }

    function renderContext(e) {
        const n = (group, id) => (NAMES[group] || {})[id] || id;
        const neighbours = e.neighbours === null ? "<li class=\"muted\">chargement…</li>" : (e.neighbours || []).map((x) =>
            `<li><b>${esc(x.name)}</b> <span class="muted">${esc(x.type ? mapType(x.type) : "?")} · ${fmtMin(x.minutes)}</span></li>`).join("");
        const placeName = (mapId) => (mapId === e.mapId ? e.place : (e.neighbours || []).find((x) => x.mapId === mapId)?.name);
        const triggerText = (t) => triggerLabel(t, (mapId) => placeName(mapId) || DATA.locations?.[mapId]?.name);
        const triggers = (e.triggers || []).map(triggerText);

        let city = "";
        if (e.isCity && e.city) {
            const c = e.city;
            const inns = (c.inns || []).map((inn) => `
                <h4>🍺 ${esc(n("inns", inn.id))}</h4>
                <table><thead><tr><th>Repas</th><th>Prix</th><th>Énergie</th></tr></thead><tbody>
                ${(inn.meals || []).map((m) => `<tr><td>${esc(n("meals", m.id))}</td><td>${num(m.price)}</td><td>${num(m.energy)}</td></tr>`).join("")}
                </tbody></table>
                <table><thead><tr><th>Chambre</th><th>Prix</th><th>Vie</th></tr></thead><tbody>
                ${(inn.rooms || []).map((r) => `<tr><td>${esc(n("rooms", r.id))}</td><td>${num(r.price)}</td><td>+${num(r.health)}</td></tr>`).join("")}
                </tbody></table>`).join("");
            const body = `${inns}
                <p><b>Services :</b> ${(c.services || []).map((s) => esc(n("services", s))).join(", ") || "aucun"}</p>
                <p><b>Boutiques :</b> ${(c.shops || []).map((s) => esc(n("shops", s))).join(", ") || "aucune"}</p>
                <p class="muted">Logis : ${num(c.apartmentPrice || 0)} pièces · prix des maisons × ${num(c.homePriceMultiplier || 1)}</p>`;
            const sub = [plural((c.inns || []).length, "auberge"), plural((c.services || []).length, "service"), plural((c.shops || []).length, "boutique")].join(" · ");
            city = fold("🏙️ Menu de la ville", esc(sub), body);
        }

        const source = `<h4>Branches</h4><p>${esc(DATA.base)} → ${esc(DATA.head)}</p>`;
        const body = `
            ${e.placeDescription ? `<blockquote>${esc(e.placeDescription)}</blockquote>` : ""}
            <div class="ctx-grid">
                <div><h4>Voisins</h4><ul class="plain">${neighbours || "<li class=\"muted\">aucun</li>"}</ul></div>
                <div><h4>Déclencheurs</h4><ul class="plain">${triggers.map((t) => `<li>${esc(t)}</li>`).join("") || "<li class=\"muted\">aucun</li>"}</ul>
                     ${source}</div>
            </div>
            ${city}
            ${e.canonBlock ? fold("📖 Canon du lieu", "tout ce que le jeu en dit", `<div class="md">${markdown(e.canonBlock)}</div>`) : ""}`;
        const sub = [e.placeType ? mapType(e.placeType).toLowerCase() : "", e.isCity && e.placeType !== "ci" ? "ville du jeu" : "",
            e.neighbours === null ? "" : plural((e.neighbours || []).length, "voisin"),
            triggers.length === 1 ? `déclenché ${triggers[0]}` : plural(triggers.length, "déclencheur")].filter(Boolean).join(" · ");
        return fold(`📍 ${esc(e.place)}`, esc(sub), body, { cls: "context" });
    }

    // The outcomes that leave and that remove each intro variant, as "choice #id"
    function introVariantSources(possibilities) {
        const sources = {};
        const removers = {};
        for (const [name, possibility] of Object.entries(possibilities || {})) {
            for (const [id, outcome] of Object.entries(possibility.outcomes || {})) {
                const label = `${name === "end" ? "sans réponse" : name} #${id}`;
                if (outcome.introVariant) (sources[outcome.introVariant] ||= []).push(label);
                if (outcome.removeIntroVariant && outcome.requirements?.introVariant) (removers[outcome.requirements.introVariant] ||= []).push(label);
            }
        }
        return { sources, removers };
    }

    // The outcomes of the loaded events that read this trace of the event (traces, excludedTraces), grouped by event
    function traceReaders(e, key) {
        const readers = [];
        for (const other of EVENTS) {
            const outcomes = Object.entries(other.rewrite?.data?.possibilities || {}).flatMap(([name, possibility]) => Object.entries(possibility.outcomes || {})
                .filter(([, outcome]) => [...outcome.requirements?.traces || [], ...outcome.requirements?.excludedTraces || []]
                    .some((trace) => String(trace.eventId) === String(e.id) && trace.introVariant === key))
                .map(([id]) => `${name === "end" ? "sans réponse" : name} #${id}`));
            if (outcomes.length) readers.push(`l'event ${other.id} (${outcomes.join(", ")})`);
        }
        return readers;
    }

    // An intro variant, shown the next time the player gets the event after one of the outcomes that leave it
    function renderIntroVariant(e, key, { sources, removers }) {
        const before = e.original?.introVariants?.[key];
        const after = e.rewrite?.introVariants?.[key];
        const single = !e.rewrite;
        const badge = before === undefined ? "<span class=\"badge\">nouvelle</span>" : after !== before ? "<span class=\"badge changed\">modifiée</span>" : "";
        const left = sources[key]?.length
            ? `<span class="muted small">laissée par ${esc(sources[key].join(", "))}</span>`
            : "<span class=\"bad small\">aucune issue ne la laisse</span>";
        const removed = removers[key]?.length
            ? `<span class="muted small">· retirée par ${esc(removers[key].join(", "))}</span>`
            : "<span class=\"bad small\">· aucune issue ne la retire : elle resterait toujours</span>";
        const readers = traceReaders(e, key);
        const read = readers.length ? ` <span class="muted small">· lue par ${esc(readers.join(", "))}</span>` : "";
        return `<h3 class="p-title variant-title" title="les prochaines fois que le joueur tombe sur l'event, cette intro remplace la sienne, jusqu'à ce qu'une issue retire la trace">🔁 Variante <code class="pname">${esc(key)}</code> ${left} ${removed}${read}</h3>
            <div class="pair ${single ? "single" : ""}">
                <div class="side-head">Avant${before === undefined ? "" : ` <span class="muted small">${before.length} car.</span>`}</div>
                ${single ? "" : `<div class="side-head after">Après <span class="muted small">${(after || "").length} car.</span> ${lengthWarning(after, "intro")}${badge ? ` ${badge}` : ""}</div>`}
                <div class="cell" data-side="Avant">${before === undefined ? "<span class=\"muted\">n'existait pas</span>" : `<p class="prose">${formatText(before)}</p>`}</div>
                ${single ? "" : `<div class="cell" data-side="Après">${after === undefined ? "<span class=\"bad\">texte manquant</span>" : `<p class="prose">${formatText(after)}</p>`}</div>`}
            </div>`;
    }

    function renderIntro(e) {
        const before = e.original?.text || "";
        const after = e.rewrite?.text;
        const single = !e.rewrite;
        const variantOutcomes = introVariantSources(e.rewrite?.data?.possibilities);
        const variants = [...new Set([...Object.keys(e.original?.introVariants || {}), ...Object.keys(e.rewrite?.introVariants || {}),
            ...Object.keys(variantOutcomes.sources)])];
        return `<section class="block">
            <h2>Introduction</h2>
            <div class="pair ${single ? "single" : ""}">
                <div class="side-head">Avant <span class="muted small">${before.length} car.</span></div>
                ${single ? "" : `<div class="side-head after">Après <span class="muted small">${(after || "").length} car.</span> ${lengthWarning(after, "intro")}${before && after !== before ? " <span class=\"badge changed\">modifiée</span>" : ""}</div>`}
                <div class="cell" data-side="Avant"><p class="prose">${formatText(before)}</p></div>
                ${single ? "" : `<div class="cell" data-side="Après"><p class="prose">${after ? formatText(after) : "<span class=\"bad\">introduction manquante</span>"}</p></div>`}
            </div>
            ${variants.map((key) => renderIntroVariant(e, key, variantOutcomes)).join("")}</section>`;
    }

    function outcomeCell(side, id, text, mech, opts = {}) {
        if (text === undefined && mech === undefined) return `<div class="cell empty" data-side="${side}"></div>`;
        const parts = conditionParts(mech);
        const conds = parts.filter((p) => !p.except), excepts = parts.filter((p) => p.except);
        const fails = opts.profile ? failedConditions(mech, opts.neighbours) : [];
        const impossible = fails.length > 0;
        const meta = [`<span class="oid">#${esc(id)}</span>`];
        if (opts.icon) meta.push(`<span class="o-icon">${esc(opts.icon)}</span>`);
        if (opts.added) meta.push("<span class=\"badge\">nouvelle</span>");
        if (opts.changed) meta.push("<span class=\"badge changed\">modifiée</span>");
        if (conds.length) {
            const full = conds.map((p) => p.full || p.short).join(" · ");
            meta.push(`<span class="cond" title="${esc(`Condition : ${full}`)}">si ${esc(conds.map((p) => p.short).join(" · "))}</span>`);
        } else if (opts.showAlways && !excepts.length) {
            meta.push("<span class=\"always\">toujours possible</span>");
        }
        for (const p of excepts) meta.push(`<span class="except" title="${esc(p.full || p.short)}">${esc(p.short)}</span>`);
        const hidden = hiddenArrival(mech, opts.neighbours);
        if (hidden) meta.push(`<span class="except" title="${esc(`l'issue n'apparaît pas pour un joueur qui arrive de ${hidden.name} : c'est sa seule destination, et elle ne le renvoie jamais d'où il vient`)}">${esc(`sauf s'il vient de ${hidden.name}`)}</span>`);
        if (impossible) meta.push("<span class=\"impossible-tag\">impossible pour ce profil</span>");
        else if (opts.profile && opts.possibleCount) meta.push(`<span class="chance" title="tirage uniforme parmi les issues possibles">🎲 1 sur ${opts.possibleCount}</span>`);
        if (opts.checkLength) meta.push(lengthWarning(text, "outcome"));
        return `<div class="cell outcome ${impossible ? "impossible" : ""}" data-side="${side}"${impossible ? ` title="${esc(`Impossible pour ce profil : ${fails.join(", ")}`)}"` : ""}>
            <div class="o-meta">${meta.join("")}</div>
            <p class="prose" title="${(text || "").length} caractères">${text ? formatText(text) : "<span class=\"bad\">texte manquant</span>"}</p>
            ${renderConsequences(mech)}
            ${renderFight(mech?.fight, opts.fightTexts)}
            ${renderTimeGain(mech?.timeGain, opts.timeGainText)}
        </div>`;
    }

    // The small event told at the first report of the trip the outcome starts, before the time gained
    function renderTimeGain(minutes, text) {
        if (!minutes) return "";
        return `<div class="fight">
            <p class="prose" title="${(text || "").length} caractères"><b>⏩ Au premier report du trajet</b> — ${text ? formatText(text) : "<span class=\"bad\">texte manquant</span>"}
            <span class="muted">Vous avez gagné <b>${esc(fmtMin(minutes))}</b> sur votre trajet.</span></p>
        </div>`;
    }

    // The consequences of a fight side, with its experience shown like the bonus experience of an outcome
    function fightConsequences(side) {
        const { experience, ...rest } = side || {};
        return experience ? { ...rest, bonusExperience: experience } : rest;
    }

    // The texts told once the fight of an outcome is won or lost, with what each side gives or takes
    function renderFight(fight, texts) {
        if (!fight) return "";
        return [["won", "⚔️ Victoire"], ["lost", "⚔️ Défaite"]].map(([side, label]) => `<div class="fight">
            <p class="prose" title="${(texts?.[side] || "").length} caractères"><b>${label}</b> — ${texts?.[side] ? formatText(texts[side]) : "<span class=\"bad\">texte manquant</span>"}</p>
            ${renderConsequences(fightConsequences(fight[side]))}
        </div>`).join("");
    }

    function renderPossibility(e, name, index) {
        const orig = e.original?.possibilities?.[name];
        const rw = e.rewrite?.possibilities?.[name];
        const rwData = e.rewrite?.data?.possibilities?.[name]?.outcomes || {};
        const icons = e.rewrite?.icons || {};
        const single = !e.rewrite;
        const isEnd = name === "end";
        const isNew = !orig && !!(rw || e.rewrite?.data?.possibilities?.[name]);
        const removed = orig && e.rewrite && !rw;
        const icon = isNew && !isEnd && typeof icons[name] === "string" ? icons[name] : "";
        const title = isEnd ? "Sans réponse du joueur" : `Choix ${index + 1}`;

        const origIds = byNumKey(orig?.outcomes);
        const rwIds = byNumKey({ ...(rw?.outcomes || {}), ...rwData });
        const possibleCount = rwIds.filter((id) => failedConditions(rwData[id], e.neighbours).length === 0).length;
        const conditional = rwIds.filter((id) => isConditional(rwData[id])).length;
        const endIcons = isEnd && icons.end && typeof icons.end === "object" ? icons.end : {};

        const cells = [];
        cells.push(`<div class="side-head">Avant <span class="muted small">${plural(origIds.length, "issue")}</span></div>`);
        if (!single) {
            cells.push(`<div class="side-head after">Après <span class="muted small">${plural(rwIds.length, "issue")} · ${conditional} cond.${profile.on
                ? ` · <span class="${possibleCount ? "" : "bad"}">${possibleCount} possible${possibleCount > 1 ? "s" : ""} pour ce profil</span>` : ""}</span></div>`);
        }
        if (!isEnd) {
            cells.push(`<div class="cell label" data-side="Avant">${orig ? `<span class="choice">${formatText(orig.text)}</span>` : "<span class=\"muted\">n'existait pas</span>"}</div>`);
            if (!single) {
                cells.push(`<div class="cell label" data-side="Après">${rw ? `<span class="choice">${rw.text ? formatText(rw.text) : "<span class=\"bad\">libellé manquant</span>"}</span> ${lengthWarning(rw.text, "choice")}` : "<span class=\"bad\">possibilité supprimée</span>"}</div>`);
            }
        }
        const ids = single ? origIds : byNumKey(Object.fromEntries([...origIds, ...rwIds].map((id) => [id, 1])));
        for (const id of ids) {
            cells.push(outcomeCell("Avant", id, orig?.outcomes?.[id], orig?.outcomes?.[id] !== undefined ? (e.outcomeData?.[name]?.[id] || {}) : undefined));
            if (!single) {
                const exists = rw?.outcomes?.[id] !== undefined || rwData[id] !== undefined;
                const added = !isNew && !origIds.includes(id);
                const changed = !added && !isNew
                    && (rw?.outcomes?.[id] !== orig?.outcomes?.[id] || stableJson(rwData[id] || {}) !== stableJson(e.outcomeData?.[name]?.[id] || {}));
                cells.push(exists
                    ? outcomeCell("Après", id, rw?.outcomes?.[id], rwData[id], {
                        profile: profile.on, possibleCount, showAlways: true, checkLength: true,
                        icon: endIcons[id], added, changed, fightTexts: rw?.fights?.[id], timeGainText: rw?.timeGains?.[id], neighbours: e.neighbours,
                    })
                    : outcomeCell("Après", id));
            }
        }

        return `<section class="block possibility" id="p-${esc(name)}">
            <h3 class="p-title">${icon ? `<span class="o-icon">${esc(icon)}</span> ` : ""}${esc(title)}
                <code class="pname">${esc(name)}</code>${isNew ? " <span class=\"badge\">nouvelle possibilité</span>" : ""}${removed ? " <span class=\"badge bad\">supprimée</span>" : ""}</h3>
            <div class="pair ${single ? "single" : ""}">${cells.join("")}</div>
        </section>`;
    }

    function possibilityOrder(e) {
        const names = [];
        const add = (n) => { if (n !== "end" && !names.includes(n)) names.push(n); };
        Object.keys(e.original?.possibilities || {}).forEach(add);
        Object.keys(e.rewrite?.possibilities || {}).forEach(add);
        Object.keys(e.rewrite?.data?.possibilities || {}).forEach(add);
        const hasEnd = [e.original?.possibilities, e.rewrite?.possibilities, e.rewrite?.data?.possibilities].some((p) => p && "end" in p);
        return hasEnd ? [...names, "end"] : names;
    }

    function renderEvent(e) {
        const s = stats(e), st = status(e);
        const order = possibilityOrder(e);
        const nav = order.map((n) => `<a href="#${esc(e.id)}" data-scroll="p-${esc(n)}">${esc(n === "end" ? "sans réponse" : n)}</a>`).join("");
        const banner = { added: `<p class="banner">Cet event n'existe pas sur <code>${esc(DATA.base)}</code> : tout est nouveau.</p>`,
            removed: `<p class="banner">Cet event n'existe plus sur <code>${esc(DATA.head)}</code> : seule la version de <code>${esc(DATA.base)}</code> est affichée.</p>`,
            same: "<p class=\"banner\">Cet event est identique sur les deux branches.</p>" }[e.diff] || "";
        const head = s.after === null
            ? plural(s.orig, "issue")
            : `${s.orig} → ${s.after} issues · ${s.conditional} conditionnelles (${pct(s.conditional, s.after)} %)`;
        const origin = `${DATA.base} → ${DATA.head}`;
        return `<div class="page">
            <div class="event-head">
                <h1>Event ${esc(e.id)} · ${esc(e.place)}${reviewMark(e)}</h1>
                <p class="muted"><span class="dot ${st.cls}"></span>${esc(st.text)} · ${esc(head)} · ${esc(origin)}</p>
            </div>
            ${renderAppearance(e)}
            ${banner}
            ${renderContext(e)}
            ${renderIntro(e)}
            <nav class="jump">Possibilités : ${nav}</nav>
            ${order.map((n, i) => renderPossibility(e, n, i)).join("")}
        </div>`;
    }

    function currentId() {
        const id = decodeURIComponent(location.hash.slice(1));
        if (byId[id]) return id;
        return (EVENTS.find((e) => e.rewrite) || EVENTS[0])?.id;
    }

    // Keep the user's open/closed choice for each fold across re-renders.
    const openFolds = new Set();
    content.addEventListener("toggle", (ev) => {
        const key = ev.target.querySelector(":scope > summary .fold-title")?.textContent;
        if (key) ev.target.open ? openFolds.add(key) : openFolds.delete(key);
    }, true);

    function render() {
        if (!DATA) {
            renderList(null);
            return;
        }
        const id = currentId();
        renderList(id);
        content.innerHTML = id ? renderEvent(byId[id])
            : "<div class=\"page\"><p>Aucune différence entre ces deux branches. Cochez « Inclure les events identiques » pour tout afficher.</p></div>";
        content.querySelectorAll("details.fold").forEach((d) => {
            const key = d.querySelector(":scope > summary .fold-title")?.textContent;
            if (openFolds.has(key)) d.open = true;
        });
        document.title = id ? `Crownicles — Event ${id} ${byId[id].place}` : "Crownicles — Réécriture des big events";
    }

    const rerender = () => {
        const scroll = content.scrollTop;
        render();
        content.scrollTop = scroll;
    };

    content.addEventListener("click", (ev) => {
        const link = ev.target.closest("[data-scroll]");
        if (!link) return;
        ev.preventDefault();
        document.getElementById(link.dataset.scroll)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    window.addEventListener("hashchange", () => {
        openFolds.clear();
        render();
        content.scrollTop = 0;
    });

    // --- source: two GitHub branches ---------------------------------------------------

    const SOURCE_KEY = "eventRewrites.github";
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(SOURCE_KEY) || "{}");
    } catch {
        // ignore a corrupted saved source
    }
    let loadToken = 0;
    let branchesLoaded = false;
    const ghStatus = (html) => { $("ghStatus").innerHTML = html; };
    const showMessage = (html) => { content.innerHTML = `<div class="page">${html}</div>`; };

    async function loadBranchList() {
        if (branchesLoaded) return;
        branchesLoaded = true;
        try {
            const names = await GH.listBranches();
            $("ghBranches").innerHTML = names.map((n) => `<option value="${esc(n)}"></option>`).join("");
        } catch (err) {
            branchesLoaded = false;
            ghStatus(`<span class="bad">${esc(err.message)}</span>`);
        }
    }

    function showIntro() {
        loadBranchList();
        if (!DATA) {
            render();
            showMessage("<h1>Comparer deux branches</h1><p>Choisissez la branche « Avant » et la branche « Après » dans la colonne de gauche, puis cliquez sur <b>Comparer</b>. Seuls les events qui diffèrent sont affichés.</p>");
        }
    }

    async function compareBranches() {
        const base = $("ghBase").value.trim(), head = $("ghHead").value.trim(), all = $("ghAll").checked;
        if (!base || !head) {
            ghStatus("<span class=\"bad\">Choisissez les deux branches.</span>");
            return;
        }
        localStorage.setItem(SOURCE_KEY, JSON.stringify({ base, head, all }));
        const params = new URLSearchParams({ base, head });
        if (all) params.set("all", "1");
        history.replaceState(null, "", `${location.pathname}?${params}${location.hash}`);

        const token = ++loadToken;
        const progress = (text) => { if (token === loadToken) ghStatus(esc(text)); };
        $("ghLoad").disabled = true;
        try {
            const data = await GH.loadComparison({ base, head, all, onProgress: progress });
            if (token !== loadToken) return;
            setData(data);
            openFolds.clear();
            render();
            content.scrollTop = 0;
            const shown = plural(data.events.length, "event affiché", "events affichés");
            progress(`${shown}. Chargement des voisins…`);
            GH.loadPlaces(data, progress)
                .then(() => {
                    fillProfileOptions();
                    progress(`${shown}.`);
                })
                .catch((err) => {
                    data.events.forEach((e) => { if (e.neighbours === null) e.neighbours = []; });
                    if (token === loadToken) ghStatus(`${esc(shown)} <span class="warn">Voisins indisponibles : ${esc(err.message)}</span>`);
                })
                .finally(() => { if (token === loadToken) rerender(); });
        } catch (err) {
            if (token === loadToken) ghStatus(`<span class="bad">${esc(err.message)}</span>`);
        } finally {
            if (token === loadToken) $("ghLoad").disabled = false;
        }
    }

    setupProfile();
    const params = new URLSearchParams(location.search);
    $("ghBase").value = params.get("base") || saved.base || "develop";
    $("ghHead").value = params.get("head") || saved.head || "";
    $("ghAll").checked = params.has("base") ? params.get("all") === "1" : !!saved.all;
    $("ghForm").addEventListener("submit", (ev) => {
        ev.preventDefault();
        compareBranches();
    });
    showIntro();
    if (params.get("base") && params.get("head")) compareBranches();
})();
