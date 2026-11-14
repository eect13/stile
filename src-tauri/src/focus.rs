//! Platform-neutral rules for the Windows foreground hook and focus retry.

/// Remember this hwnd as the send target only when it belongs to another process.
pub fn should_remember_foreground(hwnd: isize, window_pid: u32, our_pid: u32) -> bool {
    hwnd != 0 && window_pid != 0 && window_pid != our_pid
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
}
