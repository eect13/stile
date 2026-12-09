import type { ReactNode } from "react";
import { GripVertical, Minus, Pencil, Power, Settings, X } from "lucide-react";
import { cn } from "@/lib/cn";

type HeaderBarProps = {
  native: boolean;
  editing: boolean;
  armed: boolean;
  settingsOpen: boolean;
  clickGuard: { current: boolean };
  onToggleEditing: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onToggleArmed: () => void;
  onMinimize: () => void;
  onClose: () => void;
};

export function HeaderBar({
  native,
  editing,
  armed,
  settingsOpen,
  clickGuard,
  onToggleEditing,
  onOpenSettings,
  onCloseSettings,
  onToggleArmed,
  onMinimize,
  onClose,
}: HeaderBarProps) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <div
        aria-label="Drag Stile window"
        className="flex min-h-8 flex-1 cursor-grab items-center gap-1.5 rounded-key px-1.5 text-fg transition-colors hover:bg-key/50 active:cursor-grabbing touch-none"
      >
        <GripVertical
          className="pointer-events-none size-4 shrink-0 text-muted/70"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <StileMark className="pointer-events-none size-4 shrink-0 text-fg" />
        <span className="pointer-events-none text-sm font-medium tracking-tight">
          {settingsOpen && native ? "Settings" : "Stile"}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {settingsOpen && native ? (
          <IconButton clickGuard={clickGuard} label="Close settings" onClick={onCloseSettings}>
            <X className="size-4" strokeWidth={1.75} />
          </IconButton>
        ) : (
          <>
            <IconButton
              clickGuard={clickGuard}
              label={editing ? "Done editing" : "Edit keys"}
              pressed={editing}
              onClick={onToggleEditing}
            >
              <Pencil className="size-4" strokeWidth={1.75} />
            </IconButton>
            <IconButton clickGuard={clickGuard} label="Settings" onClick={onOpenSettings}>
              <Settings className="size-4" strokeWidth={1.75} />
            </IconButton>
            <IconButton
              clickGuard={clickGuard}
              label={armed ? "Turn pad off" : "Turn pad on"}
              pressed={armed}
              onClick={onToggleArmed}
            >
              <Power className="size-4" strokeWidth={1.75} />
            </IconButton>
            {native && (
              <>
                <IconButton clickGuard={clickGuard} label="Minimize" onClick={onMinimize}>
                  <Minus className="size-4" strokeWidth={1.75} />
                </IconButton>
                <IconButton clickGuard={clickGuard} label="Close Stile" danger onClick={onClose}>
                  <X className="size-4" strokeWidth={1.75} />
                </IconButton>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  pressed,
  danger,
  children,
  clickGuard,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  danger?: boolean;
  children: ReactNode;
  clickGuard?: { current: boolean };
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={() => {
        if (clickGuard?.current) return;
        onClick();
      }}
      className={cn(
        "flex size-8 items-center justify-center rounded-key transition-colors",
        danger
          ? "text-muted hover:bg-red-500/20 hover:text-red-300 active:bg-red-500/30"
          : pressed
            ? "text-fg hover:bg-key active:bg-key-2"
            : "text-muted hover:bg-key hover:text-fg active:bg-key-2 active:text-fg",
      )}
    >
      {children}
    </button>
  );
}

function StileMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="14"
        height="14"
        rx="3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M8 1v14" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
