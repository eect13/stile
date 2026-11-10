import { i as __toESM } from "../_runtime.mjs";
import { d as require_react_dom, q as require_react, x as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as Plus, i as Power, o as Pencil, r as Settings, s as Minus, t as X } from "../_libs/lucide-react.mjs";
import { t as clsx } from "../_libs/clsx.mjs";
import { t as twMerge } from "../_libs/tailwind-merge.mjs";
import { n as persist, r as create, t as createJSONStorage } from "../_libs/zustand.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-SvunaSQb.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var import_react_dom = require_react_dom();
function cn(...inputs) {
	return twMerge(clsx(inputs));
}
var MODIFIERS = /* @__PURE__ */ new Set([
	"ShiftLeft",
	"ShiftRight",
	"ControlLeft",
	"ControlRight",
	"AltLeft",
	"AltRight",
	"MetaLeft",
	"MetaRight"
]);
var LABELS = {
	Space: "Space",
	Escape: "Esc",
	Enter: "Enter",
	Tab: "Tab",
	Backspace: "Backspace",
	Delete: "Del",
	Insert: "Ins",
	Home: "Home",
	End: "End",
	PageUp: "PgUp",
	PageDown: "PgDn",
	ArrowUp: "Up",
	ArrowDown: "Down",
	ArrowLeft: "Left",
	ArrowRight: "Right",
	BracketLeft: "[",
	BracketRight: "]",
	Backslash: "\\",
	Semicolon: ";",
	Quote: "'",
	Comma: ",",
	Period: ".",
	Slash: "/",
	Minus: "-",
	Equal: "=",
	Backquote: "`",
	NumpadAdd: "Num+",
	NumpadSubtract: "Num-",
	NumpadMultiply: "Num*",
	NumpadDivide: "Num/",
	NumpadEnter: "NumEnter",
	NumpadDecimal: "Num."
};
function combo(code, mods = {}) {
	return {
		code,
		ctrl: !!mods.ctrl,
		shift: !!mods.shift,
		alt: !!mods.alt,
		meta: !!mods.meta
	};
}
function isModifierCode(code) {
	return MODIFIERS.has(code);
}
function eventToCombo(event) {
	if (event.repeat || isModifierCode(event.code)) return null;
	if (!event.code) return null;
	return combo(event.code, {
		ctrl: event.ctrlKey,
		shift: event.shiftKey,
		alt: event.altKey,
		meta: event.metaKey
	});
}
function keyLabel(code) {
	if (LABELS[code]) return LABELS[code];
	if (/^Key[A-Z]$/.test(code)) return code.slice(3);
	if (/^Digit[0-9]$/.test(code)) return code.slice(5);
	if (/^Numpad[0-9]$/.test(code)) return `Num${code.slice(6)}`;
	if (/^F\d{1,2}$/.test(code)) return code;
	return code;
}
function formatCombo(value) {
	if (!value) return "";
	const parts = [];
	if (value.ctrl) parts.push("Ctrl");
	if (value.shift) parts.push("Shift");
	if (value.alt) parts.push("Alt");
	if (value.meta) parts.push("Win");
	parts.push(keyLabel(value.code));
	return parts.join("+");
}
function isTypingTarget(target) {
	if (!(target instanceof HTMLElement)) return false;
	const tag = target.tagName;
	return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
}
function face(pad) {
	const typed = pad.text.trim();
	if (typed) return typed;
	return formatCombo(pad.combo);
}
function blankPads() {
	return Array.from({ length: 8 }, (_, index) => ({
		id: `slot-${index + 1}`,
		combo: null,
		text: ""
	}));
}
function memoryStorage() {
	const bag = /* @__PURE__ */ new Map();
	return {
		get length() {
			return bag.size;
		},
		clear: () => bag.clear(),
		getItem: (key) => bag.get(key) ?? null,
		key: (index) => [...bag.keys()][index] ?? null,
		removeItem: (key) => {
			bag.delete(key);
		},
		setItem: (key, value) => {
			bag.set(key, value);
		}
	};
}
function isPad(value) {
	if (!value || typeof value !== "object") return false;
	const pad = value;
	if (typeof pad.id !== "string" || typeof pad.text !== "string") return false;
	if (pad.combo === null) return true;
	if (!pad.combo || typeof pad.combo !== "object") return false;
	return typeof pad.combo.code === "string";
}
function keptPads(value) {
	if (!Array.isArray(value)) return blankPads();
	const pads = value.filter(isPad).slice(0, 32);
	return pads.length > 0 ? pads : blankPads();
}
function keptColumns(value) {
	return value === 3 || value === 4 ? value : 2;
}
function keptPosition(value) {
	if (!value || typeof value !== "object") return null;
	const spot = value;
	if (!Number.isFinite(spot.x) || !Number.isFinite(spot.y)) return null;
	return {
		x: spot.x,
		y: spot.y
	};
}
var extra = 0;
function nextId() {
	extra += 1;
	return `key-${Date.now().toString(36)}-${extra}`;
}
var useDeck = create()(persist((set, get) => ({
	pads: blankPads(),
	columns: 2,
	armed: true,
	alwaysOnTop: true,
	startWithWindows: false,
	editing: false,
	selectedId: null,
	capture: false,
	litId: null,
	pressSeq: 0,
	lastFace: "",
	position: null,
	toggleArmed: () => set((state) => ({ armed: !state.armed })),
	toggleEditing: () => set((state) => ({
		editing: !state.editing,
		capture: false,
		selectedId: state.editing ? null : state.selectedId
	})),
	setColumns: (columns) => set({ columns }),
	setAlwaysOnTop: (on) => set({ alwaysOnTop: on }),
	setStartWithWindows: (on) => set({ startWithWindows: on }),
	setPosition: (position) => set({ position }),
	select: (id) => set({
		selectedId: id,
		capture: false
	}),
	editPad: (id) => set({
		selectedId: id,
		editing: true,
		capture: true
	}),
	setCapture: (capture) => set({ capture }),
	setCombo: (id, combo) => set((state) => ({
		capture: false,
		pads: state.pads.map((pad) => pad.id === id ? {
			...pad,
			combo,
			text: combo ? "" : pad.text
		} : pad)
	})),
	setText: (id, text) => set((state) => ({ pads: state.pads.map((pad) => pad.id === id ? {
		...pad,
		text: text.slice(0, 48)
	} : pad) })),
	addPad: () => {
		const pads = get().pads;
		if (pads.length >= 32) return;
		const created = {
			id: nextId(),
			combo: null,
			text: ""
		};
		set({
			pads: [...pads, created],
			selectedId: created.id,
			editing: true,
			capture: true
		});
	},
	removePad: (id) => set((state) => ({
		pads: state.pads.length <= 1 ? state.pads : state.pads.filter((pad) => pad.id !== id),
		selectedId: state.selectedId === id ? null : state.selectedId,
		capture: state.selectedId === id ? false : state.capture
	})),
	movePad: (id, dir) => set((state) => {
		const index = state.pads.findIndex((pad) => pad.id === id);
		const next = index + dir;
		if (index < 0 || next < 0 || next >= state.pads.length) return state;
		const pads = state.pads.slice();
		const [item] = pads.splice(index, 1);
		pads.splice(next, 0, item);
		return { pads };
	}),
	press: (id) => {
		const state = get();
		if (!state.armed) return;
		const pad = state.pads.find((item) => item.id === id);
		if (!pad) return;
		const shown = face(pad);
		if (!shown) return;
		set({
			litId: id,
			pressSeq: state.pressSeq + 1,
			lastFace: shown
		});
	},
	reset: () => set({
		pads: blankPads(),
		columns: 2,
		position: null,
		selectedId: null,
		capture: false,
		editing: false,
		armed: true,
		alwaysOnTop: true,
		startWithWindows: false,
		litId: null,
		lastFace: ""
	})
}), {
	name: "key-widget",
	skipHydration: true,
	storage: createJSONStorage(() => typeof window === "undefined" ? memoryStorage() : localStorage),
	merge: (persisted, current) => {
		const saved = persisted && typeof persisted === "object" ? persisted : {};
		return {
			...current,
			pads: keptPads(saved.pads),
			columns: keptColumns(saved.columns),
			armed: typeof saved.armed === "boolean" ? saved.armed : current.armed,
			alwaysOnTop: typeof saved.alwaysOnTop === "boolean" ? saved.alwaysOnTop : current.alwaysOnTop,
			startWithWindows: typeof saved.startWithWindows === "boolean" ? saved.startWithWindows : current.startWithWindows,
			position: keptPosition(saved.position)
		};
	},
	partialize: (state) => ({
		pads: state.pads,
		columns: state.columns,
		armed: state.armed,
		alwaysOnTop: state.alwaysOnTop,
		startWithWindows: state.startWithWindows,
		position: state.position
	})
}));
function internals() {
	if (typeof window === "undefined") return void 0;
	return window.__TAURI_INTERNALS__;
}
function inDesktopApp() {
	return typeof document !== "undefined" && document.documentElement.classList.contains("stile-app");
}
/** Presses the shortcut in the app that was focused. No-op in the browser preview. */
function sendCombo(combo) {
	if (!combo) return;
	const bridge = internals();
	if (!bridge?.invoke) return;
	bridge.invoke("press_combo", { combo }).catch(() => {});
}
function hideDesktop() {
	const bridge = internals();
	if (!bridge?.invoke) return;
	bridge.invoke("hide_window").catch(() => {});
}
/** Moves the Windows window from the title bar. No-op in the browser preview. */
function startDrag() {
	const bridge = internals();
	if (!bridge?.invoke) return;
	bridge.invoke("plugin:window|start_dragging").catch(() => {});
}
function quitDesktop() {
	const bridge = internals();
	if (!bridge?.invoke) return;
	bridge.invoke("quit_app").catch(() => {});
}
/** Shrinks the Windows window to the pad. No-op in the browser preview. */
function fitDesktop(width, height) {
	const bridge = internals();
	if (!bridge?.invoke || !Number.isFinite(width) || !Number.isFinite(height)) return;
	bridge.invoke("fit_window", {
		width: Math.round(width),
		height: Math.round(height)
	}).catch(() => {});
}
/** Applies the window switches. No-op in the browser preview. */
function applyWindow(alwaysOnTop, startWithWindows) {
	const bridge = internals();
	if (!bridge?.invoke) return;
	bridge.invoke("set_always_on_top", { on: alwaysOnTop }).catch(() => {});
	bridge.invoke("set_open_at_login", { on: startWithWindows }).catch(() => {});
}
function isControl(target) {
	return target instanceof Element && !!target.closest("button, a, input, textarea, select, label");
}
function nativeWidth(columns) {
	if (columns === 4) return 640;
	if (columns === 3) return 496;
	return 360;
}
function clampPos(x, y, width) {
	const maxX = Math.max(8, window.innerWidth - width - 8);
	const maxY = Math.max(8, window.innerHeight - 72);
	return {
		x: Math.min(Math.max(8, x), maxX),
		y: Math.min(Math.max(8, y), maxY)
	};
}
function DeckApp() {
	const pads = useDeck((state) => state.pads);
	const columns = useDeck((state) => state.columns);
	const armed = useDeck((state) => state.armed);
	const alwaysOnTop = useDeck((state) => state.alwaysOnTop);
	const startWithWindows = useDeck((state) => state.startWithWindows);
	const editing = useDeck((state) => state.editing);
	const selectedId = useDeck((state) => state.selectedId);
	const capture = useDeck((state) => state.capture);
	const litId = useDeck((state) => state.litId);
	const pressSeq = useDeck((state) => state.pressSeq);
	const lastFace = useDeck((state) => state.lastFace);
	const toggleArmed = useDeck((state) => state.toggleArmed);
	const toggleEditing = useDeck((state) => state.toggleEditing);
	const setColumns = useDeck((state) => state.setColumns);
	const setAlwaysOnTop = useDeck((state) => state.setAlwaysOnTop);
	const setStartWithWindows = useDeck((state) => state.setStartWithWindows);
	const setCapture = useDeck((state) => state.setCapture);
	const setCombo = useDeck((state) => state.setCombo);
	const setText = useDeck((state) => state.setText);
	const addPad = useDeck((state) => state.addPad);
	const removePad = useDeck((state) => state.removePad);
	const movePad = useDeck((state) => state.movePad);
	const press = useDeck((state) => state.press);
	const reset = useDeck((state) => state.reset);
	const position = useDeck((state) => state.position);
	const setPosition = useDeck((state) => state.setPosition);
	const editPad = useDeck((state) => state.editPad);
	const select = useDeck((state) => state.select);
	const [settingsOpen, setSettingsOpen] = (0, import_react.useState)(false);
	const [saved, setSaved] = (0, import_react.useState)(false);
	const [menu, setMenu] = (0, import_react.useState)(null);
	const settingsRef = (0, import_react.useRef)(false);
	settingsRef.current = settingsOpen;
	const panelRef = (0, import_react.useRef)(null);
	const menuRef = (0, import_react.useRef)(null);
	const dragRef = (0, import_react.useRef)(null);
	const selected = pads.find((pad) => pad.id === selectedId) ?? null;
	(0, import_react.useEffect)(() => {
		const run = async () => {
			await useDeck.persist.rehydrate();
			const state = useDeck.getState();
			applyWindow(state.alwaysOnTop, state.startWithWindows);
			const spot = state.position;
			const panel = panelRef.current;
			if (!spot || !panel) return;
			setPosition(clampPos(spot.x, spot.y, panel.offsetWidth));
		};
		run();
	}, [setPosition]);
	(0, import_react.useEffect)(() => {
		if (!litId) return;
		const timer = window.setTimeout(() => useDeck.setState({ litId: null }), 140);
		return () => window.clearTimeout(timer);
	}, [litId, pressSeq]);
	(0, import_react.useEffect)(() => {
		const onKey = (event) => {
			const state = useDeck.getState();
			if (!state.capture || !state.selectedId || settingsRef.current) return;
			if (isTypingTarget(event.target)) return;
			event.preventDefault();
			if (event.code === "Escape") {
				state.setCapture(false);
				return;
			}
			if (event.code === "Backspace" && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
				state.setCombo(state.selectedId, null);
				state.setText(state.selectedId, "");
				return;
			}
			const next = eventToCombo(event);
			if (!next) return;
			state.setCombo(state.selectedId, next);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);
	(0, import_react.useEffect)(() => {
		const onResize = () => {
			const spot = useDeck.getState().position;
			const panel = panelRef.current;
			if (!spot || !panel) return;
			setPosition(clampPos(spot.x, spot.y, panel.offsetWidth));
		};
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, [setPosition]);
	const save = () => {
		setSaved(true);
		window.setTimeout(() => setSaved(false), 1600);
	};
	const native = inDesktopApp();
	(0, import_react.useLayoutEffect)(() => {
		const node = menuRef.current;
		if (!menu || !node) return;
		const box = node.getBoundingClientRect();
		const left = Math.min(Math.max(8, menu.x), Math.max(8, window.innerWidth - box.width - 8));
		const top = menu.y + box.height > window.innerHeight - 8 ? Math.max(8, menu.y - box.height) : menu.y;
		node.style.left = `${left}px`;
		node.style.top = `${top}px`;
	}, [menu]);
	(0, import_react.useEffect)(() => {
		if (!menu) return;
		const onPointer = (event) => {
			if (menuRef.current?.contains(event.target)) return;
			setMenu(null);
		};
		const onKey = (event) => {
			if (event.code === "Escape") setMenu(null);
		};
		window.addEventListener("pointerdown", onPointer);
		window.addEventListener("keydown", onKey);
		return () => {
			window.removeEventListener("pointerdown", onPointer);
			window.removeEventListener("keydown", onKey);
		};
	}, [menu]);
	(0, import_react.useLayoutEffect)(() => {
		if (!native) return;
		const panel = panelRef.current;
		if (!panel) return;
		let last = "";
		const measure = () => {
			const width = Math.ceil(panel.offsetWidth);
			const height = Math.ceil(panel.offsetHeight);
			const key = `${width}x${height}`;
			if (key === last || width < 1 || height < 1) return;
			last = key;
			fitDesktop(width, height);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(panel);
		return () => observer.disconnect();
	}, [
		native,
		settingsOpen,
		pads.length,
		columns,
		editing,
		selectedId
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cn(native ? "bg-surface text-fg" : "min-h-dvh bg-desk text-fg"),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				ref: panelRef,
				"data-tauri-drag-region": native ? true : void 0,
				onPointerDown: (event) => {
					if (event.button !== 0 || isControl(event.target)) return;
					if (native) {
						startDrag();
						return;
					}
					const panel = panelRef.current;
					if (!panel) return;
					const rect = panel.getBoundingClientRect();
					dragRef.current = {
						dx: event.clientX - rect.left,
						dy: event.clientY - rect.top
					};
					setPosition(clampPos(rect.left, rect.top, rect.width));
					event.currentTarget.setPointerCapture(event.pointerId);
				},
				onPointerMove: (event) => {
					if (!dragRef.current || !panelRef.current) return;
					setPosition(clampPos(event.clientX - dragRef.current.dx, event.clientY - dragRef.current.dy, panelRef.current.offsetWidth));
				},
				onPointerUp: () => {
					dragRef.current = null;
				},
				onContextMenu: (event) => {
					if (event.target instanceof Element && event.target.closest("input, textarea, [data-key]")) return;
					event.preventDefault();
					setMenu({
						x: event.clientX,
						y: event.clientY,
						padId: null
					});
				},
				className: cn("widget z-20 flex cursor-grab flex-col rounded-panel p-2 touch-none active:cursor-grabbing", native ? "relative overflow-hidden" : "fixed overflow-y-auto"),
				style: native ? { width: nativeWidth(columns) } : position ? {
					left: position.x,
					top: position.y
				} : {
					left: "50%",
					top: 24,
					transform: "translateX(-50%)"
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						"aria-label": "Drag",
						"data-tauri-drag-region": native ? true : void 0,
						className: cn("flex min-h-11 items-center gap-2 rounded-key pl-2", native ? "pr-48" : "pr-36"),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(StileMark, { className: "pointer-events-none size-5 shrink-0 text-fg" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "pointer-events-none text-sm font-medium tracking-tight",
							children: "Stile"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "absolute top-2 right-2 z-10 flex",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconButton, {
								label: editing ? "Done editing" : "Edit keys",
								pressed: editing,
								onClick: toggleEditing,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, {
									className: "size-4",
									strokeWidth: 1.75
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconButton, {
								label: "Settings",
								onClick: () => {
									setMenu(null);
									setCapture(false);
									setSettingsOpen(true);
								},
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, {
									className: "size-4",
									strokeWidth: 1.75
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconButton, {
								label: armed ? "Turn pad off" : "Turn pad on",
								pressed: armed,
								onClick: toggleArmed,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Power, {
									className: "size-4",
									strokeWidth: 1.75
								})
							}),
							native && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconButton, {
								label: "Minimize",
								onClick: hideDesktop,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {
									className: "size-4",
									strokeWidth: 1.75
								})
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "sr-only",
						"aria-live": "polite",
						children: lastFace ? `Pressed ${lastFace}` : ""
					}),
					!(settingsOpen && native) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
						editing && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "px-2 pb-2 text-sm text-muted",
							children: "Press the shortcut for this key."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: cn("grid gap-2", columns === 2 && "grid-cols-2", columns === 3 && (native ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3"), columns === 4 && (native ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4"), !armed && "opacity-40"),
							children: pads.map((pad) => {
								const shown = face(pad);
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"data-key": true,
									"aria-pressed": editing && pad.id === selectedId,
									"aria-label": shown || "Blank",
									onContextMenu: (event) => {
										event.preventDefault();
										event.stopPropagation();
										select(pad.id);
										setMenu({
											x: event.clientX,
											y: event.clientY,
											padId: pad.id
										});
									},
									onClick: () => {
										if (editing || !shown) {
											editPad(pad.id);
											return;
										}
										if (!armed) return;
										press(pad.id);
										sendCombo(pad.combo);
									},
									className: cn("grid min-h-14 w-full place-items-center rounded-key border px-2 text-center text-sm text-fg transition-colors", "focus-visible:outline-none", litId === pad.id ? "border-fg bg-key-2" : "border-line bg-key hover:bg-key-2", editing && pad.id === selectedId && "border-fg", menu?.padId === pad.id && "border-fg", capture && pad.id === selectedId && "listen"),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "key-face",
										children: shown
									})
								}, pad.id);
							})
						}),
						editing && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-3 flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex min-h-11 flex-[1.4] overflow-hidden rounded-key border border-dashed border-line",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: addPad,
									disabled: pads.length >= 32,
									className: "flex flex-1 items-center justify-center gap-1.5 text-sm whitespace-nowrap text-muted enabled:hover:bg-key enabled:hover:text-fg disabled:opacity-40",
									children: pads.length >= 32 ? `32 max` : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {
										className: "size-4",
										strokeWidth: 1.75,
										"aria-hidden": "true"
									}), "Add"] })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										if (selectedId) removePad(selectedId);
									},
									disabled: !selectedId || pads.length <= 1,
									className: "flex flex-1 items-center justify-center gap-1.5 border-l border-dashed border-line text-sm whitespace-nowrap text-muted enabled:hover:bg-key enabled:hover:text-fg disabled:opacity-40",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, {
										className: "size-4",
										strokeWidth: 1.75,
										"aria-hidden": "true"
									}), "Remove"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: save,
								"aria-live": "polite",
								className: "min-h-11 flex-1 rounded-key bg-fg text-sm text-desk",
								children: saved ? "Saved" : "Save"
							})]
						}),
						editing && selected && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Editor, {
							pad: selected,
							capture,
							atStart: pads[0]?.id === selected.id,
							atEnd: pads[pads.length - 1]?.id === selected.id,
							onCapture: () => setCapture(!capture),
							onText: (value) => setText(selected.id, value),
							onClear: () => {
								setCombo(selected.id, null);
								setText(selected.id, "");
							},
							onMove: (dir) => movePad(selected.id, dir)
						})
					] }),
					settingsOpen && native && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SettingsDialog, {
						embedded: true,
						columns,
						onColumns: setColumns,
						onSave: save,
						saved,
						onReset: () => {
							reset();
							applyWindow(true, false);
							setSettingsOpen(false);
						},
						onClose: () => setSettingsOpen(false),
						onQuit: quitDesktop,
						alwaysOnTop,
						startWithWindows,
						onAlwaysOnTop: (on) => {
							setAlwaysOnTop(on);
							applyWindow(on, useDeck.getState().startWithWindows);
						},
						onStartWithWindows: (on) => {
							setStartWithWindows(on);
							applyWindow(useDeck.getState().alwaysOnTop, on);
						}
					})
				]
			}),
			settingsOpen && !native && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SettingsDialog, {
				columns,
				onColumns: setColumns,
				onSave: save,
				saved,
				onReset: () => {
					reset();
					applyWindow(true, false);
					setSettingsOpen(false);
				},
				onClose: () => setSettingsOpen(false),
				alwaysOnTop,
				startWithWindows,
				onAlwaysOnTop: (on) => {
					setAlwaysOnTop(on);
					applyWindow(on, useDeck.getState().startWithWindows);
				},
				onStartWithWindows: (on) => {
					setStartWithWindows(on);
					applyWindow(useDeck.getState().alwaysOnTop, on);
				}
			}),
			menu && (0, import_react_dom.createPortal)(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PadMenu, {
				menuRef,
				x: menu.x,
				y: menu.y,
				pad: pads.find((pad) => pad.id === menu.padId) ?? null,
				index: pads.findIndex((pad) => pad.id === menu.padId),
				count: pads.length,
				editing,
				armed,
				onEdit: () => {
					const id = menu.padId;
					setMenu(null);
					if (!id) return;
					editPad(id);
					setCapture(false);
				},
				onRecord: () => {
					const id = menu.padId;
					setMenu(null);
					if (id) editPad(id);
				},
				onClear: () => {
					const id = menu.padId;
					setMenu(null);
					if (!id) return;
					setCombo(id, null);
					setText(id, "");
				},
				onMove: (dir) => {
					const id = menu.padId;
					setMenu(null);
					if (id) movePad(id, dir);
				},
				onAdd: () => {
					setMenu(null);
					addPad();
				},
				onRemove: () => {
					const id = menu.padId;
					setMenu(null);
					if (id) removePad(id);
				},
				onToggleEdit: () => {
					setMenu(null);
					toggleEditing();
				},
				onSettings: () => {
					setMenu(null);
					setCapture(false);
					setSettingsOpen(true);
				},
				onToggleArmed: () => {
					setMenu(null);
					toggleArmed();
				}
			}), document.body)
		]
	});
}
function MenuItem({ label, disabled, onClick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		role: "menuitem",
		disabled,
		onClick,
		className: "flex min-h-9 w-full items-center rounded-key px-3 text-left text-sm enabled:hover:bg-key disabled:opacity-40",
		children: label
	});
}
function PadMenu({ menuRef, x, y, pad, index, count, editing, armed, onEdit, onRecord, onClear, onMove, onAdd, onRemove, onToggleEdit, onSettings, onToggleArmed }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		ref: menuRef,
		role: "menu",
		"aria-label": pad ? face(pad) || "Blank" : "Stile",
		className: "pad-menu",
		style: {
			left: x,
			top: y
		},
		onContextMenu: (event) => event.preventDefault(),
		children: pad ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: "Edit",
				onClick: onEdit
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: "Record",
				onClick: onRecord
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: "Clear",
				onClick: onClear
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "my-1 h-px bg-line",
				role: "separator"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: "Move earlier",
				disabled: index <= 0,
				onClick: () => onMove(-1)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: "Move later",
				disabled: index < 0 || index >= count - 1,
				onClick: () => onMove(1)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "my-1 h-px bg-line",
				role: "separator"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: "Add",
				disabled: count >= 32,
				onClick: onAdd
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: "Remove",
				disabled: count <= 1,
				onClick: onRemove
			})
		] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: "Add key",
				disabled: count >= 32,
				onClick: onAdd
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: editing ? "Done editing" : "Edit keys",
				onClick: onToggleEdit
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: "Settings",
				onClick: onSettings
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "my-1 h-px bg-line",
				role: "separator"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MenuItem, {
				label: armed ? "Turn pad off" : "Turn pad on",
				onClick: onToggleArmed
			})
		] })
	});
}
function IconButton({ label, onClick, pressed, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		"aria-label": label,
		"aria-pressed": pressed,
		onClick,
		className: cn("flex size-11 items-center justify-center rounded-key transition-colors", pressed ? "text-fg" : "text-muted hover:bg-key hover:text-fg"),
		children
	});
}
function StileMark({ className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: "0 0 16 16",
		className,
		"aria-hidden": "true",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			x: "1",
			y: "1",
			width: "14",
			height: "14",
			rx: "3",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.6"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M8 1v14",
			stroke: "currentColor",
			strokeWidth: "1.6"
		})]
	});
}
function Editor({ pad, capture, atStart, atEnd, onCapture, onText, onClear, onMove }) {
	const shown = face(pad) || "Blank";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-2 flex flex-col gap-3 rounded-key bg-key p-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm font-medium leading-none",
				children: shown
			}),
			pad.combo && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-sm text-muted",
				children: ["Presses ", formatCombo(pad.combo)]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onCapture,
					className: cn("min-h-11 rounded-lg border px-3 text-sm", capture ? "border-fg text-fg" : "border-line text-muted"),
					children: capture ? "Listening" : "Record key"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onClear,
					className: "min-h-11 rounded-lg border border-line px-3 text-sm text-muted",
					children: "Clear"
				})]
			}),
			capture && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-muted",
				children: "Press the shortcut. Esc cancels. Backspace clears."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
				className: "flex flex-col gap-2 text-sm",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-muted",
					children: "Label"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					value: pad.text,
					maxLength: 48,
					placeholder: formatCombo(pad.combo) || "Label",
					onFocus: () => {
						if (capture) onCapture();
					},
					onChange: (event) => onText(event.target.value),
					className: "rounded-key border border-line bg-desk px-3 py-2.5 outline-none focus:border-fg"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					disabled: atStart,
					onClick: () => onMove(-1),
					className: "min-h-11 rounded-lg border border-line px-3 text-sm disabled:opacity-40",
					children: "Move left"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					disabled: atEnd,
					onClick: () => onMove(1),
					className: "min-h-11 rounded-lg border border-line px-3 text-sm disabled:opacity-40",
					children: "Move right"
				})]
			})
		]
	});
}
function PrefRow({ label, hint, on, onToggle }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-center justify-between gap-3 rounded-key bg-key px-3 py-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0 py-1",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-fg",
				children: label
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-pretty text-muted",
				children: hint
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			"aria-pressed": on,
			"aria-label": label,
			onClick: onToggle,
			className: cn("min-h-11 shrink-0 rounded-lg border px-3 text-sm", on ? "border-fg text-fg" : "border-line text-muted"),
			children: on ? "On" : "Off"
		})]
	});
}
function SettingsDialog({ embedded = false, columns, onColumns, onSave, saved, onReset, onClose, onQuit, alwaysOnTop, startWithWindows, onAlwaysOnTop, onStartWithWindows }) {
	const [confirmReset, setConfirmReset] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const onKey = (event) => {
			if (event.code === "Escape") onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn(!embedded && "fixed inset-0 z-40 flex items-end justify-center bg-desk/80 p-3 sm:items-center"),
		onClick: embedded ? void 0 : onClose,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			role: "dialog",
			"aria-modal": "true",
			"aria-labelledby": "pad-settings",
			onClick: (event) => event.stopPropagation(),
			className: "max-h-dialog w-full max-w-sm overflow-y-auto rounded-panel bg-surface p-4 shadow-widget",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						id: "pad-settings",
						className: "text-sm font-medium tracking-tight",
						children: "Stile"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						"aria-label": "Close",
						onClick: onClose,
						className: "flex size-11 items-center justify-center rounded-key text-muted hover:bg-key hover:text-fg",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "size-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-sm text-pretty text-muted",
					children: "Drag anywhere that is not a key. Right-click a key to edit, clear, or remove it."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-5 flex gap-2",
					children: [
						2,
						3,
						4
					].map((count) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						"aria-pressed": columns === count,
						onClick: () => onColumns(count),
						className: cn("min-h-11 flex-1 rounded-lg border text-sm", columns === count ? "border-fg text-fg" : "border-line text-muted"),
						children: [count, " columns"]
					}, count))
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-3 flex flex-col gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrefRow, {
						label: "Float",
						hint: "Stays above other windows. Turn it off and it sits with normal apps.",
						on: alwaysOnTop,
						onToggle: () => onAlwaysOnTop(!alwaysOnTop)
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrefRow, {
						label: "Start with Windows",
						hint: "Opens when you sign in",
						on: startWithWindows,
						onToggle: () => onStartWithWindows(!startWithWindows)
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-4 flex flex-wrap gap-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: onSave,
							className: "min-h-11 rounded-key bg-fg px-3 text-sm text-desk",
							children: saved ? "Saved" : "Save"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => {
								if (!confirmReset) {
									setConfirmReset(true);
									return;
								}
								onReset();
							},
							className: "min-h-11 rounded-lg border border-line px-3 text-sm text-muted",
							children: confirmReset ? "Confirm reset" : "Reset settings"
						}),
						onQuit && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: onQuit,
							className: "min-h-11 rounded-lg border border-line px-3 text-sm text-muted",
							children: "Quit"
						})
					]
				})
			]
		})
	});
}
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeckApp, {});
}
//#endregion
export { Home as component };
