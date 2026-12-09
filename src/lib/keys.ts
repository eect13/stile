export type Combo = {
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  meta: boolean;
  code: string;
};

const MODIFIERS = new Set([
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
]);

const LABELS: Record<string, string> = {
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
  NumpadDecimal: "Num.",
  CapsLock: "Caps Lock",
  NumLock: "Num Lock",
  ScrollLock: "Scroll Lock",
  PrintScreen: "Print Screen",
  Pause: "Pause",
  ContextMenu: "Menu",
  MediaPlayPause: "Play/Pause",
  MediaPlay: "Play",
  MediaPause: "Media Pause",
  MediaTrackNext: "Next Track",
  MediaTrackPrevious: "Previous Track",
  MediaStop: "Stop",
  AudioVolumeMute: "Volume Mute",
  VolumeMute: "Volume Mute",
  AudioVolumeDown: "Volume Down",
  VolumeDown: "Volume Down",
  AudioVolumeUp: "Volume Up",
  VolumeUp: "Volume Up",
  BrowserBack: "Back",
  BrowserForward: "Forward",
  BrowserRefresh: "Refresh",
  BrowserStop: "Browser Stop",
  BrowserSearch: "Search",
  BrowserFavorites: "Favorites",
  BrowserHome: "Browser Home",
  LaunchMail: "Mail",
  LaunchMediaPlayer: "Media Player",
  MediaSelect: "Media Player",
  LaunchApp1: "App 1",
  LaunchApp2: "App 2",
  Sleep: "Sleep",
  Help: "Help",
  NumpadClear: "Num Clear",
  Clear: "Clear",
};

export function combo(
  code: string,
  mods: { ctrl?: boolean; shift?: boolean; alt?: boolean; meta?: boolean } = {},
): Combo {
  return {
    code,
    ctrl: !!mods.ctrl,
    shift: !!mods.shift,
    alt: !!mods.alt,
    meta: !!mods.meta,
  };
}

export function isModifierCode(code: string): boolean {
  return MODIFIERS.has(code);
}

export function eventToCombo(event: KeyboardEvent): Combo | null {
  if (event.repeat || isModifierCode(event.code)) return null;
  if (!event.code) return null;
  return combo(event.code, {
    ctrl: event.ctrlKey,
    shift: event.shiftKey,
    alt: event.altKey,
    meta: event.metaKey,
  });
}

export function keyLabel(code: string): string {
  if (LABELS[code]) return LABELS[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^Numpad[0-9]$/.test(code)) return `Num${code.slice(6)}`;
  if (/^F\d{1,2}$/.test(code)) return code;
  return code;
}

export function formatCombo(value: Combo | null): string {
  if (!value) return "";
  const parts: string[] = [];
  if (value.ctrl) parts.push("Ctrl");
  if (value.shift) parts.push("Shift");
  if (value.alt) parts.push("Alt");
  if (value.meta) parts.push("Win");
  parts.push(keyLabel(value.code));
  return parts.join("+");
}

export function comboId(value: Combo | null): string {
  if (!value) return "";
  return [value.ctrl, value.shift, value.alt, value.meta, value.code].join("|");
}

export function sameCombo(a: Combo | null, b: Combo | null): boolean {
  if (!a || !b) return false;
  return comboId(a) === comboId(b);
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
}
