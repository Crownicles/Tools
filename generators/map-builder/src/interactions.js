/**
 * La souris, le doigt et le clavier sur la carte :
 * glisser déplace la vue, ou un repère en mode Modifier ; molette et pincement zooment.
 */
import {state} from "./state.js";
import {$, itemsOf} from "./utils.js";
import {stageMessage, toast} from "./feedback.js";
import {fitView, itemsAt, panBy, positionAt, render, screenToCoord, zoomBy} from "./canvas.js";
import {place, refresh, removeSelected, select} from "./panels.js";
import {pushUndo, redo, undo} from "./history.js";
import {adoptSize, loadImage, sameRatio} from "./images.js";

const PLACE = "application/x-crownicles-place";
const CLICK_DISTANCE = 4;
const NUDGE_PAUSE = 800;

const pointers = new Map();
let gesture = null; // { type: 'pan'|'drag'|'pinch', … }
let spacePressed = false;
let lastNudge = {at: 0};

function local(event) {
	const {left, top} = $("mapCanvas").getBoundingClientRect();
	return {x: event.clientX - left, y: event.clientY - top};
}

function onPointerDown(event) {
	const canvas = $("mapCanvas");
	const point = local(event);
	if (!state.currentTab || event.button > 1) {
		return;
	}
	canvas.setPointerCapture(event.pointerId);
	pointers.set(event.pointerId, point);
	if (pointers.size === 2) {
		gesture = {type: "pinch"};
		return;
	}
	const item = event.button === 0 && !spacePressed ? itemsAt(point.x, point.y)[0] : null;
	const wasSelected = item && item.kind === state.selected?.kind && item.key === state.selected.key;
	gesture = {type: "pan", start: point, item, wasSelected, isClick: event.button === 0 && !spacePressed, moved: false};
	if (item && state.mode === "editor") {
		const {x, y} = item.data;
		gesture = {...gesture, type: "drag", from: {x, y}};
		select(item);
	}
	if (event.button === 1) {
		event.preventDefault();
	}
}

function onPointerMove(event) {
	const canvas = $("mapCanvas");
	const point = local(event);
	const previous = pointers.get(event.pointerId);
	if (!previous) {
		const hovered = event.pointerType === "mouse" ? itemsAt(point.x, point.y)[0] ?? null : null;
		if (hovered?.key !== state.hovered?.key || hovered?.kind !== state.hovered?.kind) {
			state.hovered = hovered;
			canvas.classList.toggle("over-marker", Boolean(hovered));
			render();
		}
		return;
	}

	if (gesture?.type === "pinch") {
		const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
		if (other) {
			const middle = (a) => ({x: (a.x + other.x) / 2, y: (a.y + other.y) / 2});
			const distance = (a) => Math.hypot(a.x - other.x, a.y - other.y) || 1;
			const [before, after] = [middle(previous), middle(point)];
			panBy(after.x - before.x, after.y - before.y);
			zoomBy(distance(point) / distance(previous), after.x, after.y);
		}
	}
	else if (gesture) {
		if (!gesture.moved && Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) < CLICK_DISTANCE) {
			return;
		}
		if (!gesture.moved) {
			gesture.moved = true;
			canvas.classList.add(gesture.type === "drag" ? "dragging" : "panning");
			if (gesture.type === "drag") {
				pushUndo();
			}
		}
		if (gesture.type === "drag") {
			const data = itemsOf(state.mapPages[state.currentTab], gesture.item.kind)[gesture.item.key];
			data.x = Math.round(gesture.from.x + screenToCoord(point.x - gesture.start.x));
			data.y = Math.round(gesture.from.y + screenToCoord(point.y - gesture.start.y));
			render();
		}
		else {
			panBy(point.x - previous.x, point.y - previous.y);
		}
	}
	pointers.set(event.pointerId, point);
}

function onPointerUp(event) {
	if (!pointers.delete(event.pointerId)) {
		return;
	}
	const finished = gesture;
	// Après un pincement, le doigt qui reste continue de déplacer la vue.
	gesture = pointers.size && finished?.type === "pinch" ? {type: "pan", start: {...[...pointers.values()][0]}, moved: true} : null;
	$("mapCanvas").classList.remove("dragging", "panning");
	if (finished?.type === "drag" && finished.moved) {
		refresh();
	}
	else if (finished?.isClick && !finished.moved && event.type === "pointerup") {
		// Un second clic passe au repère du dessous : ceux du château sont tous au même endroit.
		const {x, y} = finished.start;
		select(finished.wasSelected ? nextUnder(x, y, finished.item) : finished.item);
	}
}

/** Le repère suivant au même endroit, toujours dans le même ordre. */
function nextUnder(x, y, current) {
	const name = (item) => `${item.kind === "node" ? 0 : 1} ${item.key}`;
	const compare = (a, b) => name(a).localeCompare(name(b), "fr", {numeric: true});
	const items = itemsAt(x, y).sort(compare);
	return items.find((item) => compare(item, current) > 0) ?? items[0];
}

