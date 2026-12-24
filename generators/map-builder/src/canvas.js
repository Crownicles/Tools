/**
 * Le dessin de la carte.
 *
 * Les positions sont écrites en pixels du fond de la langue `coordSpace` ; `scaling` donne le rapport des autres langues.
 * La vue (`state.view`) place ce fond dans le cadre, en pixels de l'écran.
 */
import {state} from "./state.js";
import {$, edgeEnds, itemName, itemsOf, matchesSeason} from "./utils.js";

const TOUCH_RADIUS = 11;
const SELECTED = "#0A84FF";
const MAX_SCALE = 4;

const canvas = () => $("mapCanvas");

/** Le cadre, en pixels de l'écran. */
function frame() {
	const {clientWidth: width, clientHeight: height} = $("canvasWrapper");
	return {width, height};
}

/** Plus petits sur un téléphone, où la carte est serrée. */
const dotRadius = () => Math.min(5, Math.max(3, frame().width / 180));

export function resizeCanvas() {
	const {width, height} = frame();
	const ratio = window.devicePixelRatio || 1;
	canvas().width = Math.round(width * ratio);
	canvas().height = Math.round(height * ratio);
	if (state.view.fitted) {
		fitView();
	}
	else {
		render();
	}
}

function scalingFactor(page, lang) {
	return (page.scaling?.[lang] || 1) / (page.scaling?.[page.coordSpace || "fr"] || 1);
}

/** Les dimensions annoncées par la carte : un fond d'une autre taille est étiré, les positions restent justes. */
export function pageSize(page, lang) {
	const {width = 4096, height = 2744} = page.backgrounds?.[lang] ?? {};
	return {width, height};
}

/** Le rectangle du repère, en pixels du fond de cette langue. */
export function markerBox(page, lang, {x, y}) {
	const factor = scalingFactor(page, lang);
	const {width, height} = page.marker?.size ?? {width: 150, height: 150};
	const offset = page.marker?.anchor === "center" ? page.marker.anchorOffset ?? {x: width / 2, y: height / 2} : {x: 0, y: 0};
	return {x: (x - offset.x) * factor, y: (y - offset.y) * factor, width: width * factor, height: height * factor};
}

/** L'écart entre la position écrite et l'endroit montré : le centre d'une croix, la pointe d'une épingle. */
function pointOffset(page) {
	const {width, height} = page.marker?.size ?? {width: 0, height: 0};
	return page.marker?.anchor === "center" ? {x: 0, y: 0} : {x: width / 2, y: height};
}

const toScreen = ({x, y}) => ({x: x * state.view.scale + state.view.offsetX, y: y * state.view.scale + state.view.offsetY});

const currentPage = () => state.mapPages[state.currentTab];

/** L'endroit montré par un repère, à l'écran. */
function pointOf(page, data) {
	const factor = scalingFactor(page, state.lang);
	const offset = pointOffset(page);
	return toScreen({x: (data.x + offset.x) * factor, y: (data.y + offset.y) * factor});
}

/** La position à écrire pour que le repère montre ce point de l'écran. */
export function positionAt(screenX, screenY) {
	const page = currentPage();
	const factor = scalingFactor(page, state.lang);
	const offset = pointOffset(page);
	return {
		x: Math.round((screenX - state.view.offsetX) / state.view.scale / factor - offset.x),
		y: Math.round((screenY - state.view.offsetY) / state.view.scale / factor - offset.y)
	};
}

export function positionAtCenter() {
	const {width, height} = frame();
	return positionAt(width / 2, height / 2);
}

/** Pixels de l'écran → pixels des positions. */
export const screenToCoord = (distance) => distance / state.view.scale / scalingFactor(currentPage(), state.lang);

function fittedScale() {
	const {width, height} = frame();
	const size = pageSize(currentPage(), state.lang);
	return Math.min(width / size.width, height / size.height);
}

