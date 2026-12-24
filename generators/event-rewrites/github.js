// Builds the data of the page by comparing two branches of Crownicles on GitHub: "Avant" is the base branch, "Après"
// the compared one. A comparison costs three API calls (rate limited to 60 per hour): the merge base and the list of
// files of each side. The files come from raw.githubusercontent.com, which does not count.
window.EventRewritesGithub = (() => {
    const REPO = "Crownicles/Crownicles";
    const API = `https://api.github.com/repos/${REPO}`;
    const AT_ONCE = 16;
    // The events the owner reviewed; an old branch does not have it
    const REVIEWED = ".github/skills/write-event-texts/reviewed.json";

    const isSha = (ref) => /^[0-9a-f]{40}$/.test(ref);
    const encodePath = (path) => path.split("/").map(encodeURIComponent).join("/");
    const raw = (ref, path) => `https://raw.githubusercontent.com/${REPO}/${isSha(ref) ? ref : `refs/heads/${encodePath(ref)}`}/${encodePath(path)}`;
    const stableJson = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));

    async function request(url, label) {
        const r = await fetch(url);
        if (r.ok) return r;
        if ((r.status === 403 || r.status === 429) && r.headers.get("X-RateLimit-Remaining") === "0") {
            const reset = new Date(1000 * Number(r.headers.get("X-RateLimit-Reset")));
            throw new Error(`GitHub limite le nombre de lectures. Réessaie après ${reset.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.`);
        }
        throw new Error(r.status === 404 ? `${label} : introuvable sur GitHub.` : `${label} : GitHub ne répond pas (erreur ${r.status}).`);
    }

    // What was read is kept while the page is open: including the unchanged events or going back to a branch is quick.
    const read = new Map();

    function getJson(url, label) {
        if (!read.has(url)) {
            const promise = request(url, label).then((r) => r.json());
            read.set(url, promise);
            promise.catch(() => read.delete(url));
        }
        return read.get(url);
    }

    // The files of a ref, as { path: sha }
    async function listFiles(ref, label) {
        const { tree } = await getJson(`${API}/git/trees/${encodeURIComponent(ref)}?recursive=1`, label);
        return Object.fromEntries(tree.filter((f) => f.type === "blob").map((f) => [f.path, f.sha]));
    }

    // The JSON files of a folder, as { name without extension: sha }
    function jsonFiles(files, folder) {
        return Object.fromEntries(Object.entries(files)
            .filter(([path]) => path.startsWith(`${folder}/`) && path.endsWith(".json") && !path.slice(folder.length + 1).includes("/"))
            .map(([path, sha]) => [path.slice(folder.length + 1, -5), sha]));
    }

    async function pool(items, fn, onStep) {
        const results = new Array(items.length);
        let next = 0, done = 0;
        async function work() {
            while (next < items.length) {
                const index = next++;
                results[index] = await fn(items[index]);
                onStep?.(++done, items.length);
            }
        }
        await Promise.all(Array.from({ length: Math.min(AT_ONCE, items.length) }, work));
        return results;
    }

    // Reads a block of CrowniclesIcons.ts, such as `events: { 1: { name: "🪓", end: { 0: "🕑" } } }`, without evaluating it.
    function parseIcons(ts, name) {
        let from = 0;
        for (;;) {
            const at = ts.indexOf(`${name}: {`, from);
            if (at < 0) return {};
            from = at + 1;
            const start = ts.indexOf("{", at);
            let depth = 0, inString = false, end = -1;
            for (let i = start; i < ts.length; i++) {
                const c = ts[i];
                if (inString) {
                    if (c === "\\") i++;
                    else if (c === "\"") inString = false;
                } else if (c === "\"") inString = true;
                else if (c === "{") depth++;
                else if (c === "}" && --depth === 0) {
                    end = i;
                    break;
                }
            }
            if (end < 0) return {};
            const json = ts.slice(start, end + 1)
                .replace(/^\s*\/\/.*$/gm, "")
                .replace(/([{,]\s*)([A-Za-z_$][\w$]*|\d+)\s*:/g, "$1\"$2\":")
                .replace(/,(\s*[}\]])/g, "$1");
            try {
                return JSON.parse(json);
            } catch {
                // the type of the block, not its icons: try the next one
            }
        }
    }

    function langNames(commands, models) {
        const names = { inns: {}, meals: {}, rooms: {}, shops: {}, services: {}, mapTypes: {} };
        const city = commands?.report?.city;
        if (city) {
            names.inns = city.inns?.names || names.inns;
            names.meals = city.inns?.meals || names.meals;
            names.rooms = city.inns?.rooms || names.rooms;
            names.shops = Object.fromEntries(Object.entries(city.shops || {}).map(([k, v]) => [k, v?.label || k]));
            for (const [key, value] of Object.entries(city)) {
                if (value && typeof value === "object" && (value.menuLabel || value.serviceTitle)) names.services[key] = value.menuLabel || value.serviceTitle;
            }
        }
        for (const [k, v] of Object.entries(models?.map_types || {})) {
            if (v?.name) names.mapTypes[k] = v.name;
        }
        if (models?.materials) names.materials = models.materials;
        if (models?.petTags) names.petTags = models.petTags;
        names.effects = models?.alterations?.names || {};
        names.foods = models?.foods || {};
        names.monsters = Object.fromEntries(Object.entries(models?.monsters || {}).map(([k, v]) => [k, v?.name || k]));
        names.quests = Object.fromEntries(Object.entries(commands?.missions?.quests?.list || {}).map(([k, v]) => [k, v?.name || k]));
        return names;
    }

    const byEventId = (a, b) => (Number(a) - Number(b)) || a.localeCompare(b);

    // Like a pull request, "Avant" is the point where the compared branch left the base branch, so that changes
    // made on the base branch since then don't show up as reverted by the compared branch.
    // The second page of the answer leaves out the list of changed files, which weighs a lot.
    async function mergeBase(base, head) {
        const json = await getJson(`${API}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}?per_page=1&page=2`,
            `Branche « ${base} » ou « ${head} »`);
        return { sha: json.merge_base_commit.sha, behind: json.behind_by || 0, ahead: json.ahead_by || 0 };
    }

    // Names of the map attributes an event can be tied to instead of a map (Lib/src/constants/MapConstants.ts)
    const ATTRIBUTE_PLACES = { continent1: "Partout sur le continent", pve_island_entry: "Ponton de l'île des combats" };

    /**
     * Loads both branches and returns { base, head, events, names, classes, ... }.
     * Only events whose texts or mechanics differ are kept, unless `all` is set.
     */
    async function loadComparison({ base, head, all = false, onProgress = () => {} }) {
        onProgress("Recherche du point de divergence…");
        const fork = await mergeBase(base, head);
        const baseRef = fork.sha;
        onProgress("Lecture de la liste des events…");
        const [baseFiles, headFiles] = await Promise.all([listFiles(baseRef, `Branche « ${base} »`), listFiles(head, `Branche « ${head} »`)]);
        const baseDir = jsonFiles(baseFiles, "Core/resources/events"), headDir = jsonFiles(headFiles, "Core/resources/events");

        onProgress("Lecture des textes…");
        const optional = (p) => p.catch(() => null);
        const [baseLang, headLang, models, commands, iconsTs, reviewed] = await Promise.all([
            getJson(raw(baseRef, "Lang/fr/events.json"), `Textes de ${base}`),
            getJson(raw(head, "Lang/fr/events.json"), `Textes de ${head}`),
            optional(getJson(raw(head, "Lang/fr/models.json"), "Noms des lieux")),
            optional(getJson(raw(head, "Lang/fr/commands.json"), "Noms des villes")),
            optional(request(raw(head, "Lib/src/CrowniclesIcons.ts"), "Icônes").then((r) => r.text())),
            REVIEWED in headFiles ? optional(getJson(raw(head, REVIEWED), "Events relus")) : null,
        ]);
        const icons = Object.fromEntries(["events", "effects", "monsters", "foods"].map((name) => [name, parseIcons(iconsTs || "", name)]));

        const ids = [...new Set([...Object.keys(baseDir), ...Object.keys(headDir)])].sort(byEventId);
        const diffOf = (id) => {
            if (!baseDir[id]) return "added";
            if (!headDir[id]) return "removed";
            const sameText = JSON.stringify(baseLang[id] ?? null) === JSON.stringify(headLang[id] ?? null);
            return baseDir[id] === headDir[id] && sameText ? "same" : "modified";
        };
        const diffs = Object.fromEntries(ids.map((id) => [id, diffOf(id)]));
        let shown = all ? ids : ids.filter((id) => diffs[id] !== "same");

        // An unchanged file (same git sha) is fetched once and shared by both sides.
        const files = new Map();
        const want = (branch, id, sha) => {
            if (sha && !files.has(sha)) files.set(sha, { branch, id });
        };
        for (const id of shown) {
            want(baseRef, id, baseDir[id]);
            want(head, id, headDir[id]);
        }
        const fileList = [...files.entries()];
        const fetched = await pool(fileList, ([, f]) => getJson(raw(f.branch, `Core/resources/events/${f.id}.json`), `Event ${f.id}`),
            (done, total) => onProgress(`Lecture des events : ${done} sur ${total}`));
        const bySha = new Map(fileList.map(([sha], i) => [sha, fetched[i]]));

        // A file rewritten with the same content (key order, formatting) is not a change.
        for (const id of shown) {
            if (diffs[id] === "modified" && JSON.stringify(baseLang[id] ?? null) === JSON.stringify(headLang[id] ?? null)
                && stableJson(bySha.get(baseDir[id])) === stableJson(bySha.get(headDir[id]))) diffs[id] = "same";
        }
        if (!all) shown = shown.filter((id) => diffs[id] !== "same");

        onProgress("Lecture des lieux…");
        const cityFiles = await pool(Object.keys(jsonFiles(headFiles, "Core/resources/cities")), (name) => optional(getJson(raw(head, `Core/resources/cities/${name}.json`), `Ville ${name}`)));
        const cityByMap = {};
        for (const city of cityFiles.filter(Boolean)) {
            for (const mapId of city.maps || []) cityByMap[mapId] = city;
        }

        const events = shown.map((id) => {
            const baseRes = baseDir[id] ? bySha.get(baseDir[id]) : null;
            const headRes = headDir[id] ? bySha.get(headDir[id]) : null;
            const triggers = (headRes || baseRes)?.triggers || [];
            const mapId = triggers.find((t) => t.mapId !== undefined)?.mapId;
            const location = mapId !== undefined ? models?.map_locations?.[mapId] : null;
            const attributes = [...new Set(triggers.flatMap((t) => [].concat(t.mapAttributes || [])))];
            const original = baseLang[id] || {};
            return {
                id,
                diff: diffs[id],
                mapId: mapId ?? null,
                place: location?.name || (mapId !== undefined ? `Carte ${mapId}` : attributes.length ? attributes.map((attribute) => ATTRIBUTE_PLACES[attribute] || `Lieux « ${attribute} »`).join(", ") : triggers.length ? "N'importe où" : "Suite d'un autre event"),
                placeType: null,
                placeDescription: location?.description || "",
                neighbours: mapId !== undefined ? null : [],
                isCity: mapId !== undefined && !!cityByMap[mapId],
                city: mapId !== undefined ? cityByMap[mapId] || null : null,
                triggers,
                triggersBefore: baseRes?.triggers || [],
                original: baseRes
                    ? { text: original.text || "", introVariants: original.introVariants || {}, possibilities: original.possibilities || {} }
                    : { text: "", introVariants: {}, possibilities: {} },
                originalData: baseRes?.possibilities || {},
                rewrite: headRes ? {
                    text: headLang[id]?.text || "",
                    introVariants: headLang[id]?.introVariants || {},
                    possibilities: headLang[id]?.possibilities || {},
                    data: headRes,
                    icons: icons.events[id] || {},
                } : null,
                review: reviewed?.[id] ?? null,
            };
        });

        const classes = Object.fromEntries(Object.entries(models?.classes || {}).filter(([k]) => /^\d+$/.test(k)));
        // Pet names come from the male form ("24_male"); their rarity is filled in the background by loadPlaces
        const pets = {};
        for (const [key, name] of Object.entries(models?.pets || {})) {
            const match = key.match(/^(\d+)_male$/);
            if (match && match[1] !== "0") pets[match[1]] = { name };
        }
        return {
            base,
            head,
            fork,
            all,
            ids,
            // Whether each branch varies the health and the money of the outcomes
            varies: "Core/src/data/events/OutcomeVariation.ts" in headFiles,
            variedBefore: "Core/src/data/events/OutcomeVariation.ts" in baseFiles,
            counts: { total: ids.length, changed: ids.filter((id) => diffs[id] !== "same").length },
            pets,
            classes,
            names: langNames(commands, models),
            icons,
            locations: models?.map_locations || {},
            events,
        };
    }

    /** Fills place types, neighbours and pet rarities in the background. */
    async function loadPlaces(data) {
        const { head } = data;
        const petIds = Object.keys(data.pets);
        await pool(petIds, async (id) => {
            const pet = await getJson(raw(head, `Core/resources/pets/${id}.json`), `Familier ${id}`).catch(() => null);
            if (pet) {
                data.pets[id].rarity = pet.rarity;
                data.pets[id].tags = pet.tags || [];
            }
        });
        const typeOf = (mapId) => getJson(raw(head, `Core/resources/mapLocations/${mapId}.json`), `Lieu ${mapId}`).then((l) => l.type).catch(() => null);
        const placed = data.events.filter((e) => e.mapId !== null);
        const maps = new Set(placed.map((e) => e.mapId));
        const linkIds = Object.keys(jsonFiles(await listFiles(head, `Branche « ${head} »`), "Core/resources/mapLinks"));
        const allLinks = await pool(linkIds, async (id) => ({ id, ...await getJson(raw(head, `Core/resources/mapLinks/${id}.json`), `Trajet ${id}`).catch(() => null) }));
        data.linkEnds = Object.fromEntries(allLinks.map((l) => [l.id, l.endMap]));
        const links = allLinks.filter((l) => maps.has(l.startMap));
        const neighbourIds = [...new Set(links.map((l) => l.endMap))];
        await pool([...maps, ...neighbourIds], typeOf);
        for (const e of placed) {
            e.placeType = await typeOf(e.mapId);
            e.neighbours = await Promise.all(links.filter((l) => l.startMap === e.mapId).map(async (l) => ({
                mapId: l.endMap,
                name: data.locations[l.endMap]?.name || `Carte ${l.endMap}`,
                minutes: l.tripDuration,
                type: await typeOf(l.endMap),
            })));
            e.neighbours.sort((a, b) => a.minutes - b.minutes);
        }
    }

    return { loadComparison, loadPlaces };
})();