function onKeyDown(event) {
	const steps = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
	const step = steps[event.key];
	if (!state.currentTab || event.metaKey || event.ctrlKey || event.altKey) {
		return;
	}
	if (step) {
		const {selected} = state;
		const data = selected && itemsOf(state.mapPages[state.currentTab], selected.kind)?.[selected.key];
		if (state.mode === "editor" && data) {
			nudge(selected, data, step.map((value) => value * (event.shiftKey ? 10 : 1)));
		}
		else {
			panBy(-step[0] * 60, -step[1] * 60);
		}
	}
	else if (event.key === "+" || event.key === "=") {
		zoomBy(1.25);
	}
	else if (event.key === "-") {
		zoomBy(0.8);
	}
	else if (event.key === "0") {
		fitView();
	}
	else if (event.key === "Delete" || event.key === "Backspace") {
		removeSelected();
	}
	else if (event.key === "Escape") {
		select(null);
	}
	else if (event.key !== " ") {
		return;
	}
	event.preventDefault();
}

/** Une suite de flèches rapprochées s'annule d'un coup. */
function nudge({kind, key}, data, [dx, dy]) {
	const target = `${state.currentTab} ${kind} ${key}`;
	if (target !== lastNudge.target || Date.now() - lastNudge.at > NUDGE_PAUSE) {
		pushUndo();
	}
	lastNudge = {target, at: Date.now()};
	data.x += dx;
	data.y += dy;
	refresh();
}

export function wireCanvas() {
	const canvas = $("mapCanvas");
	canvas.addEventListener("pointerdown", onPointerDown);
	canvas.addEventListener("pointermove", onPointerMove);
	canvas.addEventListener("pointerup", onPointerUp);
	canvas.addEventListener("pointercancel", onPointerUp);
	canvas.addEventListener("keydown", onKeyDown);
	canvas.addEventListener("wheel", (event) => {
		event.preventDefault();
		const {x, y} = local(event);
		// Un pincement du pavé tactile arrive comme une molette avec Ctrl, en plus petit.
		const amount = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 30 : event.deltaY;
		zoomBy(Math.exp(-amount * (event.ctrlKey ? 0.01 : 0.0018)), x, y);
	}, {passive: false});

	const isTyping = (event) => event.target.closest?.("input, select, textarea, dialog");
	window.addEventListener("keydown", (event) => {
		if (isTyping(event)) {
			return;
		}
		spacePressed ||= event.code === "Space" && event.target === canvas;
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
			event.preventDefault();
			(event.shiftKey ? redo : undo)();
		}
	});
	window.addEventListener("keyup", (event) => {
		if (event.code === "Space") {
			spacePressed = false;
		}
	});
	window.addEventListener("blur", () => {
		spacePressed = false;
	});
}

/** Sur la carte, on dépose un lieu de la liste ou une image de fond. */
export function wireDrops() {
	const wrapper = $("canvasWrapper");
	const overlay = $("dropOverlay");
	const holds = (event, type) => state.mode === "editor" && state.currentTab && [...event.dataTransfer.types].includes(type);
	wrapper.addEventListener("dragover", (event) => {
		// Sans cela, le navigateur ouvrirait l'image à la place de la page.
		event.preventDefault();
		overlay.hidden = !holds(event, "Files");
		event.dataTransfer.dropEffect = holds(event, "Files") || holds(event, PLACE) ? "copy" : "none";
	});
	wrapper.addEventListener("dragleave", (event) => {
		if (!wrapper.contains(event.relatedTarget)) {
			overlay.hidden = true;
		}
	});
	wrapper.addEventListener("drop", (event) => {
		event.preventDefault();
		overlay.hidden = true;
		if (holds(event, PLACE)) {
			const {x, y} = local(event);
			place(JSON.parse(event.dataTransfer.getData(PLACE)), positionAt(x, y));
		}
		else if (holds(event, "Files")) {
			changeBackground(event.dataTransfer.files[0]);
		}
	});
	$("backgroundFile").addEventListener("change", ({target}) => {
		if (target.files[0]) {
			changeBackground(target.files[0]);
		}
		target.value = "";
	});
}

async function changeBackground(file) {
	const {currentTab: key, lang} = state;
	const page = state.mapPages[key];
	// Le jeu et le site ne connaissent que le .jpg.
	if (file?.type !== "image/jpeg") {
		toast("Le fond doit être une image JPEG.", "error", 6000);
		return;
	}
	let image;
	try {
		image = await loadImage(URL.createObjectURL(file));
	}
	catch {
		toast("Cette image est illisible.", "error", 6000);
		return;
	}
	page.backgrounds ??= {};
	const known = page.backgrounds[lang];
	const fits = known && sameRatio(known, image);
	const hasMarkers = Object.keys({...page.nodes, ...page.edges}).length > 0;
	page.backgrounds[lang] ??= {filename: `${key}_${lang}.jpg`};
	// De mêmes proportions, l'image s'étire et les positions restent justes.
	if (!fits || !hasMarkers) {
		adoptSize(page, lang, image);
	}
	(state.pendingBackgrounds[key] ??= {})[lang] = {file, image};
	(state.backgroundsCache[key] ??= {})[lang] = Promise.resolve(image);
	(state.backgrounds[key] ??= {})[lang] = image;
	if (key === state.currentTab && lang === state.lang) {
		stageMessage("");
		refresh();
		fitView();
	}
	toast(fits || !hasMarkers
		? "Fond remplacé. Il partira avec la publication."
		: "Fond remplacé, mais ses proportions ont changé : vérifie les repères.", fits || !hasMarkers ? "success" : "info", 6000);
}
