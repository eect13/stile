import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { blankPads, face, MAX_PADS, type Pad } from "@/lib/pad-data";
import type { Combo } from "@/lib/keys";
import { applyPadCombo, migrateStorageKey, STORAGE_KEY, type PadPos } from "@/lib/pad-pos";

export type { PadPos } from "@/lib/pad-pos";

type PadState = {
  pads: Pad[];
  columns: 2 | 3 | 4;
  armed: boolean;
  alwaysOnTop: boolean;
  startWithWindows: boolean;
  editing: boolean;
  selectedId: string | null;
  capture: boolean;
  litId: string | null;
  pressSeq: number;
  lastFace: string;
  position: PadPos | null;
  nativePosition: PadPos | null;
  toggleArmed: () => void;
  toggleEditing: () => void;
  setColumns: (columns: 2 | 3 | 4) => void;
  setAlwaysOnTop: (on: boolean) => void;
  setStartWithWindows: (on: boolean) => void;
  setPosition: (position: PadPos) => void;
  setNativePosition: (position: PadPos | null) => void;
  select: (id: string | null) => void;
  editPad: (id: string) => void;
  setCapture: (capture: boolean) => void;
  setCombo: (id: string, combo: Combo | null) => void;
  setText: (id: string, text: string) => void;
  addPad: () => void;
  removePad: (id: string) => void;
  movePad: (id: string, dir: -1 | 1) => void;
  press: (id: string) => void;
  reset: () => void;
};

function memoryStorage(): Storage {
  const bag = new Map<string, string>();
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
    },
  };
}

function browserStorage(): Storage {
  if (typeof window === "undefined") return memoryStorage();
  migrateStorageKey(localStorage);
  return localStorage;
}

function isPad(value: unknown): value is Pad {
  if (!value || typeof value !== "object") return false;
  const pad = value as Pad;
  if (typeof pad.id !== "string" || typeof pad.text !== "string") return false;
  if (pad.combo === null) return true;
  if (!pad.combo || typeof pad.combo !== "object") return false;
  return typeof pad.combo.code === "string";
}

function keptPads(value: unknown): Pad[] {
  if (!Array.isArray(value)) return blankPads();
  const pads = value.filter(isPad).slice(0, MAX_PADS);
  return pads.length > 0 ? pads : blankPads();
}

function keptColumns(value: unknown): 2 | 3 | 4 {
  return value === 3 || value === 4 ? value : 2;
}

function keptPosition(value: unknown): PadPos | null {
  if (!value || typeof value !== "object") return null;
  const spot = value as PadPos;
  if (!Number.isFinite(spot.x) || !Number.isFinite(spot.y)) return null;
  return { x: spot.x, y: spot.y };
}

let extra = 0;

function nextId(): string {
  extra += 1;
  return `key-${Date.now().toString(36)}-${extra}`;
}

export const usePad = create<PadState>()(
  persist(
    (set, get) => ({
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
      nativePosition: null,

      toggleArmed: () => set((state) => ({ armed: !state.armed })),

      toggleEditing: () =>
        set((state) => ({
          editing: !state.editing,
          capture: false,
          selectedId: state.editing ? null : state.selectedId,
        })),

      setColumns: (columns) => set({ columns }),

      setAlwaysOnTop: (on) => set({ alwaysOnTop: on }),

      setStartWithWindows: (on) => set({ startWithWindows: on }),

      setPosition: (position) => set({ position }),

      setNativePosition: (nativePosition) => set({ nativePosition }),

      select: (id) => set({ selectedId: id, capture: false }),

      editPad: (id) => set({ selectedId: id, editing: true, capture: true }),

      setCapture: (capture) => set({ capture }),

      setCombo: (id, combo) =>
        set((state) => ({
          capture: false,
          pads: state.pads.map((pad) => (pad.id === id ? applyPadCombo(pad, combo) : pad)),
        })),

      setText: (id, text) =>
        set((state) => ({
          pads: state.pads.map((pad) =>
            pad.id === id ? { ...pad, text: text.slice(0, 48) } : pad,
          ),
        })),

      addPad: () => {
        const pads = get().pads;
        if (pads.length >= MAX_PADS) return;
        const created: Pad = { id: nextId(), combo: null, text: "" };
        set({
          pads: [...pads, created],
          selectedId: created.id,
          editing: true,
          capture: true,
        });
      },

      removePad: (id) =>
        set((state) => ({
          pads: state.pads.length <= 1 ? state.pads : state.pads.filter((pad) => pad.id !== id),
          selectedId: state.selectedId === id ? null : state.selectedId,
          capture: state.selectedId === id ? false : state.capture,
        })),

      movePad: (id, dir) =>
        set((state) => {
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
          lastFace: shown,
        });
      },

      reset: () =>
        set({
          pads: blankPads(),
          columns: 2,
          position: null,
          nativePosition: null,
          selectedId: null,
          capture: false,
          editing: false,
          armed: true,
          alwaysOnTop: true,
          startWithWindows: false,
          litId: null,
          lastFace: "",
        }),
    }),
    {
      name: STORAGE_KEY,
      skipHydration: true,
      storage: createJSONStorage(browserStorage),
      merge: (persisted, current) => {
        const saved =
          persisted && typeof persisted === "object" ? (persisted as Partial<PadState>) : {};
        return {
          ...current,
          pads: keptPads(saved.pads),
          columns: keptColumns(saved.columns),
          armed: typeof saved.armed === "boolean" ? saved.armed : current.armed,
          alwaysOnTop:
            typeof saved.alwaysOnTop === "boolean" ? saved.alwaysOnTop : current.alwaysOnTop,
          startWithWindows:
            typeof saved.startWithWindows === "boolean"
              ? saved.startWithWindows
              : current.startWithWindows,
          position: keptPosition(saved.position),
          nativePosition: keptPosition(saved.nativePosition),
        };
      },
      partialize: (state) => ({
        pads: state.pads,
        columns: state.columns,
        armed: state.armed,
        alwaysOnTop: state.alwaysOnTop,
        startWithWindows: state.startWithWindows,
        position: state.position,
        nativePosition: state.nativePosition,
      }),
    },
  ),
);
