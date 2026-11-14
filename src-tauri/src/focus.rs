//! Platform-neutral rules for the Windows foreground hook and focus retry.

/// Remember this hwnd as the send target only when it belongs to another process.
pub fn should_remember_foreground(hwnd: isize, window_pid: u32, our_pid: u32) -> bool {
    hwnd != 0 && window_pid != 0 && window_pid != our_pid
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

/// After one `SetForegroundWindow` try.
/// Ready only when `GetForegroundWindow` already equals the target.
/// A missing target, or a mismatch on the last try, gives up so the key is not sent.
pub fn focus_tick(target: isize, set_ok: bool, foreground: isize, attempt_index: u32) -> FocusTick {
    if target == 0 {
        return FocusTick::GiveUp;
    }
    if foreground == target {
        let _ = set_ok;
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
        assert!(!should_remember_foreground(0, 100, 50));
        assert!(!should_remember_foreground(1, 0, 50));
        assert!(!should_remember_foreground(1, 50, 50));
    }

    #[test]
    fn keeps_another_process_window() {
        assert!(should_remember_foreground(0x100, 99, 50));
    }

    #[test]
    fn missing_target_gives_up() {
        assert_eq!(focus_tick(0, true, 0x200, 0), FocusTick::GiveUp);
        assert_eq!(focus_tick(0, false, 0, 0), FocusTick::GiveUp);
    }

    #[test]
    fn ready_when_foreground_is_the_target() {
        assert_eq!(focus_tick(0x200, true, 0x200, 0), FocusTick::Ready);
        // Already focused: send even if SetForegroundWindow returned false.
        assert_eq!(focus_tick(0x200, false, 0x200, 4), FocusTick::Ready);
    }

    #[test]
    fn retries_a_mismatch_until_the_last_try() {
        assert_eq!(focus_tick(0x200, true, 0x100, 0), FocusTick::Retry);
        assert_eq!(focus_tick(0x200, false, 0x100, 3), FocusTick::Retry);
        assert_eq!(focus_tick(0x200, true, 0x100, 4), FocusTick::GiveUp);
        assert_eq!(u64::from(FOCUS_ATTEMPTS) * FOCUS_STEP_MS, 50);
    }
}
