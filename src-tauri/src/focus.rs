//! Platform-neutral rules for the Windows foreground hook and focus retry.

/// Windows shell / taskbar / tray classes that should never overwrite the last-used app.
pub fn is_ignored_shell_class(class_name: &str) -> bool {
    matches!(
        class_name,
        "Shell_TrayWnd"
            | "Shell_SecondaryTrayWnd"
            | "NotifyIconOverflowWindow"
            | "TopLevelWindowForOverflowXamlIsland"
            | "TaskListThumbnailWnd"
            | "Progman"
            | "WorkerW"
    )
}

/// Remember this hwnd as the send target only when it belongs to another process
/// and is not a Windows taskbar/desktop shell window.
pub fn should_remember_foreground(
    hwnd: isize,
    window_pid: u32,
    our_pid: u32,
    class_name: &str,
) -> bool {
    hwnd != 0 && window_pid != 0 && window_pid != our_pid && !is_ignored_shell_class(class_name)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FocusTick {
    Ready,
    Retry,
    GiveUp,
}

/// Five tries, 10 ms apart: 50 ms or less in total.
pub const FOCUS_ATTEMPTS: u32 = 5;
pub const FOCUS_STEP_MS: u64 = 10;
/// Pause after a successful switch so the target can finish activating.
pub const FOCUS_SETTLE_MS: u64 = 40;

/// Settle only when the target was not already in front before the first try.
pub fn needs_focus_settle(initial_foreground: isize, target: isize) -> bool {
    target != 0 && initial_foreground != target
}

/// After one `SetForegroundWindow` try.
/// Ready only when `GetForegroundWindow` already equals the target.
/// A missing target, or a mismatch on the last try, gives up so the key is not sent.
pub fn focus_tick(target: isize, foreground: isize, attempt_index: u32) -> FocusTick {
    if target == 0 {
        return FocusTick::GiveUp;
    }
    if foreground == target {
        return FocusTick::Ready;
    }
    if attempt_index + 1 >= FOCUS_ATTEMPTS {
        return FocusTick::GiveUp;
    }
    FocusTick::Retry
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ignores_null_own_and_unknown_windows() {
        assert!(!should_remember_foreground(0, 100, 50, "Notepad"));
        assert!(!should_remember_foreground(1, 0, 50, "Notepad"));
        assert!(!should_remember_foreground(1, 50, 50, "Notepad"));
    }

    #[test]
    fn ignores_taskbar_and_desktop_shell_windows() {
        assert!(!should_remember_foreground(0x100, 99, 50, "Shell_TrayWnd"));
        assert!(!should_remember_foreground(
            0x100,
            99,
            50,
            "Shell_SecondaryTrayWnd"
        ));
        assert!(!should_remember_foreground(
            0x100,
            99,
            50,
            "NotifyIconOverflowWindow"
        ));
        assert!(!should_remember_foreground(0x100, 99, 50, "Progman"));
        assert!(!should_remember_foreground(0x100, 99, 50, "WorkerW"));
    }

    #[test]
    fn keeps_another_process_window() {
        assert!(should_remember_foreground(0x100, 99, 50, "Notepad"));
        assert!(should_remember_foreground(0x100, 99, 50, ""));
    }

    #[test]
    fn missing_target_gives_up() {
        assert_eq!(focus_tick(0, 0x200, 0), FocusTick::GiveUp);
        assert_eq!(focus_tick(0, 0, 0), FocusTick::GiveUp);
    }

    #[test]
    fn ready_when_foreground_is_the_target() {
        assert_eq!(focus_tick(0x200, 0x200, 0), FocusTick::Ready);
        assert_eq!(focus_tick(0x200, 0x200, 4), FocusTick::Ready);
    }

    #[test]
    fn retries_a_mismatch_until_the_last_try() {
        assert_eq!(focus_tick(0x200, 0x100, 0), FocusTick::Retry);
        assert_eq!(focus_tick(0x200, 0x100, 3), FocusTick::Retry);
        assert_eq!(focus_tick(0x200, 0x100, 4), FocusTick::GiveUp);
        assert_eq!(u64::from(FOCUS_ATTEMPTS) * FOCUS_STEP_MS, 50);
    }

    #[test]
    fn settle_only_when_focus_had_to_move() {
        assert!(needs_focus_settle(0x100, 0x200));
        assert!(!needs_focus_settle(0x200, 0x200));
        assert!(!needs_focus_settle(0x100, 0));
        assert_eq!(FOCUS_SETTLE_MS, 40);
    }
}
