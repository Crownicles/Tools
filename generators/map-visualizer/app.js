"use strict";

/*
 * La carte du monde : les lieux et les chemins viennent du jeu (Core/resources), leur position des
 * cartes réglées dans l'éditeur de carte (map-builder/mapCoords).
 * Les fonds, dans « cartes/ », sont des versions allégées des images de generators/Ressources, faites avec
 * « cwebp -q 72 -resize 2400 0 » (3000 pour le continent) : à refaire si l'illustration change. La page des biomes d'expédition les lit aussi.
 */

const MAP_COORDS = "../map-builder/mapCoords";
const WHOLE = "whole";
const TO_PLACE = "to-place";
const NAMES_FROM = 800; // Largeur de la zone à l'écran, en pixels, à partir de laquelle les noms tiennent.
const STACK_GAP = 31; // Écart entre deux lieux posés au même endroit (le château du roi).
const CONTROLS = 66; // Place gardée en bas de la carte pour ses boutons.
const COLUMN = 1300;
const LINE = 620;

/* CrowniclesIcons.mapTypes et CrowniclesIcons.expedition.locations, dans Lib/src/CrowniclesIcons.ts. */
const TYPE_ICONS = {
  abyss: "🕳️", be: "🏖️", castleEntrance: "🏰", castleThrone: "🪑", cavern: "🌊", ci: "🏘️", continent: "🗺️",
  creek: "🌅", crystalCavern: "💎", de: "🏜️", fo: "🌳", iceBeach: "🌨️", la: "🚣‍♂️", mine: "🪨", mo: "⛰️", pl: "🌺",
  pveExit: "⛴️", ri: "🏞️", ro: "🛣️", ruins: "🏚️", testZone: "👾", tundra: "🌲", vi: "🛖", volcano: "🌋",
  icePeak: "🏔️", blessedDoors: "⛩️", undergroundLake: "💧", dragonsNest: "🪹", mistyPath: "🌫️", hauntedHouse: "👻"
};
const BIOME_ICONS = {
  forest: "🌲", mountain: "⛰️", desert: "🏜️", swamp: "🌿", ruins: "🏛️", cave: "🕳️", plains: "🌾", coast: "🌊"
};

/* Le jeu laisse le nom de ces types vide, ou donne le même à deux types. */
const TYPE_NAMES = {
  abyss: "Gouffre", castleEntrance: "Entrée du château", castleThrone: "Salle du château", cavern: "Caverne",
  continent: "Continent", creek: "Crique", pveExit: "Embarcadère", testZone: "Zone de test",
  blessedDoors: "Portes sacrées", dragonsNest: "Nid de dragon", undergroundLake: "Lac souterrain",
  hauntedHouse: "Maison hantée", mistyPath: "Sentier brumeux"
};

/* Lib/src/constants/SkyConstants.ts, AURORA_BANDS : une aurore éclaire le nord, puis le Célestrum, puis tout. */
const AURORAS = {
  north: "Dès les plus faibles",
  celestrum: "Les moyennes et les fortes",
  continent: "Seulement les plus fortes",
  none: "Jamais"
};

/* L'éditeur de carte n'a pas encore ces positions : elles sont relevées sur l'illustration. */
const MISSING_COORDS = {
  oceanic_exterior: {
    nodes: {
      1200: { x: 1474, y: 1410 }, 1201: { x: 905, y: 839 }, 1202: { x: 1824, y: 869 },
      1203: { x: 210, y: 1017 }, 1206: { x: 1330, y: 503 }
    },
    edges: {
      "1200_1201": { x: 960, y: 1235 }, "1201_1202": { x: 1400, y: 815 },
      "1202_1203": { x: 134, y: 755 }, "1203_1206": { x: 545, y: 670 }
    }
  },
  oceanic_interior: {
    nodes: { 1202: { x: 233, y: 329 }, 1204: { x: 761, y: 1045 }, 1205: { x: 1577, y: 942 } },
    edges: { "1202_1204": { x: 480, y: 606 }, "1204_1205": { x: 1143, y: 752 } }
  }
};

const $ = id => document.getElementById(id);
const map = $("map");

let pages = []; // Les cartes de map-builder.
let branchData = null; // { places: Map(id → lieu), links: [], typeNames, biomeNames }
let ownFiles = null; // Les fichiers du visiteur : { places, links }, chacun pouvant manquer.
let world = null; // Ce qui est affiché : { places, roads, zones, … }
let zone = null;
let selected = null;
let view = { scale: 1, x: 0, y: 0 };
let markers = [];
let loading = 0;

/* ---------- Lecture ---------- */

