//! Maps a UI `KeyboardEvent.code` to a Windows virtual-key for `SendInput`.
//!
//! Platform-neutral so `cargo test` can run on Linux. The `SendInput` call
//! itself stays behind `cfg(windows)` in `lib.rs`. Stile does not depend on
//! the `windows` crate; these are the documented Win32 `VK_*` values.

/// A virtual-key and whether `KEYEVENTF_EXTENDEDKEY` (0x0001) must be set.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WinKey {
    pub vk: u16,
    pub extended: bool,
}

/// Look up the Windows key for a `KeyboardEvent.code` stored by the UI.
pub fn win_key(code: &str) -> Option<WinKey> {
    Some(WinKey {
        vk: vk(code)?,
        extended: is_extended(code),
    })
}

pub fn vk(code: &str) -> Option<u16> {
    if let Some(rest) = code.strip_prefix("Key") {
        let mut chars = rest.chars();
        let ch = chars.next()?;
        if chars.next().is_none() && ch.is_ascii_uppercase() {
            return Some(ch as u16);
        }
    }
    if let Some(rest) = code.strip_prefix("Digit") {
        let mut chars = rest.chars();
        let ch = chars.next()?;
        if chars.next().is_none() && ch.is_ascii_digit() {
            return Some(ch as u16);
        }
    }
    if let Some(rest) = code.strip_prefix('F') {
        if let Ok(n) = rest.parse::<u16>() {
            if (1..=24).contains(&n) {
                return Some(0x70 + n - 1);
            }
        }
    }
    if let Some(rest) = code.strip_prefix("Numpad") {
        let mut chars = rest.chars();
        let ch = chars.next()?;
        if chars.next().is_none() && ch.is_ascii_digit() {
            return Some(0x60 + (ch as u16 - '0' as u16));
        }
    }
    Some(match code {
        "Space" => 0x20,
        "Escape" => 0x1B,
        "Enter" | "NumpadEnter" => 0x0D,
        "Tab" => 0x09,
        "Backspace" => 0x08,
        "Delete" => 0x2E,
        "Insert" => 0x2D,
        "Home" => 0x24,
        "End" => 0x23,
        "PageUp" => 0x21,
        "PageDown" => 0x22,
        "ArrowLeft" => 0x25,
        "ArrowUp" => 0x26,
        "ArrowRight" => 0x27,
        "ArrowDown" => 0x28,
        "BracketLeft" => 0xDB,
        "BracketRight" => 0xDD,
        "Backslash" => 0xDC,
        "Semicolon" => 0xBA,
        "Quote" => 0xDE,
        "Comma" => 0xBC,
        "Period" => 0xBE,
        "Slash" => 0xBF,
        "Minus" => 0xBD,
        "Equal" => 0xBB,
        "Backquote" => 0xC0,
        "NumpadAdd" => 0x6B,
        "NumpadSubtract" => 0x6D,
        "NumpadMultiply" => 0x6A,
        "NumpadDivide" => 0x6F,
        "NumpadDecimal" => 0x6E,
        // Lock and system keys the UI can record.
        "CapsLock" => 0x14,     // VK_CAPITAL
        "NumLock" => 0x90,      // VK_NUMLOCK
        "ScrollLock" => 0x91,   // VK_SCROLL
        "PrintScreen" => 0x2C,  // VK_SNAPSHOT
        "Pause" => 0x13,        // VK_PAUSE
        "ContextMenu" => 0x5D,  // VK_APPS
        // Media. Windows has only the play/pause toggle (VK_MEDIA_PLAY_PAUSE).
        "MediaPlayPause" | "MediaPlay" | "MediaPause" => 0xB3,
        "MediaTrackNext" => 0xB0,      // VK_MEDIA_NEXT_TRACK
        "MediaTrackPrevious" => 0xB1,  // VK_MEDIA_PREV_TRACK
        "MediaStop" => 0xB2,           // VK_MEDIA_STOP
        // Volume. `Volume*` aliases are accepted if a browser uses them as `code`.
        "AudioVolumeMute" | "VolumeMute" => 0xAD, // VK_VOLUME_MUTE
        "AudioVolumeDown" | "VolumeDown" => 0xAE, // VK_VOLUME_DOWN
        "AudioVolumeUp" | "VolumeUp" => 0xAF,     // VK_VOLUME_UP
        // Browser and launch keys.
        "BrowserBack" => 0xA6,
        "BrowserForward" => 0xA7,
        "BrowserRefresh" => 0xA8,
        "BrowserStop" => 0xA9,
        "BrowserSearch" => 0xAA,
        "BrowserFavorites" => 0xAB,
        "BrowserHome" => 0xAC,
        "LaunchMail" => 0xB4,
        "LaunchMediaPlayer" | "MediaSelect" => 0xB5, // VK_LAUNCH_MEDIA_SELECT
        "LaunchApp1" => 0xB6,
        "LaunchApp2" => 0xB7,
        // System keys with a documented Win32 VK (Card 275 / 276).
        "Sleep" => 0x5F,                          // VK_SLEEP, Scan 1 Make 0xE05F
        "Help" => 0x2F,                           // VK_HELP
        // Frontend records KeyboardEvent.code. Chromium/Firefox use
        // "NumpadClear" for HID Keypad Clear. "Clear" is accepted if a
        // browser uses it as `code`. NumLock-off Numpad5 stays "Numpad5".
        "NumpadClear" | "Clear" => 0x0C,          // VK_CLEAR
        _ => return None,
    })
}

