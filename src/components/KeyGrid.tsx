import { cn } from "@/lib/cn";
import { face, type Pad } from "@/lib/pad-data";

type KeyGridProps = {
  pads: Pad[];
  columns: 2 | 3 | 4;
  native: boolean;
  armed: boolean;
  editing: boolean;
  selectedId: string | null;
  litId: string | null;
  capture: boolean;
  menuPadId: string | null;
  onKeyClick: (pad: Pad, element: HTMLButtonElement) => void;
  onKeyContextMenu: (pad: Pad, x: number, y: number) => void;
};

export function KeyGrid({
  pads,
  columns,
  native,
  armed,
  editing,
  selectedId,
  litId,
  capture,
  menuPadId,
  onKeyClick,
  onKeyContextMenu,
}: KeyGridProps) {
  return (
    <div
      className={cn(
        "grid gap-2",
        columns === 2 && "grid-cols-2",
        columns === 3 && (native ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3"),
        columns === 4 && (native ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4"),
        !armed && "opacity-40",
      )}
    >
      {pads.map((pad) => {
        const shown = face(pad);
        return (
          <button
            key={pad.id}
            type="button"
            data-key
            aria-pressed={editing && pad.id === selectedId}
            aria-label={shown || "Blank"}
            onContextMenu={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onKeyContextMenu(pad, event.clientX, event.clientY);
            }}
            onClick={(event) => onKeyClick(pad, event.currentTarget)}
            className={cn(
              "grid min-h-14 w-full place-items-center rounded-key border px-2 text-center text-sm text-fg transition-colors",
              litId === pad.id ? "border-fg bg-key-2" : "border-line bg-key hover:bg-key-2",
              editing && pad.id === selectedId && "border-fg",
              menuPadId === pad.id && "border-fg",
              capture && pad.id === selectedId && "listen",
            )}
          >
            <span className="key-face">{shown}</span>
          </button>
        );
      })}
    </div>
  );
}
