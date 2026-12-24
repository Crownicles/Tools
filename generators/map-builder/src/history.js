/**
 * Annuler et rétablir, carte par carte : une copie de la carte avant chaque changement, cinquante au plus.
 */
import {state} from "./state.js";
import {refresh} from "./panels.js";

const LIMIT = 50;
const snapshot = () => JSON.stringify(state.mapPages[state.currentTab]);

export function stack() {
	return state.undoStacks[state.currentTab] ??= {undo: [], redo: []};
}

export function pushUndo() {
	const {undo} = stack();
	undo.push(snapshot());
	if (undo.length > LIMIT) {
		undo.shift();
	}
	stack().redo = [];
}

function travel(from, to) {
	if (state.mode !== "editor" || !state.currentTab || !stack()[from].length) {
		return;
	}
	stack()[to].push(snapshot());
	state.mapPages[state.currentTab] = JSON.parse(stack()[from].pop());
	refresh();
}

export const undo = () => travel("undo", "redo");
export const redo = () => travel("redo", "undo");