/// Keys whose scan code is prefixed with 0xE0, so `KEYEVENTF_EXTENDEDKEY` is required.
pub fn is_extended(code: &str) -> bool {
    matches!(
        code,
        "ArrowLeft"
            | "ArrowUp"
            | "ArrowRight"
            | "ArrowDown"
            | "Insert"
            | "Delete"
            | "Home"
            | "End"
            | "PageUp"
            | "PageDown"
            | "NumpadEnter"
            | "NumpadDivide"
            | "ContextMenu"
            | "PrintScreen"
            | "NumLock"
            | "ControlRight"
            | "AltRight"
            | "MetaLeft"
            | "MetaRight"
            | "MediaPlayPause"
            | "MediaPlay"
            | "MediaPause"
            | "MediaTrackNext"
            | "MediaTrackPrevious"
            | "MediaStop"
            | "AudioVolumeMute"
            | "AudioVolumeUp"
            | "AudioVolumeDown"
            | "VolumeMute"
            | "VolumeUp"
            | "VolumeDown"
            | "BrowserBack"
            | "BrowserForward"
            | "BrowserRefresh"
            | "BrowserStop"
            | "BrowserSearch"
            | "BrowserFavorites"
            | "BrowserHome"
            | "LaunchMail"
            | "LaunchMediaPlayer"
            | "MediaSelect"
            | "LaunchApp1"
            | "LaunchApp2"
            | "Sleep"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn expect(code: &str, vk_code: u16, extended: bool) {
        assert_eq!(
            win_key(code),
            Some(WinKey {
                vk: vk_code,
                extended
            }),
            "{code}"
        );
    }

    #[test]
    fn letters_digits_and_function_keys() {
        expect("KeyA", 0x41, false);
        expect("KeyZ", 0x5A, false);
        expect("Digit0", 0x30, false);
        expect("Digit9", 0x39, false);
        expect("F1", 0x70, false);
        expect("F12", 0x7B, false);
        expect("F13", 0x7C, false);
        expect("F24", 0x87, false);
        assert_eq!(vk("F0"), None);
        assert_eq!(vk("F25"), None);
    }

    #[test]
    fn numpad_keys() {
        expect("Numpad0", 0x60, false);
        expect("Numpad9", 0x69, false);
        expect("NumpadAdd", 0x6B, false);
        expect("NumpadSubtract", 0x6D, false);
        expect("NumpadMultiply", 0x6A, false);
        expect("NumpadDecimal", 0x6E, false);
        expect("NumpadDivide", 0x6F, true);
        // Same VK as Enter, but the keypad Enter is extended.
        expect("Enter", 0x0D, false);
        expect("NumpadEnter", 0x0D, true);
    }

    #[test]
    fn navigation_and_editing_are_extended() {
        expect("Insert", 0x2D, true);
        expect("Delete", 0x2E, true);
        expect("Home", 0x24, true);
        expect("End", 0x23, true);
        expect("PageUp", 0x21, true);
        expect("PageDown", 0x22, true);
        expect("ArrowLeft", 0x25, true);
        expect("ArrowUp", 0x26, true);
        expect("ArrowRight", 0x27, true);
        expect("ArrowDown", 0x28, true);
    }

    #[test]
    fn lock_and_system_keys() {
        expect("CapsLock", 0x14, false);
        expect("NumLock", 0x90, true);
        expect("ScrollLock", 0x91, false);
        expect("PrintScreen", 0x2C, true);
        expect("Pause", 0x13, false);
        expect("ContextMenu", 0x5D, true);
        expect("Sleep", 0x5F, true);
        expect("Help", 0x2F, false);
        expect("NumpadClear", 0x0C, false);
        expect("Clear", 0x0C, false);
    }

    #[test]
    fn media_and_volume_keys() {
        expect("MediaPlayPause", 0xB3, true);
        expect("MediaPlay", 0xB3, true);
        expect("MediaPause", 0xB3, true);
        expect("MediaTrackNext", 0xB0, true);
        expect("MediaTrackPrevious", 0xB1, true);
        expect("MediaStop", 0xB2, true);
        expect("AudioVolumeMute", 0xAD, true);
        expect("AudioVolumeDown", 0xAE, true);
        expect("AudioVolumeUp", 0xAF, true);
        expect("VolumeMute", 0xAD, true);
        expect("VolumeDown", 0xAE, true);
        expect("VolumeUp", 0xAF, true);
    }

    #[test]
    fn browser_and_launch_keys() {
        expect("BrowserBack", 0xA6, true);
        expect("BrowserForward", 0xA7, true);
        expect("BrowserRefresh", 0xA8, true);
        expect("BrowserStop", 0xA9, true);
        expect("BrowserSearch", 0xAA, true);
        expect("BrowserFavorites", 0xAB, true);
        expect("BrowserHome", 0xAC, true);
        expect("LaunchMail", 0xB4, true);
        expect("LaunchMediaPlayer", 0xB5, true);
        expect("MediaSelect", 0xB5, true);
        expect("LaunchApp1", 0xB6, true);
        expect("LaunchApp2", 0xB7, true);
    }

    #[test]
    fn punctuation_and_space_are_unchanged() {
        expect("Space", 0x20, false);
        expect("Escape", 0x1B, false);
        expect("Tab", 0x09, false);
        expect("Backspace", 0x08, false);
        expect("BracketLeft", 0xDB, false);
        expect("Minus", 0xBD, false);
        expect("Equal", 0xBB, false);
        expect("Backquote", 0xC0, false);
    }

    #[test]
    fn unmapped_codes_that_sendinput_cannot_send() {
        // No virtual-key: firmware-only, or no Win32 VK.
        for code in [
            "Fn",
            "FnLock",
            "MediaFastForward",
            "MediaRewind",
            "MediaRecord",
            "Power",
            "WakeUp",
            "NumpadEqual",
            "NumpadComma",
            "IntlRo",
            "IntlYen",
        ] {
            assert_eq!(win_key(code), None, "{code} should stay unmapped");
        }
        assert_eq!(win_key("NotAKey"), None);
        assert_eq!(win_key(""), None);
    }

    #[test]
    fn right_modifiers_are_extended_when_named() {
        // Recorded combos store left/right as booleans, not these codes.
        // The flag is still correct if the names are ever sent directly.
        assert!(is_extended("ControlRight"));
        assert!(is_extended("AltRight"));
        assert!(!is_extended("ControlLeft"));
        assert!(!is_extended("AltLeft"));
        assert!(!is_extended("ShiftRight"));
    }
}