export function fitView() {
	if (!currentPage()) {
		render();
		return;
	}
	const {width, height} = frame();
	const size = pageSize(currentPage(), state.lang);
	const scale = fittedScale();
	state.view = {
		scale,
		offsetX: (width - size.width * scale) / 2,
		offsetY: (height - size.height * scale) / 2,
		fitted: true
	};
	render();
}

/** Zoome en gardant ce point de l'écran en place ; sans point, le centre. */
export function zoomBy(factor, x = frame().width / 2, y = frame().height / 2) {
	if (!currentPage()) {
		return;
	}
	const {view} = state;
	const scale = Math.min(MAX_SCALE, Math.max(fittedScale() * 0.6, view.scale * factor));
	view.offsetX = x - (x - view.offsetX) * scale / view.scale;
	view.offsetY = y - (y - view.offsetY) * scale / view.scale;
	view.scale = scale;
	view.fitted = false;
	render();
}

export function panBy(dx, dy) {
	state.view.offsetX += dx;
	state.view.offsetY += dy;
	state.view.fitted = false;
	render();
}

/** Garde le même endroit sous les yeux quand le fond change de taille, d'une langue à l'autre. */
export function rescaleView(previousWidth) {
	state.view.scale *= previousWidth / pageSize(currentPage(), state.lang).width;
}

/** Amène un repère dans le cadre s'il n'y est pas. */
export function reveal({kind, key}) {
	const data = itemsOf(currentPage(), kind)?.[key];
	if (!data) {
		return;
	}
	const {width, height} = frame();
	const point = pointOf(currentPage(), data);
	if (point.x < 40 || point.y < 40 || point.x > width - 40 || point.y > height - 40) {
		panBy(width / 2 - point.x, height / 2 - point.y);
	}
}

let requested = false;

/** Un seul dessin par image, quel que soit le nombre de demandes. */
export function render() {
	if (!requested) {
		requested = true;
		requestAnimationFrame(() => {
			requested = false;
			draw();
		});
	}
}

const isSame = (a, b) => a && b && a.kind === b.kind && a.key === b.key;

/** Les repères à dessiner, dans l'ordre : le dernier est au-dessus. */
function visibleItems(page) {
	const all = [
		...Object.entries(page.nodes ?? {}).map(([key, data]) => ({kind: "node", key, data})),
		...Object.entries(page.edges ?? {}).map(([key, data]) => ({kind: "edge", key, data}))
	].filter((item) => matchesSeason(item.data));
	return [
		...all.filter((item) => (item.kind === "node" || state.showPaths) && !isSame(item, state.selected)),
		...all.filter((item) => isSame(item, state.selected))
	];
}

function draw() {
	const context = canvas().getContext("2d");
	const ratio = window.devicePixelRatio || 1;
	const {width, height} = frame();
	const page = currentPage();
	context.setTransform(ratio, 0, 0, ratio, 0, 0);
	context.clearRect(0, 0, width, height);
	if (!page) {
		return;
	}

	const size = pageSize(page, state.lang);
	const background = state.backgrounds[state.currentTab]?.[state.lang];
	const area = [state.view.offsetX, state.view.offsetY, size.width * state.view.scale, size.height * state.view.scale];
	if (background) {
		context.imageSmoothingQuality = "high";
		context.drawImage(background, ...area);
	}
	else {
		context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--paper");
		context.fillRect(...area);
	}

	const items = visibleItems(page);
	if (state.showPaths || state.selected?.kind === "edge") {
		drawPaths(context, page, items.filter((item) => item.kind === "edge"));
	}
	const extra = new Set((state.categories?.extra ?? []).map(({kind, key}) => `${kind} ${key}`));
	items.forEach((item) => drawItem(context, page, item, extra.has(`${item.kind} ${item.key}`)));
	drawLabels(context, page, items);
}