async function localJson(path) {
  const response = await fetch(`${MAP_COORDS}/${path}`);
  if (!response.ok) {
    throw new Error("Les positions des lieux sont introuvables. Recharge la page.");
  }
  return response.json();
}

async function loadPages() {
  if (!pages.length) {
    const files = await localJson("_manifest.json");
    pages = (await Promise.all(files.map(localJson))).map(readPage);
    const order = ["main_continent", "volcano_island", "ice_exterior", "ice_interior", "oceanic_exterior", "oceanic_interior", "haunted_house"];
    const rank = page => order.includes(page.id) ? order.indexOf(page.id) : order.length;
    pages.sort((a, b) => rank(a) - rank(b));
  }
}

/** Une carte de map-builder, avec des positions qui désignent le lieu et non le coin du marqueur. */
function readPage(source) {
  const { marker, backgrounds, coordSpace = "fr" } = source;
  const offset = marker?.anchor === "top-left"
    ? { x: marker.size.width / 2, y: marker.size.height }
    : { x: 0, y: 0 };
  const shift = points => new Map(Object.entries(points ?? {}).map(([key, point]) => [key, { x: point.x + offset.x, y: point.y + offset.y }]));
  const isEmpty = !Object.keys(source.nodes ?? {}).length;
  const { nodes, edges } = (isEmpty && MISSING_COORDS[source.mapPage]) || source;
  return {
    id: source.mapPage,
    name: source.displayName.replace(/ - (\S+).*$/, (_, part) => `, ${part.toLowerCase()}`).replace(/ (\(.*\)|principal)$/, ""),
    width: backgrounds[coordSpace].width,
    height: backgrounds[coordSpace].height,
    attributes: source.includeAttributes ?? [],
    range: source.idRange,
    nodes: shift(nodes),
    edges: shift(edges)
  };
}

async function loadBranch(branch) {
  const turn = ++loading;
  Tools.message($("message"), "Lecture de la carte du jeu…", "loading");
  try {
    const counts = {};
    const progress = folder => (done, total) => {
      counts[folder] = [done, total];
      const all = Object.values(counts);
      if (turn === loading && all.length === 2) {
        const [read, files] = [0, 1].map(index => all[0][index] + all[1][index]);
        Tools.message($("message"), `Lecture de la carte du jeu… ${read} fichiers sur ${files}`, "loading");
      }
    };
    const [models, locations, links] = await Promise.all([
      GameData.json(branch, "Lang/fr/models.json"),
      GameData.jsonFolder(branch, "Core/resources/mapLocations", progress("locations")),
      GameData.jsonFolder(branch, "Core/resources/mapLinks", progress("links")),
      loadPages()
    ]);
    if (turn !== loading) {
      return;
    }
    branchData = {
      names: models.map_locations ?? {},
      typeNames: models.map_types ?? {},
      biomeNames: models.biomes ?? {},
      places: new Map(locations.map(({ id, data }) => [id, data])),
      links: links.map(({ data }) => data)
    };
    Tools.message($("message"));
    rebuild();
  }
  catch (error) {
    if (turn === loading) {
      console.warn(error);
      const old = branchData ? " La carte affichée est restée celle d'avant." : "";
      Tools.message($("message"), `${error instanceof TypeError ? "GitHub ne répond pas. Vérifie ta connexion." : error.message}${old}`, "error");
    }
  }
}

/** Range un fichier choisi par le visiteur : un lieu, un chemin, ou plusieurs dans un même fichier. */
function sortFile(json, name, result) {
  const isLink = entry => entry?.startMap !== undefined && entry?.endMap !== undefined;
  const isPlace = entry => typeof entry?.type === "string" && entry?.attribute !== undefined;
  if (isLink(json)) {
    result.links.push(json);
  }
  else if (isPlace(json)) {
    result.places.set(name.replace(/\.json$/i, ""), json);
  }
  else {
    for (const group of [json?.mapLocations, json?.mapLinks, json]) {
      for (const [key, entry] of Object.entries(group ?? {})) {
        if (isLink(entry)) {
          result.links.push(entry);
        }
        else if (isPlace(entry)) {
          result.places.set(key, entry);
        }
      }
    }
  }
}

