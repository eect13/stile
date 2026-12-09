import { cn } from "@/lib/cn";
import { face, type Pad } from "@/lib/pad-data";
import { formatCombo } from "@/lib/keys";

type KeyEditorProps = {
  pad: Pad;
  capture: boolean;
  atStart: boolean;
  atEnd: boolean;
  onCapture: () => void;
  onText: (value: string) => void;
  onClear: () => void;
  onAssign: (code: string) => void;
  onMove: (dir: -1 | 1) => void;
};

export function KeyEditor({
  pad,
  capture,
  atStart,
  atEnd,
  onCapture,
  onText,
  onClear,
  onAssign,
  onMove,
}: KeyEditorProps) {
  const shown = face(pad) || "Blank";
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-key bg-key p-3">
      <p className="text-sm font-medium leading-none">{shown}</p>
      {pad.combo && <p className="text-sm text-muted">Presses {formatCombo(pad.combo)}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onCapture}
          className={cn(
            "min-h-10 rounded-lg border px-3 text-sm",
            capture ? "border-fg text-fg" : "border-line text-muted hover:text-fg",
          )}
        >
          {capture ? "Listening" : "Record key"}
        </button>
        <button
          type="button"
          onClick={onClear}
          className="min-h-10 rounded-lg border border-line px-3 text-sm text-muted hover:text-fg"
        >
          Clear
        </button>
        <button
          type="button"
          data-capture-pass
          aria-label="Assign Esc key"
          onClick={() => onAssign("Escape")}
          className="min-h-10 rounded-lg border border-line px-3 text-sm text-muted hover:text-fg"
        >
          Assign Esc key
        </button>
        <button
          type="button"
          data-capture-pass
          aria-label="Assign Backspace key"
          onClick={() => onAssign("Backspace")}
          className="min-h-10 rounded-lg border border-line px-3 text-sm text-muted hover:text-fg"
        >
          Assign Backspace key
        </button>
      </div>
      {capture && (
        <p className="text-sm text-muted">
          Press the shortcut. Esc cancels. Backspace clears. Use Assign Esc key or Assign Backspace
          key to assign those keys.
        </p>
      )}
      <label className="flex flex-col gap-2 text-sm">
        <span className="text-muted">Label</span>
        <input
          value={pad.text}
          maxLength={48}
          placeholder={formatCombo(pad.combo) || "Label"}
          onFocus={() => {
            if (capture) onCapture();
          }}
          onChange={(event) => onText(event.target.value)}
          className="rounded-key border border-line bg-desk px-3 py-2 outline-none focus:border-fg"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={atStart}
          onClick={() => onMove(-1)}
          className="min-h-10 rounded-lg border border-line px-3 text-sm disabled:opacity-40"
        >
          Move left
        </button>
        <button
          type="button"
          disabled={atEnd}
          onClick={() => onMove(1)}
          className="min-h-10 rounded-lg border border-line px-3 text-sm disabled:opacity-40"
        >
          Move right
        </button>
      </div>
    </div>
  );
}
