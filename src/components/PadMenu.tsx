import { useEffect, type RefObject } from "react";
import { face, MAX_PADS, type Pad } from "@/lib/pad-data";

function menuItems(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)")];
}

function MenuItem({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-9 w-full items-center rounded-key px-3 text-left text-sm enabled:hover:bg-key disabled:opacity-40"
    >
      {label}
    </button>
  );
}

type PadMenuProps = {
  menuRef: RefObject<HTMLDivElement | null>;
  x: number;
  y: number;
  pad: Pad | null;
  index: number;
  count: number;
  editing: boolean;
  armed: boolean;
  onEdit: () => void;
  onRecord: () => void;
  onClear: () => void;
  onMove: (dir: -1 | 1) => void;
  onAdd: () => void;
  onRemove: () => void;
  onToggleEdit: () => void;
  onSettings: () => void;
  onToggleArmed: () => void;
};

export function PadMenu({
  menuRef,
  x,
  y,
  pad,
  index,
  count,
  editing,
  armed,
  onEdit,
  onRecord,
  onClear,
  onMove,
  onAdd,
  onRemove,
  onToggleEdit,
  onSettings,
  onToggleArmed,
}: PadMenuProps) {
  useEffect(() => {
    menuItems(menuRef.current)[0]?.focus();
  }, [menuRef, x, y, pad?.id]);

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={pad ? face(pad) || "Blank" : "Stile"}
      className="pad-menu"
      style={{ left: x, top: y }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        const items = menuItems(event.currentTarget);
        if (items.length === 0) return;
        const activeIdx = items.indexOf(document.activeElement as HTMLElement);
        let next = activeIdx;
        if (event.code === "ArrowDown") next = (Math.max(activeIdx, -1) + 1) % items.length;
        else if (event.code === "ArrowUp") next = (activeIdx - 1 + items.length) % items.length;
        else if (event.code === "Home") next = 0;
        else if (event.code === "End") next = items.length - 1;
        else return;
        event.preventDefault();
        items[next]?.focus();
      }}
    >
      {pad ? (
        <>
          <MenuItem label="Edit" onClick={onEdit} />
          <MenuItem label="Record" onClick={onRecord} />
          <MenuItem label="Clear" onClick={onClear} />
          <div className="my-1 h-px bg-line" role="separator" />
          <MenuItem label="Move earlier" disabled={index <= 0} onClick={() => onMove(-1)} />
          <MenuItem
            label="Move later"
            disabled={index < 0 || index >= count - 1}
            onClick={() => onMove(1)}
          />
          <div className="my-1 h-px bg-line" role="separator" />
          <MenuItem label="Add" disabled={count >= MAX_PADS} onClick={onAdd} />
          <MenuItem label="Remove" disabled={count <= 1} onClick={onRemove} />
        </>
      ) : (
        <>
          <MenuItem label="Add key" disabled={count >= MAX_PADS} onClick={onAdd} />
          <MenuItem label={editing ? "Done editing" : "Edit keys"} onClick={onToggleEdit} />
          <MenuItem label="Settings" onClick={onSettings} />
          <div className="my-1 h-px bg-line" role="separator" />
          <MenuItem label={armed ? "Turn pad off" : "Turn pad on"} onClick={onToggleArmed} />
        </>
      )}
    </div>
  );
}