async function readOwnFiles(files) {
  const json = [...files].filter(file => file.name.endsWith(".json"));
  const useful = json.filter(file => /(^|\/)(mapLocations|mapLinks)\//.test(file.webkitRelativePath));
  const result = { places: new Map(), links: [] };
  for (const file of useful.length ? useful : json) {
    try {
      sortFile(JSON.parse(await file.text()), file.name, result);
    }
    catch {
      throw new Error(`« ${file.name} » n'est pas un fichier JSON valide.`);
    }
  }
  if (!result.places.size && !result.links.length) {
    throw new Error("Aucun lieu ni chemin dans ce dossier.");
  }
  return result;
}

/* ---------- Le monde : lieux, chemins, zones ---------- */

const roadKey = (a, b) => Number(a) < Number(b) ? `${a}_${b}` : `${b}_${a}`;
const isHub = place => place.type === "continent" || place.type === "pveExit";

function buildWorld() {
  const { names, typeNames, biomeNames } = branchData;
  const sources = ownFiles?.places.size ? ownFiles.places : branchData.places;
  const links = ownFiles?.links.length ? ownFiles.links : branchData.links;

  const places = new Map();
  for (const [id, data] of sources) {
    places.set(id, {
      id,
      name: names[id]?.name || `Lieu ${id}`,
      description: names[id]?.description ?? "",
      icon: TYPE_ICONS[data.type] ?? "📍",
      type: data.type,
      typeName: TYPE_NAMES[data.type] ?? (typeNames[data.type]?.name || data.type),
      biomes: data.biomes ?? [],
      attribute: data.attribute,
      isMissionGoal: data.canBeGoToPlaceMissionDestination === true,
      aurora: data.auroraBand,
      out: [],
      in: []
    });
  }

  // Un chemin réunit les deux sens, qui n'ont pas toujours la même durée.
  const roads = new Map();
  for (const link of links) {
    const from = places.get(String(link.startMap));
    const to = places.get(String(link.endMap));
    if (!from || !to) {
      continue;
    }
    const minutes = Number(link.tripDuration) || 0;
    from.out.push({ place: to, minutes });
    to.in.push({ place: from, minutes });
    const key = roadKey(from.id, to.id);
    const road = roads.get(key) ?? { key, from, to, forth: null, back: null };
    road[road.from === from ? "forth" : "back"] = minutes;
    roads.set(key, road);
  }

  const built = { places, roads: [...roads.values()], biomeNames };
  built.zones = buildZones(built);
  return built;
}

function buildZones({ places, roads }) {
  const placed = new Set();
  const zones = [];
  const all = [...places.values()].sort((a, b) => Number(a.id) - Number(b.id));
  const belongs = (page, place) => !isHub(place)
    && (!page.attributes.length || page.attributes.includes(place.attribute))
    && (!page.range || (Number(place.id) >= page.range.min && Number(place.id) <= page.range.max));

  const drawn = pages.filter(page => page.nodes.size);
  for (const page of drawn) {
    const points = new Map([...page.nodes].filter(([id]) => places.has(id)));
    if (!points.size) {
      continue;
    }
    points.forEach((_, id) => placed.add(id));
    // Un chemin qui sort de la carte (une grotte) y a un point sans lieu : on y met une porte.
    const doors = roads.flatMap(road => {
      const point = page.edges.get(road.key);
      const outside = [road.from, road.to].filter(place => !points.has(place.id));
      return point && outside.length === 1 ? [{ place: outside[0], point, road }] : [];
    });
    zones.push({ ...page, points, doors, image: `cartes/${page.id}.webp` });
  }
  for (const page of pages.filter(other => !other.nodes.size)) {
    const members = all.filter(place => !placed.has(place.id) && belongs(page, place));
    if (members.length) {
      members.forEach(place => placed.add(place.id));
      zones.push(diagram(page.id, page.name, members));
    }
  }
  const lost = all.filter(place => !placed.has(place.id) && !isHub(place));
  if (lost.length) {
    zones.push(diagram(TO_PLACE, "Pas encore placés", lost));
  }
  zones.push(wholeNetwork(zones, all));
  return zones;
}

/** Range des lieux en colonnes, du point d'entrée vers le fond. */
function columns(members) {
  const inside = new Set(members);
  const next = place => place.out.map(({ place: other }) => other).filter(other => inside.has(other));
  const starts = members.filter(place => !place.in.some(({ place: other }) => inside.has(other)));
  const depths = new Map();
  let front = starts.length ? starts : members.slice(0, 1);
  for (let depth = 0; depths.size < members.length; depth++) {
    front.forEach(place => depths.set(place, depth));
    front = [...new Set(front.flatMap(next))].filter(place => !depths.has(place));
    if (!front.length) {
      front = members.filter(place => !depths.has(place)).slice(0, 1);
    }
  }
  const groups = [];
  depths.forEach((depth, place) => (groups[depth] ??= []).push(place));
  const tallest = Math.max(...groups.map(group => group.length));
  const points = new Map();
  groups.forEach((group, column) => group.forEach((place, line) => {
    points.set(place.id, { x: column * COLUMN, y: (line + (tallest - group.length) / 2) * LINE });
  }));
  return { points, width: (groups.length - 1) * COLUMN, height: (tallest - 1) * LINE };
}

/** Une zone sans illustration : un simple plan, avec les lieux voisins des autres zones. */
function diagram(id, name, members) {
  const neighbours = new Set(members.flatMap(place => [...place.out, ...place.in].map(link => link.place)));
  const guests = [...neighbours].filter(place => !members.includes(place) && !isHub(place));
  const { points, width, height } = columns([...members, ...guests]);
  points.forEach(point => {
    point.x += 700;
    point.y += 400;
  });
  return { id, name, points, doors: [], edges: new Map(), guests, width: width + 1400, height: height + 800 };
}

/** Toutes les zones sur un seul plan : le continent, puis une bande par île, entre les deux bateaux. */
function wholeNetwork(zones, all) {
  const points = new Map();
  const edges = new Map();
  const [first] = zones;
  let [width, bottom] = [0, 0];
  if (first?.image) {
    first.points.forEach((point, id) => points.set(id, point));
    first.edges.forEach((point, key) => edges.set(key, point));
    ({ width, height: bottom } = first);
  }
  const rest = all.filter(place => !points.has(place.id) && !isHub(place));
  // Les lieux reliés entre eux, bateaux exclus, forment une île.
  const left = new Set(rest);
  const top = bottom + 500;
  let y = top;
  let right = 0;
  while (left.size) {
    const island = [...left].slice(0, 1);
    left.delete(island[0]);
    for (const place of island) {
      for (const { place: other } of [...place.out, ...place.in]) {
        if (left.delete(other)) {
          island.push(other);
        }
      }
    }
    island.sort((a, b) => Number(a.id) - Number(b.id));
    const block = columns(island);
    block.points.forEach((point, id) => points.set(id, { x: point.x + 1900, y: point.y + y }));
    right = Math.max(right, block.width + 1900);
    y += block.height + LINE + 180;
  }
  all.filter(isHub).forEach(place => points.set(place.id, {
    x: place.type === "continent" ? 500 : right + COLUMN,
    y: (top + y - LINE) / 2
  }));
  return {
    id: WHOLE, name: "Tout le réseau", points, edges, doors: [],
    width: Math.max(width, right + COLUMN + 600), height: y
  };
}

/* ---------- Mots et nombres ---------- */

function duration(minutes) {
  if (minutes <= 0) {
    return "immédiat";
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) {
    return `${rest} min`;
  }
  return rest ? `${hours} h ${String(rest).padStart(2, "0")}` : `${hours} h`;
}

/** Sur la carte : une durée, ou les deux quand l'aller et le retour diffèrent. */
function roadDuration(road) {
  const times = [...new Set([road.forth, road.back].filter(minutes => minutes !== null))].sort((a, b) => a - b);
  return times.map(duration).join(" / ");
}

const biomeName = biome => world.biomeNames[biome] ?? biome;
const simple = text => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/['’]/g, "'").toLowerCase();
const homeOf = place => world.zones.find(other => other.points.has(place.id) && !other.guests?.includes(place));

/* ---------- Dessin de la carte ---------- */

function openZone(id) {
  zone = world.zones.find(other => other.id === id) ?? world.zones[0];
  for (const button of $("zones").children) {
    const active = button.dataset.zone === zone.id;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active);
    if (active) {
      $("zones").scrollTo({ left: button.offsetLeft - 40 });
    }
  }
  $("artChoice").hidden = !zone.image;
  showBackground();
  drawPlaces();
  fitZone(true);
  drawList();
}

function showBackground() {
  const image = $("background");
  const wanted = zone.image && $("showArt").checked;
  image.hidden = !wanted;
  map.classList.toggle("has-art", Boolean(wanted));
  if (wanted && image.getAttribute("src") !== zone.image) {
    image.removeAttribute("src");
    image.src = zone.image;
  }
}

/** Pose les étiquettes des lieux ; place() les déplace ensuite avec la vue. */
function drawPlaces() {
  const stacks = new Map();
  const spots = [...zone.points].map(([id, point]) => ({ place: world.places.get(id), point }));
  markers = [
    ...spots.map(spot => ({ ...spot, isDoor: zone.guests?.includes(spot.place) })),
    ...zone.doors.map(({ place, point, road }) => ({ place, point, road, isDoor: true }))
  ].map(marker => {
    const spot = `${marker.point.x},${marker.point.y}`;
    const stack = stacks.get(spot) ?? 0;
    stacks.set(spot, stack + 1);
    const element = document.createElement("button");
    element.type = "button";
    element.className = `place${marker.isDoor ? " place--door" : ""}`;
    element.dataset.place = marker.place.id;
    element.innerHTML = `<span class="place__icon" aria-hidden="true">${marker.place.icon}</span><span class="place__name">${Tools.escape(marker.place.name)}</span>`;
    element.setAttribute("aria-label", marker.isDoor ? `${marker.place.name}, dans une autre zone` : marker.place.name);
    return { ...marker, stack, element };
  });
  $("places").replaceChildren(...markers.map(marker => marker.element));
  markNear();
}

/** Met en avant le lieu choisi et ses voisins, et efface ceux que la recherche écarte. */
function markNear() {
  const near = new Set(selected ? [...selected.out, ...selected.in].map(link => link.place) : []);
  const isFiltering = hasFilter();
  for (const { place, element } of markers) {
    element.classList.toggle("is-selected", place === selected);
    element.classList.toggle("is-near", near.has(place));
    element.classList.toggle("is-dim", place !== selected && (selected && !isFiltering ? !near.has(place) : isFiltering && !matches(place)));
  }
  map.classList.toggle("has-selection", Boolean(selected));
}

const toScreen = point => ({ x: point.x * view.scale + view.x, y: point.y * view.scale + view.y });

function draw() {
  if (!zone) {
    return;
  }
  const image = $("background");
  image.style.width = `${zone.width}px`;
  image.style.height = `${zone.height}px`;
  image.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  const isCompact = zone.width * view.scale < (zone.id === WHOLE ? NAMES_FROM * 1.25 : NAMES_FROM) && zone.points.size > 8;
  for (const { element } of markers) {
    element.classList.toggle("is-compact", isCompact);
  }
  // Toutes les largeurs se lisent avant d'écrire une position : le navigateur ne recalcule la page qu'une fois.
  const widths = markers.map(marker => marker.element.offsetWidth);
  const boxes = markers.map((marker, index) => {
    const { x, y } = spotOf(marker);
    marker.element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    return { x, y, width: widths[index], height: 28 };
  });
  drawRoads(isCompact, boxes);
}

/** Où dessiner une étiquette : celles du même endroit s'empilent. */
function spotOf({ point, stack }) {
  const { x, y } = toScreen(point);
  return { x, y: y + stack * STACK_GAP };
}

function drawRoads(isCompact, boxes) {
  const hasArt = map.classList.contains("has-art");
  const showDurations = $("showDurations").checked;
  const layers = { halos: [], roads: [], texts: [] };
  for (const road of world.roads) {
    const isLit = selected === road.from || selected === road.to;
    const isBoat = isHub(road.from) || isHub(road.to);
    const [start, end] = [road.from, road.to].map(place => markers.find(marker => marker.road === road && marker.place === place)
      ?? markers.find(marker => marker.place === place && !marker.road));
    if (!start || !end) {
      continue;
    }
    const a = spotOf(start);
    const b = spotOf(end);
    const known = start.road || end.road || start.stack || end.stack ? null : zone.edges.get(road.key);
    const middle = known ? toScreen(known) : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    // Une courbe qui passe par le milieu connu du chemin.
    const bend = { x: 2 * middle.x - (a.x + b.x) / 2, y: 2 * middle.y - (a.y + b.y) / 2 };
    const path = `M${a.x} ${a.y}Q${bend.x} ${bend.y} ${b.x} ${b.y}`;
    const lit = isLit ? " is-lit" : "";
    if (isLit) {
      layers.halos.push(`<path class="road-halo" d="${path}"/>`);
    }
    layers.roads.push(`<path class="road${isBoat ? " road--boat" : ""}${lit}" d="${path}"/>`);

    // Sur l'illustration, une durée sans chemin dessiné ne voudrait rien dire.
    const isDrawn = !hasArt || known || start.road || end.road;
    const hasText = showDurations && (isLit || (isDrawn && !selected && !isCompact && zone.id !== WHOLE));
    if ((!hasArt || isLit) && (road.forth === null || road.back === null) && !hasText) {
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + (road.forth === null ? 180 : 0);
      layers.texts.push(`<path class="road-way${lit}" d="M-5-5 6 0-5 5Z" transform="translate(${middle.x} ${middle.y}) rotate(${angle})"/>`);
    }
    if (hasText) {
      const out = selected === road.from ? road.forth : road.back;
      const text = isLit && out !== null ? duration(out) : roadDuration(road);
      const spot = freeSpot(a, bend, b, text.length * 7 + 4, boxes) ?? (isLit ? middle : null);
      if (spot) {
        boxes.push(spot);
        layers.texts.push(`<text class="duration${lit}" x="${spot.x}" y="${spot.y}">${text}</text>`);
      }
    }
  }
  $("roads").innerHTML = [...layers.halos, ...layers.roads, ...layers.texts].join("");
}

/** Le long d'un chemin, l'endroit le plus proche du milieu où une durée ne passe sous aucune étiquette. */
function freeSpot(a, bend, b, width, boxes) {
  for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) {
    const along = axis => (1 - t) ** 2 * a[axis] + 2 * t * (1 - t) * bend[axis] + t ** 2 * b[axis];
    const spot = { x: along("x"), y: along("y"), width, height: 14 };
    if (!boxes.some(box => Math.abs(box.x - spot.x) < (box.width + width) / 2 && Math.abs(box.y - spot.y) < (box.height + spot.height) / 2)) {
      return spot;
    }
  }
  return null;
}