/** Un trait d'un lieu à l'autre, qui passe par le repère du chemin. */
function drawPaths(context, page, edges) {
	context.lineJoin = "round";
	edges.forEach((edge) => {
		const selected = isSame(edge, state.selected);
		const [start, end] = edgeEnds(edge.key).map((id) => page.nodes?.[id]);
		const points = [start, edge.data, end].filter(Boolean).map((data) => pointOf(page, data));
		context.beginPath();
		points.forEach(({x, y}, index) => context[index ? "lineTo" : "moveTo"](x, y));
		context.strokeStyle = "rgba(0, 0, 0, 0.45)";
		context.lineWidth = selected ? 6 : 3;
		context.stroke();
		context.strokeStyle = selected ? SELECTED : "rgba(255, 255, 255, 0.75)";
		context.lineWidth = selected ? 3 : 1.5;
		context.stroke();
	});
}

function drawItem(context, page, item, isExtra) {
	const selected = isSame(item, state.selected);
	const point = pointOf(page, item.data);
	const box = screenBox(page, item.data);
	const image = state.markerImages[page.marker?.image];
	const full = item.kind === "node" || selected;
	if (full && image) {
		context.drawImage(image, box.x, box.y, box.width, box.height);
	}
	else {
		context.beginPath();
		context.arc(point.x, point.y, dotRadius(), 0, 2 * Math.PI);
		context.fillStyle = isExtra ? "#FF453A" : item.kind === "node" ? "#C2413C" : "#FFFFFF";
		context.fill();
		context.strokeStyle = "rgba(0, 0, 0, 0.75)";
		context.lineWidth = 1.5;
		context.stroke();
	}
	if (selected) {
		context.beginPath();
		context.arc(point.x, point.y, 9, 0, 2 * Math.PI);
		context.strokeStyle = "#FFFFFF";
		context.lineWidth = 5;
		context.stroke();
		context.strokeStyle = SELECTED;
		context.lineWidth = 2.5;
		context.stroke();
	}
}

function screenBox(page, data) {
	const box = markerBox(page, state.lang, data);
	return {...toScreen(box), width: box.width * state.view.scale, height: box.height * state.view.scale};
}

/** Les noms, sans se recouvrir : la sélection et l'élément survolé d'abord. */
function drawLabels(context, page, items) {
	const isPriority = (item) => isSame(item, state.selected) || isSame(item, state.hovered);
	const wanted = [
		...items.filter(isPriority),
		...items.filter((item) => state.showLabels && item.kind === "node" && !isPriority(item))
	];
	const taken = [];
	context.font = `600 12px ${getComputedStyle(document.body).fontFamily}`;
	context.textBaseline = "middle";
	wanted.forEach((item) => {
		const text = itemName(item);
		const point = pointOf(page, item.data);
		const box = {width: context.measureText(text).width + 14, height: 20};
		box.x = point.x - box.width / 2;
		box.y = point.y + 12;
		const overlaps = taken.some((other) => box.x < other.x + other.width && other.x < box.x + box.width
			&& box.y < other.y + other.height && other.y < box.y + box.height);
		if (overlaps && !isPriority(item)) {
			return;
		}
		taken.push(box);
		context.beginPath();
		context.roundRect(box.x, box.y, box.width, box.height, 10);
		context.fillStyle = isSame(item, state.selected) ? SELECTED : "rgba(11, 11, 12, 0.78)";
		context.fill();
		context.fillStyle = "#FFFFFF";
		context.fillText(text, box.x + 7, box.y + box.height / 2 + 0.5);
	});
}

/** Les repères sous ce point de l'écran, le plus haut d'abord. */
export function itemsAt(x, y) {
	const page = currentPage();
	if (!page) {
		return [];
	}
	return visibleItems(page).reverse().filter((item) => {
		const point = pointOf(page, item.data);
		if (Math.hypot(x - point.x, y - point.y) <= TOUCH_RADIUS) {
			return true;
		}
		const box = screenBox(page, item.data);
		const full = item.kind === "node" || isSame(item, state.selected);
		return full && x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
	});
}
