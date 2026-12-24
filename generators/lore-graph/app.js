(() => {
    "use strict";

    const isProposal = new URLSearchParams(location.search).get("dataset") === "proposition" && Boolean(window.LORE_PROPOSAL);
    const DATA = isProposal ? window.LORE_PROPOSAL : window.LORE_DATA;
    const GAME = "https://github.com/Crownicles/Crownicles";
    const PROPOSAL_DOC = "documents/crownicles-lore-proposition.md";
    const TOOLS = "https://github.com/Crownicles/Tools/blob/master";
    // Branches named by the sources that have since been merged and deleted
    const MERGED_BRANCHES = { outcomerequirements: "develop" };

    const CATEGORIES = {
        royalty: { label: "Royauté et noblesse", color: "#C78A14", shape: "star" },
        npc: { label: "Autres personnages", color: "#4A8AE6", shape: "dot" },
        merchant: { label: "Marchands et artisans", color: "#35A36F", shape: "dot" },
        deity: { label: "Divinités", color: "#8F6FE8", shape: "diamond" },
        spirit: { label: "Esprits et fantômes", color: "#2FA5BC", shape: "dot" },
        legend: { label: "Légendes", color: "#E2733A", shape: "triangle" },
        monster: { label: "Monstres et boss", color: "#DB4B46", shape: "triangleDown" },
        pet: { label: "Familiers", color: "#E06BA8", shape: "dot" },
        faction: { label: "Groupes", color: "#1F8F8F", shape: "hexagon" },
        reference: { label: "Références", color: "#8E8E96", shape: "dot" },
        meta: { label: "Équipe et joueurs réels", color: "#A07A5C", shape: "dot" },
        place: { label: "Lieux", color: "#7486A0", shape: "square" },
    };
    const RELATION_GROUPS = [
        { label: "Proches", color: "--green", types: { family: "Famille", love: "Amour", ally: "Alliés", mentor: "Mentor" } },
        { label: "Opposés", color: "--red", types: { enemy: "Ennemis", rival: "Rivaux" } },
        { label: "Pouvoir et service", color: "--gold", types: { rules: "Règne sur", serves: "Sert", employs: "Emploie", member: "Membre de", worships: "Vénère" } },
        { label: "Autres", color: "--muted", types: { created: "A créé", trades: "Commerce", knows: "Connaît", located: "Se trouve à", other: "Divers" } },
    ];
    const RELATIONS = Object.fromEntries(RELATION_GROUPS.flatMap(({ color, types }) =>
        Object.entries(types).map(([type, label]) => [type, { label, color }])));
    const UNDIRECTED = new Set(["family", "ally", "enemy", "rival", "love", "knows", "trades"]);

    const $ = (id) => document.getElementById(id);
    const esc = Tools.escape;
    const normalize = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const plural = (n, word) => `${n.toLocaleString("fr-FR")} ${word}${n > 1 ? "s" : ""}`;
    const byName = (a, b) => a.name.localeCompare(b.name, "fr");
    const cssColor = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

    // ---------- Data ----------

    const entities = new Map();
    for (const c of DATA.characters) entities.set(c.id, { ...c, category: CATEGORIES[c.category] ? c.category : "npc" });
    for (const p of DATA.places) entities.set(p.id, { ...p, category: "place", named: true });
    entities.set("player", {
        id: "player", name: "Le joueur", category: "npc", named: true, role: "L'aventurier incarné par le joueur",
        description: "Ses liens montrent qui il croise, sert, affronte ou fait payer.",
    });

    const relations = DATA.relations
        .filter((r) => entities.has(r.from) && entities.has(r.to))
        .map((r, i) => ({ ...r, id: `e${i}`, type: RELATIONS[r.type] ? r.type : "other" }));
    const relationLabel = (r) => r.label || RELATIONS[r.type].label;

    for (const e of entities.values()) {
        e.links = [];
        e.searchName = normalize(e.name);
        e.searchText = normalize([e.name, ...(e.aliases || []), e.role, e.description].join(" "));
    }
    for (const r of relations) {
        entities.get(r.from).links.push({ other: r.to, rel: r, outgoing: true });
        entities.get(r.to).links.push({ other: r.from, rel: r, outgoing: false });
    }
    const byLinks = (a, b) => b.links.length - a.links.length || byName(a, b);
    const isCharacter = (e) => e.category !== "place" && e.id !== "player";

    // Named characters with no link to another character: threads left for new quests
    const orphans = [...entities.values()].filter((e) =>
        isCharacter(e) && e.named !== false && !["meta", "reference"].includes(e.category)
        && !e.links.some(({ other }) => isCharacter(entities.get(other)))).sort(byName);

    const state = {
        categories: new Set(Object.keys(CATEGORIES).filter((k) => k !== "meta")),
        relationTypes: new Set(Object.keys(RELATIONS)),
        selected: null,
        // Entry whose surroundings are shown alone
        focus: null,
        tab: "visible",
        visible: new Set(),
    };

    const linksShown = (e) => e.links.filter(({ rel }) => state.relationTypes.has(rel.type));

    function isAllowed(e) {
        if (e.id === "player") return $("showPlayer").checked;
        return state.categories.has(e.category) && (e.named !== false || $("showUnnamed").checked);
    }

    function surroundings(id, depth) {
        const seen = new Set([id]);
        let frontier = [id];
        for (let d = 0; d < depth; d++) {
            frontier = frontier.flatMap((n) => linksShown(entities.get(n)).map(({ other }) => other)).filter((other) => {
                if (seen.has(other) || !isAllowed(entities.get(other))) return false;
                seen.add(other);
                return true;
            });
        }
        return seen;
    }

    function computeVisible() {
        const visible = state.focus
            ? surroundings(state.focus, Number($("focusDepth").value))
            : new Set([...entities.values()].filter((e) => isAllowed(e)
                && ($("showIsolated").checked || linksShown(e).some(({ other }) => isAllowed(entities.get(other))))).map((e) => e.id));
        // An entry opened from the list or from a sheet is always shown, even when a filter hides it
        if (state.selected && !visible.has(state.selected)) {
            surroundings(state.selected, 1).forEach((id) => visible.add(id));
        }
        return visible;
    }

    // ---------- Graph ----------

    function createGraph() {
        const nodes = new vis.DataSet([...entities.values()].map((e) => ({
            id: e.id,
            shape: e.id === "player" ? "star" : CATEGORIES[e.category].shape,
            title: e.role ? `${e.name} : ${e.role}` : e.name,
        })));
        // Links to the player and to places are many and weak: they must not pull the layout together
        const isWeak = (r) => r.type === "located" || r.from === "player" || r.to === "player";
        const edges = new vis.DataSet(relations.map((r) => ({
            id: r.id, from: r.from, to: r.to,
            arrows: UNDIRECTED.has(r.type) ? "" : { to: { scaleFactor: 0.5 } },
            dashes: r.type === "located" ? [4, 6] : false,
            length: isWeak(r) ? 220 : undefined,
        })));
        const network = new vis.Network($("graph"), { nodes, edges }, {
            // The same drawing at every visit
            layout: { randomSeed: 7, improvedLayout: false },
            physics: {
                solver: "forceAtlas2Based",
                forceAtlas2Based: { gravitationalConstant: -140, centralGravity: 0.02, springLength: 140, springConstant: 0.04, avoidOverlap: 1 },
                stabilization: { iterations: 800, updateInterval: 40 },
                minVelocity: 0.75,
            },
            interaction: { hover: true, tooltipDelay: 150, selectConnectedEdges: false, hoverConnectedEdges: false },
            nodes: { borderWidth: 2, borderWidthSelected: 2, chosen: false },
            edges: { smooth: false, chosen: false },
        });

        // The size when close, and the least it takes on screen when zooming out
        const weight = (e) => Math.sqrt(e.id === "player" ? 40 : e.links.length);
        const nodeSize = (e, scale) => Math.max(8 + weight(e) * 3.2, (3.6 + weight(e) * 0.9) / scale);
        const zoomStep = () => Math.round(Math.log(network.getScale()) / Math.log(1.2));
        const calm = matchMedia("(prefers-reduced-motion: reduce)");
        const animation = () => calm.matches ? false : { duration: 450 };
        let ready = false;
        let paintedStep = null;
        let colors = {};
        let nodeSizes = new Map();
        // Names drawn on screen, so that a click on one selects its entry
        let names = [];

        /** The selected entry and its links, the rest being dimmed. Its surroundings alone are never dimmed. */
        const nearSelected = () => state.selected && state.selected !== state.focus ? surroundings(state.selected, 1) : null;
        const isLit = (r) => state.selected && (r.from === state.selected || r.to === state.selected);

        /** Colours, sizes and visibility. Sizes depend on the zoom: nodes and links stay readable from afar. */
        function paint() {
            const scale = network.getScale();
            paintedStep = zoomStep();
            const css = Object.fromEntries(["--ink", "--muted", "--wash", "--paper", "--green", "--red", "--gold"].map((name) => [name, cssColor(name)]));
            colors = { ...css, font: cssColor("--font") };
            const near = nearSelected();
            nodeSizes = new Map();
            nodes.update([...entities.values()].map((e) => {
                const color = e.id === "player" ? css["--ink"] : CATEGORIES[e.category].color;
                const size = nodeSize(e, scale);
                nodeSizes.set(e.id, size);
                return {
                    id: e.id,
                    hidden: !state.visible.has(e.id),
                    size,
                    // A role without a proper name is hollow
                    color: { background: e.named === false ? css["--wash"] : color, border: e.id === state.selected ? css["--ink"] : color },
                    // Already in screen pixels, unlike the sizes
                    borderWidth: e.id === state.selected ? 3 : 1.8,
                    opacity: !near || near.has(e.id) ? 1 : 0.15,
                };
            }));
            edges.update(relations.map((r) => {
                const lit = isLit(r);
                return {
                    id: r.id,
                    hidden: !(state.visible.has(r.from) && state.visible.has(r.to) && state.relationTypes.has(r.type)),
                    color: { color: css[RELATIONS[r.type].color], opacity: lit ? 1 : near ? 0.06 : isWeak(r) ? 0.3 : 0.6 },
                    width: (lit ? 2 : isWeak(r) ? 0.8 : 1.2) / Math.min(scale, 1),
                };
            }));
        }

        /** Names, at the same size whatever the zoom, the most linked first, never one over another nor over another node. */
        function drawNames(ctx) {
            const scale = network.getScale();
            const taken = [];
            names = [];
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.lineJoin = "round";
            ctx.strokeStyle = colors["--wash"];
            ctx.lineWidth = 4 / scale;
            const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
            const write = (text, x, y, size, weight, color, { onLink = false, obstacles = [] } = {}) => {
                ctx.font = `${weight} ${size / scale}px ${colors.font}`;
                const width = ctx.measureText(text).width * scale + 8;
                const box = { left: x * scale - width / 2, right: x * scale + width / 2, top: y * scale - size * 0.65, bottom: y * scale + size * 0.65 };
                if (taken.some((t) => overlaps(box, t)) || obstacles.some((o) => overlaps(box, o))) return null;
                taken.push(box);
                if (onLink) {
                    ctx.fillStyle = colors["--wash"];
                    ctx.fillRect(box.left / scale, box.top / scale, width / scale, size * 1.3 / scale);
                }
                ctx.strokeText(text, x, y);
                ctx.fillStyle = color;
                ctx.fillText(text, x, y);
                return box;
            };
            const positions = network.getPositions([...state.visible]);
            const shown = [...(nearSelected() || state.visible)].filter((id) => state.visible.has(id)).map((id) => entities.get(id))
                .sort((a, b) => (b.id === state.selected) - (a.id === state.selected) || byLinks(a, b));
            const obstacles = shown.map((e) => {
                const [x, y, radius] = [positions[e.id].x * scale, positions[e.id].y * scale, nodeSizes.get(e.id) * scale * 0.8];
                return { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius };
            });
            for (const e of shown) {
                const strong = e.id === state.selected || e.links.length > 9;
                const size = strong ? 13.5 : 12;
                const { x, y } = positions[e.id];
                const box = write(e.name, x, y + nodeSizes.get(e.id) + (size * 0.65 + 4) / scale, size, strong ? 650 : 500, colors["--ink"], { obstacles: strong ? [] : obstacles });
                if (box) names.push({ id: e.id, box });
            }
            const written = relations.filter((r) => state.selected ? isLit(r) : $("showEdgeLabels").checked);
            for (const r of written) {
                if (!state.relationTypes.has(r.type) || !positions[r.from] || !positions[r.to]) continue;
                const [a, b] = [positions[r.from], positions[r.to]];
                const text = relationLabel(r);
                write(text.length > 38 ? `${text.slice(0, 37).trimEnd()}…` : text, (a.x + b.x) / 2, (a.y + b.y) / 2, 11, 500, colors["--muted"], { onLink: true, obstacles });
            }
        }

        /** The entry under the pointer: its name, or the closest node within a finger's reach. */
        function pick({ canvas }) {
            const scale = network.getScale();
            const [x, y] = [canvas.x * scale, canvas.y * scale];
            const positions = network.getPositions([...state.visible]);
            let best = null;
            let bestDistance = 14;
            for (const [id, position] of Object.entries(positions)) {
                const distance = Math.hypot(position.x * scale - x, position.y * scale - y) - nodeSizes.get(id) * scale;
                if (distance < bestDistance) {
                    best = id;
                    bestDistance = distance;
                }
            }
            if (bestDistance <= 0) return best;
            return names.find(({ box }) => x > box.left && x < box.right && y > box.top && y < box.bottom)?.id ?? best;
        }

        /** Brings the selected entry and its links into view, or else everything, with room for the names. */
        function frame(animated = true) {
            if (!ready) return;
            const ids = state.selected && !state.focus ? [...surroundings(state.selected, 1)] : [...state.visible];
            const positions = Object.values(network.getPositions(ids));
            if (!positions.length) return;
            const [xs, ys] = [positions.map((p) => p.x), positions.map((p) => p.y)];
            const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
            const { clientWidth, clientHeight } = $("graph");
            // The surroundings leave room for the bar above them
            const above = state.focus ? $("focus").offsetHeight : 0;
            const scale = Math.min(1.1, (clientWidth - Math.min(110, clientWidth * 0.18)) / (right - left || 1), (clientHeight - 90 - above) / (bottom - top || 1));
            network.moveTo({ position: { x: (left + right) / 2, y: (top + bottom - above / scale) / 2 }, scale, animation: animated && animation() });
        }

        network.on("afterDrawing", (ctx) => {
            if (!ready) return;
            drawNames(ctx);
            if (zoomStep() !== paintedStep) requestAnimationFrame(() => zoomStep() !== paintedStep && paint());
        });
        network.on("click", ({ pointer }) => select(pick(pointer), { fromGraph: true }));
        network.on("doubleClick", ({ pointer }) => {
            const id = pick(pointer);
            if (id) isolate(id);
        });
        network.on("hoverNode", () => { $("graph").style.cursor = "pointer"; });
        network.on("blurNode", () => { $("graph").style.cursor = ""; });
        network.on("stabilizationProgress", ({ iterations, total }) => {
            Tools.message($("message"), `Mise en place du graphe : ${Math.round(100 * iterations / total)} %`, "loading");
        });
        network.once("stabilizationIterationsDone", () => {
            // A still layout is easier to read; "Laisser le graphe bouger" starts it again
            network.setOptions({ physics: { enabled: $("physics").checked } });
            Tools.message($("message"), "");
            ready = true;
            frame(false);
            paint();
        });

        return {
            paint,
            frame,
            redraw: () => network.redraw(),
            zoom: (factor) => network.moveTo({ scale: network.getScale() * factor, animation: animation() }),
            move: (enabled) => network.setOptions({ physics: { enabled } }),
            image(done) {
                const canvas = $("graph").querySelector("canvas");
                const out = document.createElement("canvas");
                out.width = canvas.width;
                out.height = canvas.height;
                const ctx = out.getContext("2d");
                ctx.fillStyle = colors["--wash"];
                ctx.fillRect(0, 0, out.width, out.height);
                ctx.drawImage(canvas, 0, 0);
                out.toBlob(done);
            },
        };
    }

    // ---------- Side panel ----------

    const mark = (e) => `<span class="mark mark--${CATEGORIES[e.category].shape}" style="--mark:${CATEGORIES[e.category].color}" aria-hidden="true"></span>`;

    function row(e, note, end = "") {
        return `<li><button type="button" class="row" data-goto="${esc(e.id)}">${mark(e)}
            <span class="row__text"><b>${esc(e.name)}</b>${note ? `<small>${esc(note)}</small>` : ""}</span>
            ${end ? `<span class="row__end">${end}</span>` : ""}</button></li>`;
    }

    function renderList() {
        const query = normalize($("search").value.trim());
        let found;
        let note;
        let empty;
        if (query) {
            const rank = (e) => e.searchName === query ? 0 : e.searchName.startsWith(query) ? 1 : e.searchName.includes(query) ? 2 : 3;
            found = [...entities.values()].filter((e) => e.searchText.includes(query)).sort((a, b) => rank(a) - rank(b) || byLinks(a, b));
            note = found.length ? `${plural(found.length, "résultat")}, y compris hors du graphe` : "";
            empty = "Aucun personnage ni lieu ne correspond à cette recherche.";
        }
        else if (state.tab === "orphans") {
            found = orphans;
            note = found.length ? "Ils ont un nom, mais aucun lien avec un autre personnage : de bons départs pour une quête." : "";
            empty = "Tous les personnages nommés ont un lien avec un autre.";
        }
        else {
            found = [...state.visible].map((id) => entities.get(id)).sort(byLinks);
            const characters = found.filter(isCharacter).length;
            const places = found.filter((e) => e.category === "place").length;
            const links = relations.filter((r) => state.relationTypes.has(r.type) && state.visible.has(r.from) && state.visible.has(r.to)).length;
            note = found.length ? `${plural(characters, "personnage")}, ${plural(places, "lieu").replace("lieus", "lieux")} et ${plural(links, "lien")}.${found.some((e) => e.named === false) ? " Une forme vide est un rôle sans nom propre." : ""}` : "";
            empty = "Tout est masqué. Rallume une catégorie ou une relation.";
        }
        $("tabs").hidden = Boolean(query);
        $("listNote").textContent = note;
        $("listNote").hidden = !note;
        $("list").innerHTML = found.map((e) => row(e, e.role, e.links.length ? plural(e.links.length, "lien") : "")).join("");
        $("listEmpty").textContent = empty;
        $("listEmpty").hidden = found.length > 0;
    }

    function sourceLink(source) {
        const [path, key] = String(source).split(/:(.*)/s);
        if (!key) return path === PROPOSAL_DOC ? `<a href="${TOOLS}/${PROPOSAL_DOC}" target="_blank" rel="noopener">Document de la proposition</a>` : `<span>${esc(source)}</span>`;
        // "branch/file:key" points to another ref than the extracted commit
        const [, branch, file] = path.match(/^(?:(.+)\/)?([^/]+)$/);
        const ref = branch ? MERGED_BRANCHES[branch] || branch : DATA.commit;
        return `<a href="${GAME}/blob/${encodeURIComponent(ref)}/Lang/fr/${encodeURIComponent(file)}.json" target="_blank" rel="noopener">${esc(file)}:${esc(key)}</a>`;
    }

    function renderSheet(e) {
        const relatedNames = new Set(e.links.flatMap(({ other }) => [entities.get(other).name, ...(entities.get(other).aliases || [])]).map(normalize));
        const otherPlaces = (e.locations || []).filter((l) => !relatedNames.has(normalize(l)));
        const linkList = (title, links) => links.length ? `<h3>${title}</h3><ul>${links
            .sort((a, b) => a.rel.type.localeCompare(b.rel.type) || byName(entities.get(a.other), entities.get(b.other)))
            .map(({ other, rel }) => row(entities.get(other), relationLabel(rel), relationLabel(rel) === RELATIONS[rel.type].label ? "" : RELATIONS[rel.type].label)).join("")}</ul>` : "";
        const list = (values, render) => (values || []).map(render).join("");
        $("sheet").innerHTML = `
            <div class="sheet-actions">
                <button type="button" class="tool-button tool-button--secondary tool-button--small" data-close>Retour à la liste</button>
                ${e.links.length ? "<button type=\"button\" class=\"tool-button tool-button--small\" data-isolate>Isoler ses liens</button>" : ""}
            </div>
            <h2>${esc(e.name)}</h2>
            <div class="badges">
                ${e.id === "player" ? "" : `<span class="tool-badge">${mark(e)}${CATEGORIES[e.category].label}</span>`}
                ${e.named === false ? "<span class=\"tool-badge\">Rôle sans nom propre</span>" : ""}
                ${e.stub ? "<span class=\"tool-badge tool-badge--gold\">Fiche incomplète</span>" : ""}
            </div>
            ${e.role ? `<p class="text"><b>${esc(e.role)}</b></p>` : ""}
            ${e.description ? `<p class="text">${esc(e.description)}</p>` : ""}
            ${e.aliases?.length ? `<p class="text text--muted">Aussi appelé : ${e.aliases.map(esc).join(", ")}</p>` : ""}
            ${list(e.quotes, (q) => `<blockquote>${esc(q)}</blockquote>`)}
            ${otherPlaces.length ? `<p class="text text--muted">Aussi vu à : ${otherPlaces.map(esc).join(", ")}</p>` : ""}
            ${e.links.length ? "" : "<p class=\"text text--muted\">Aucun lien connu.</p>"}
            ${linkList("Ses liens", e.links.filter((l) => l.outgoing))}
            ${linkList("Liens venus des autres", e.links.filter((l) => !l.outgoing))}
            ${e.sources?.length ? `<details class="tool-details"><summary>${plural(e.sources.length, "source")}</summary><div class="sources">${e.sources.map(sourceLink).join("")}</div></details>` : ""}`;
    }

    // ---------- Actions ----------

    /** After any change of filter, focus or selection. */
    function refresh() {
        state.visible = computeVisible();
        graph?.paint();
        renderList();
        $("focus").hidden = !state.focus;
        $("focusName").textContent = state.focus ? `Autour de : ${entities.get(state.focus).name}` : "";
    }

    let listScroll = 0;
    function select(id, { fromGraph = false } = {}) {
        if (id === state.selected) return;
        if (!state.selected) listScroll = $("side").scrollTop;
        state.selected = id;
        history.replaceState(null, "", id ? `#${encodeURIComponent(id)}` : location.pathname + location.search);
        // Leaving the surroundings when following a link out of them
        if (id && state.focus && !surroundings(state.focus, Number($("focusDepth").value)).has(id)) state.focus = null;
        refresh();
        $("sheet").hidden = !id;
        $("browse").hidden = Boolean(id);
        if (id) renderSheet(entities.get(id));
        $("side").scrollTop = id ? 0 : listScroll;
        // On a phone the panel is under the graph, and the nodes seen from afar are packed
        const isStacked = getComputedStyle($("side")).overflowY === "visible";
        if (fromGraph) {
            if (id && isStacked) graph.frame();
            return;
        }
        $(id ? "sheet" : "side").focus({ preventScroll: true });
        graph?.frame();
        if (id && isStacked) $("stage").scrollIntoView();
    }

    function isolate(id) {
        state.focus = id;
        refresh();
        graph?.frame();
    }

    /** A row of on/off buttons kept in a Set, and the button that switches them all. */
    function bindToggles(container, attribute, set, all) {
        const buttons = [...container.querySelectorAll(`[${attribute}]`)];
        const show = () => {
            buttons.forEach((b) => b.setAttribute("aria-pressed", set.has(b.getAttribute(attribute))));
            all.textContent = buttons.every((b) => set.has(b.getAttribute(attribute))) ? "Tout masquer" : "Tout afficher";
        };
        const change = (keys, on) => {
            keys.forEach((key) => on ? set.add(key) : set.delete(key));
            show();
            refresh();
        };
        buttons.forEach((b) => b.addEventListener("click", () => {
            const key = b.getAttribute(attribute);
            change([key], !set.has(key));
        }));
        all.addEventListener("click", () => {
            const keys = buttons.map((b) => b.getAttribute(attribute));
            change(keys, !keys.every((key) => set.has(key)));
        });
        show();
    }

    function buildFilters() {
        const count = (values) => values.reduce((counts, value) => counts.set(value, (counts.get(value) || 0) + 1), new Map());
        const perCategory = count([...entities.values()].filter((e) => e.id !== "player").map((e) => e.category));
        $("categories").innerHTML = Object.entries(CATEGORIES).filter(([k]) => perCategory.has(k)).map(([k, { label }]) =>
            `<button type="button" class="chip" data-category="${k}">${mark({ category: k })}${label} <small>${perCategory.get(k)}</small></button>`).join("")
            + "<button type=\"button\" class=\"link\" id=\"btnAllCategories\"></button>";
        bindToggles($("categories"), "data-category", state.categories, $("btnAllCategories"));

        const perType = count(relations.map((r) => r.type));
        $("relationFilters").innerHTML = RELATION_GROUPS.map(({ label, color, types }) => {
            const chips = Object.entries(types).filter(([type]) => perType.has(type)).map(([type, name]) =>
                `<button type="button" class="chip" data-relation="${type}">${name} <small>${perType.get(type)}</small></button>`).join("");
            return chips && `<div class="relation-group" style="--mark:var(${color})"><p>${label}</p>${chips}</div>`;
        }).join("");
        bindToggles($("relationFilters"), "data-relation", state.relationTypes, $("btnAllRelations"));
    }

    // ---------- Start ----------

    const fileName = isProposal ? "crownicles-lore-proposition" : "crownicles-lore";
    $("datasetSelect").value = isProposal ? "proposition" : "actuel";
    $("datasetSelect").addEventListener("change", () => {
        location.href = location.pathname + ($("datasetSelect").value === "proposition" ? "?dataset=proposition" : "");
    });
    if (isProposal) {
        $("subtitle").innerHTML = `Le lore réécrit, sans religion structurée. <a href="${TOOLS}/${PROPOSAL_DOC}" target="_blank" rel="noopener">Lire la proposition</a>`;
    }
    else {
        $("origin").innerHTML = `Relevé dans les textes français du jeu, <a href="${GAME}/commit/${encodeURIComponent(DATA.commit)}" target="_blank" rel="noopener">version ${esc(DATA.commit)}</a>. Les descriptions sont des résumés : vérifie la source avant de t'appuyer sur un détail.`;
    }
    $("origin").hidden = isProposal;
    // The player is the hub of the proposal; in the current lore its many links would swamp the graph
    $("showPlayer").checked = isProposal;
    $("showPlayerLabel").textContent = `Le joueur (${plural(entities.get("player").links.length, "lien")})`;
    $("tabs").querySelector("[data-tab=orphans]").textContent = `À relier (${orphans.length})`;

    // Without the drawing library, the list and the sheets still work
    const graph = window.vis ? createGraph() : null;
    if (!graph) {
        Tools.message($("message"), "Le graphe n'a pas pu se charger. Vérifie ta connexion puis recharge la page ; la liste reste utilisable.", "error");
        document.querySelector(".zoom").hidden = true;
        $("btnPng").disabled = true;
    }
    buildFilters();
    refresh();

    const openHash = () => {
        const id = [...entities.keys()].find((key) => `#${encodeURIComponent(key)}` === location.hash);
        if (id) select(id);
    };
    window.addEventListener("hashchange", openHash);
    openHash();

    $("search").addEventListener("input", renderList);
    $("tabs").addEventListener("click", (event) => {
        const tab = event.target.closest("[data-tab]");
        if (!tab) return;
        state.tab = tab.dataset.tab;
        $("tabs").querySelectorAll("[data-tab]").forEach((b) => {
            b.classList.toggle("active", b === tab);
            b.setAttribute("aria-pressed", b === tab);
        });
        renderList();
    });
    $("side").addEventListener("click", (event) => {
        const target = event.target.closest("[data-goto], [data-close], [data-isolate]");
        if (!target) return;
        if (target.dataset.goto) select(target.dataset.goto);
        else if ("isolate" in target.dataset) isolate(state.selected);
        else select(null);
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && state.selected) select(null);
    });

    ["showPlayer", "showIsolated", "showUnnamed"].forEach((id) => $(id).addEventListener("change", refresh));
    $("showEdgeLabels").addEventListener("change", () => graph?.redraw());
    $("physics").addEventListener("change", () => graph?.move($("physics").checked));
    $("focusDepth").addEventListener("change", () => {
        refresh();
        graph?.frame();
    });
    $("btnClearFocus").addEventListener("click", () => {
        state.focus = null;
        refresh();
        graph?.frame();
    });
    $("btnFit").addEventListener("click", () => {
        state.focus = null;
        select(null, { fromGraph: true });
        refresh();
        graph?.frame();
    });
    $("btnZoomIn").addEventListener("click", () => graph?.zoom(1.4));
    $("btnZoomOut").addEventListener("click", () => graph?.zoom(1 / 1.4));
    $("btnPng").addEventListener("click", () => graph?.image((blob) => Tools.download(`${fileName}.png`, blob)));
    $("btnJson").addEventListener("click", () => Tools.download(`${fileName}.json`, JSON.stringify(DATA, null, 2)));
    window.addEventListener("themechange", () => graph?.paint());
})();