/* ---------- Déplacement et zoom ---------- */

const minScale = () => Math.min(map.clientWidth / zone.width, (map.clientHeight - CONTROLS) / zone.height);

/** Montre toute la zone. À l'ouverture sur un écran étroit, l'illustration remplit plutôt la hauteur. */
function fitZone(isOpening = false) {
  const { clientWidth: width } = map;
  const height = map.clientHeight - CONTROLS;
  if (!zone || !width || height <= 0) {
    return;
  }
  // Une illustration touche les bords ; un plan garde un peu d'air.
  const filled = isOpening && zone.image && width < 600 ? height / zone.height : 0;
  const scale = Math.max(minScale() * (zone.image ? 1 : 0.96), filled);
  view = { scale, x: (width - zone.width * scale) / 2, y: (height - zone.height * scale) / 2 };
  draw();
}

/** Zoome en gardant sous le doigt le point (x, y) de la carte. */
function zoomAt(factor, x = map.clientWidth / 2, y = map.clientHeight / 2) {
  if (!zone) {
    return;
  }
  const scale = Math.min(Math.max(view.scale * factor, minScale() * 0.7), minScale() * 8);
  const ratio = scale / view.scale;
  moveTo({ scale, x: x - (x - view.x) * ratio, y: y - (y - view.y) * ratio });
}

/** Une partie de la zone reste toujours visible. */
function moveTo(next) {
  if (!zone) {
    return;
  }
  const keep = 80;
  view = {
    scale: next.scale,
    x: Math.min(Math.max(next.x, keep - zone.width * next.scale), map.clientWidth - keep),
    y: Math.min(Math.max(next.y, keep - zone.height * next.scale), map.clientHeight - keep)
  };
  draw();
}

/** Amène un lieu au centre s'il est près du bord ou hors de la vue. */
function reveal(place) {
  const marker = markers.find(other => other.place === place);
  if (!marker) {
    return;
  }
  const { x, y } = toScreen(marker.point);
  const { clientWidth: width, clientHeight: height } = map;
  if (x < 70 || y < 50 || x > width - 70 || y > height - 80) {
    moveTo({ scale: view.scale, x: view.x + width / 2 - x, y: view.y + height / 2 - y });
  }
}

function wireMap() {
  const fingers = new Map();
  let travelled = 0;
  const at = event => {
    const box = map.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  map.addEventListener("pointerdown", event => {
    if (event.button !== 0 || event.target.closest(".layers, .zoom, .tool-message")) {
      return;
    }
    if (!fingers.size) {
      travelled = 0;
    }
    fingers.set(event.pointerId, at(event));
  });
  map.addEventListener("pointermove", event => {
    const before = fingers.get(event.pointerId);
    if (!before) {
      return;
    }
    const now = at(event);
    travelled += Math.hypot(now.x - before.x, now.y - before.y);
    if (travelled < 5) {
      return;
    }
    // Capturer dès le premier contact ferait perdre le clic sur un lieu.
    map.setPointerCapture(event.pointerId);
    map.classList.add("is-dragging");
    const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    fingers.set(event.pointerId, now);
    if (other) {
      zoomAt(Math.hypot(now.x - other.x, now.y - other.y) / Math.max(Math.hypot(before.x - other.x, before.y - other.y), 1), other.x, other.y);
    }
    else {
      moveTo({ scale: view.scale, x: view.x + now.x - before.x, y: view.y + now.y - before.y });
    }
  });
  const release = event => {
    fingers.delete(event.pointerId);
    if (!fingers.size) {
      map.classList.remove("is-dragging");
    }
  };
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);

  map.addEventListener("click", event => {
    // Un clic du clavier n'a pas de déplacement (detail vaut 0).
    if (!world || event.target.closest(".layers, .zoom, .tool-message") || (event.detail && travelled >= 5)) {
      return;
    }
    const element = event.target.closest(".place");
    select(element ? world.places.get(element.dataset.place) : null);
  });
  map.addEventListener("wheel", event => {
    event.preventDefault();
    const { x, y } = at(event);
    zoomAt(Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : event.ctrlKey ? 0.01 : 0.0018)), x, y);
  }, { passive: false });
  map.addEventListener("keydown", event => {
    const moves = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
    if (moves[event.key]) {
      const [x, y] = moves[event.key];
      moveTo({ scale: view.scale, x: view.x + x, y: view.y + y });
    }
    else if (event.key === "+" || event.key === "=") {
      zoomAt(1.3);
    }
    else if (event.key === "-") {
      zoomAt(1 / 1.3);
    }
    else {
      return;
    }
    event.preventDefault();
  });
  // Un lieu atteint au clavier hors de la vue y est amené, au lieu de décaler tout le cadre.
  $("places").addEventListener("focusin", event => {
    map.scrollTo(0, 0);
    if (event.target.matches(":focus-visible")) {
      reveal(world.places.get(event.target.dataset.place));
    }
  });

  $("zoomIn").addEventListener("click", () => zoomAt(1.4));
  $("zoomOut").addEventListener("click", () => zoomAt(1 / 1.4));
  $("fit").addEventListener("click", () => fitZone());
  $("showDurations").addEventListener("change", draw);
  $("showArt").addEventListener("change", () => {
    if (zone) {
      showBackground();
      draw();
    }
  });
  new ResizeObserver(() => fitZone(true)).observe(map);
}

/* ---------- Le volet ---------- */

function select(place, { bring = false } = {}) {
  selected = place;
  const url = new URL(location.href);
  url.hash = place ? place.id : "";
  history.replaceState(null, "", place ? url : url.href.replace(/#$/, ""));
  if (place && !zone.points.has(place.id)) {
    openZone((homeOf(place) ?? world.zones.at(-1)).id);
  }
  drawDetail();
  markNear();
  draw();
  if (place && bring) {
    reveal(place);
    // Sur téléphone, la carte est au-dessus de la liste.
    if (map.getBoundingClientRect().top < 0) {
      map.scrollIntoView({ block: "center" });
    }
  }
}

const row = (place, note = "") => `<li><button class="row" type="button" data-place="${Tools.escape(place.id)}">
  <span class="row__icon" aria-hidden="true">${place.icon}</span>
  <span class="row__name">${Tools.escape(place.name)}</span>
  <span class="row__note">${Tools.escape(note)}</span>
</button></li>`;

const section = (title, rows, note = "") => rows.length
  ? `<h3><span>${Tools.escape(title)}</span><span>${Tools.escape(note)}</span></h3><ul>${rows.join("")}</ul>`
  : "";

function drawDetail() {
  $("detail").hidden = !selected;
  $("browse").hidden = Boolean(selected);
  if (!selected) {
    return;
  }
  const place = selected;
  const byTime = (a, b) => a.minutes - b.minutes || a.place.name.localeCompare(b.place.name, "fr");
  const out = [...place.out].sort(byTime);
  const onlyIn = place.in.filter(link => !place.out.some(other => other.place === link.place)).sort(byTime);
  const facts = [
    ["Zone", homeOf(place)?.id === WHOLE ? "En mer" : homeOf(place)?.name],
    ["Terrain", place.biomes.map(biome => `${BIOME_ICONS[biome] ?? ""} ${biomeName(biome)}`.trim()).join(", ")],
    ["But d'une mission de voyage", place.isMissionGoal ? "Possible" : "Jamais"],
    ["Aurores visibles", AURORAS[place.aurora]],
    ["Numéro du lieu", place.id]
  ].filter(([, value]) => value);
  $("detail").innerHTML = `
    <button id="back" class="tool-button tool-button--secondary tool-button--small" type="button">← Tous les lieux</button>
    <h2>${Tools.escape(place.name)}</h2>
    <div class="detail__badges"><span class="tool-badge">${place.icon} ${Tools.escape(place.typeName)}</span></div>
    ${place.description ? `<p>${Tools.escape(place.description)}</p>` : ""}
    ${section("Où aller d'ici", out.map(link => row(link.place, duration(link.minutes))))}
    ${out.length ? "" : "<p>Aucun chemin ne part d'ici.</p>"}
    ${section("On y arrive aussi depuis", onlyIn.map(link => row(link.place, duration(link.minutes))))}
    <dl class="facts">${facts.map(([label, value]) => `<div><dt>${label}</dt><dd>${Tools.escape(value)}</dd></div>`).join("")}</dl>`;
  document.querySelector(".side").scrollTop = 0;
}

const hasFilter = () => Boolean($("search").value.trim() || $("filterType").value || $("filterBiome").value);

function matches(place) {
  const query = simple($("search").value.trim());
  return (!query || simple(place.name).includes(query) || place.id === query)
    && (!$("filterType").value || place.typeName === $("filterType").value)
    && (!$("filterBiome").value || place.biomes.includes($("filterBiome").value));
}

/** Les lieux de la zone ouverte ; dès qu'on cherche, ceux des autres zones suivent. */
function drawList() {
  const found = [...world.places.values()].filter(matches).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const isHere = place => zone.points.has(place.id) && !zone.guests?.includes(place);
  const here = found.filter(isHere);
  const elsewhere = hasFilter() ? found.filter(place => !isHere(place)) : [];
  $("list").innerHTML = section(zone.name, here.map(place => row(place, place.typeName)), `${here.length} ${here.length > 1 ? "lieux" : "lieu"}`)
    + section("Ailleurs", elsewhere.map(place => row(place, homeOf(place)?.id === WHOLE ? "En mer" : homeOf(place)?.name)), `${elsewhere.length} ${elsewhere.length > 1 ? "lieux" : "lieu"}`)
    || "<div class=\"tool-empty\"><p>Aucun lieu ne correspond. Essaie un autre mot ou enlève un filtre.</p></div>";
}

function fillFilter(element, choices) {
  const current = element.value;
  element.replaceChildren(new Option("Tous", ""), ...choices.map(([value, name]) => new Option(name, value)));
  element.value = choices.some(([value]) => value === current) ? current : "";
}

/** Refait tout après une lecture, en gardant la zone et le lieu ouverts s'ils existent encore. */
function rebuild() {
  const wanted = selected?.id ?? decodeURIComponent(location.hash.slice(1));
  const previousZone = zone?.id;
  world = buildWorld();
  selected = world.places.get(wanted) ?? null;
  const all = [...world.places.values()];
  const byName = (a, b) => a[1].localeCompare(b[1], "fr");
  fillFilter($("filterType"), [...new Set(all.map(place => place.typeName))].map(name => [name, name]).sort(byName));
  fillFilter($("filterBiome"), [...new Set(all.flatMap(place => place.biomes))].map(biome => [biome, biomeName(biome)]).sort(byName));
  $("zones").innerHTML = world.zones.map(({ id, name }) => `<button type="button" data-zone="${Tools.escape(id)}">${Tools.escape(name)}</button>`).join("");
  openZone(previousZone ?? (selected && homeOf(selected)?.id));
  select(selected, { bring: true });
}

function wirePanel() {
  $("zones").addEventListener("click", event => {
    const id = event.target.closest("button")?.dataset.zone;
    if (id) {
      openZone(id);
      if (selected && !zone.points.has(selected.id)) {
        select(null);
      }
    }
  });
  document.querySelector(".side").addEventListener("click", event => {
    const button = event.target.closest("[data-place], #back");
    if (button) {
      const place = world.places.get(button.dataset.place) ?? null;
      select(place, { bring: true });
      (place ? $("back") : $("search")).focus({ preventScroll: true });
    }
  });
  for (const id of ["search", "filterType", "filterBiome"]) {
    $(id).addEventListener("input", () => {
      if (world) {
        drawList();
        markNear();
      }
    });
  }
  $("files").addEventListener("change", async event => {
    if (!event.target.files.length) {
      return;
    }
    try {
      const files = await readOwnFiles(event.target.files);
      if (!branchData) {
        throw new Error("Attends la fin de la lecture du jeu : les noms des lieux en viennent.");
      }
      ownFiles = files;
      Tools.message($("fileStatus"), `Affichés depuis tes fichiers : ${files.places.size} lieux et ${files.links.length} chemins.`, "success");
      $("clearFiles").hidden = false;
      rebuild();
    }
    catch (error) {
      Tools.message($("fileStatus"), error.message, "error");
    }
    event.target.value = "";
  });
  $("clearFiles").addEventListener("click", () => {
    ownFiles = null;
    Tools.message($("fileStatus"));
    $("clearFiles").hidden = true;
    rebuild();
  });
}

wireMap();
wirePanel();
loadBranch(GameData.branchPicker($("branch"), { value: "master", onChange: loadBranch }));
