use serde::Deserialize;

#[cfg(desktop)]
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(all(windows, target_pointer_width = "64"))]
use std::sync::Mutex;
#[cfg(all(windows, target_pointer_width = "64"))]
use std::time::Duration;

#[cfg(all(windows, target_pointer_width = "64"))]
use raw_window_handle::{HasWindowHandle, RawWindowHandle};
use tauri::Manager;

#[cfg(desktop)]
static QUITTING: AtomicBool = AtomicBool::new(false);

#[derive(Deserialize)]
struct Combo {
    ctrl: bool,
    shift: bool,
    alt: bool,
    meta: bool,
    code: String,
}

#[cfg(all(windows, target_pointer_width = "64"))]
static PREVIOUS: Mutex<isize> = Mutex::new(0);

#[tauri::command]
fn press_combo(combo: Combo) -> Result<(), String> {
    #[cfg(all(windows, target_pointer_width = "64"))]
    {
        return send_combo(&combo);
    }
    #[cfg(not(all(windows, target_pointer_width = "64")))]
    {
        let _ = combo;
        Err("Key press only works in the Windows app.".into())
    }
}

#[tauri::command]
fn hide_window(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("main") {
        win.minimize().map_err(|err| err.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn fit_window(window: tauri::WebviewWindow, width: f64, height: f64) -> Result<(), String> {
    let width = width.clamp(280.0, 760.0);
    let height = height.clamp(96.0, 900.0);
    window
        .set_size(tauri::Size::Logical(tauri::LogicalSize::new(width, height)))
        .map_err(|err| err.to_string())
}

#[tauri::command]
fn set_always_on_top(app: tauri::AppHandle, on: bool) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("main") {
        win.set_always_on_top(on).map_err(|err| err.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn set_open_at_login(app: tauri::AppHandle, on: bool) -> Result<(), String> {
    #[cfg(desktop)]
    {
        use tauri_plugin_autostart::ManagerExt;
        let launch = app.autolaunch();
        return if on {
            launch.enable().map_err(|err| err.to_string())
        } else {
            launch.disable().map_err(|err| err.to_string())
        };
    }
    #[cfg(not(desktop))]
    {
        let _ = (app, on);
        Err("Start with Windows only works in the Windows app.".into())
    }
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    #[cfg(desktop)]
    QUITTING.store(true, Ordering::SeqCst);
    app.exit(0);
}

fn reveal(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

#[cfg(desktop)]
fn install_shell(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem};
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

    if let Some(win) = app.get_webview_window("main") {
        let hidden = win.clone();
        win.on_window_event(move |event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if QUITTING.load(Ordering::SeqCst) {
                    return;
                }
                api.prevent_close();
                let _ = hidden.minimize();
            }
        });
    }

    let show = MenuItem::with_id(app, "show", "Show Stile", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quit])?;
    let icon = app.default_window_icon().cloned().expect("Stile window icon");
    TrayIconBuilder::with_id("stile")
        .icon(icon)
        .tooltip("Stile")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => reveal(app),
            "quit" => {
                QUITTING.store(true, Ordering::SeqCst);
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                reveal(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn vk(code: &str) -> Option<u16> {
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
        _ => return None,
    })
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn is_extended(code: u16) -> bool {
    matches!(code, 0x21..=0x28 | 0x2D | 0x2E | 0x5B | 0x5C | 0x6F)
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn send_combo(combo: &Combo) -> Result<(), String> {
    let key = vk(&combo.code).ok_or_else(|| format!("No Windows key for {}", combo.code))?;
    let previous = PREVIOUS.lock().unwrap_or_else(|err| err.into_inner());
    let target = *previous;
    drop(previous);
    if target != 0 {
        unsafe { SetForegroundWindow(target as *mut core::ffi::c_void) };
        std::thread::sleep(Duration::from_millis(40));
    }
    let mut downs = Vec::with_capacity(6);
    if combo.ctrl {
        downs.push(0x11);
    }
    if combo.shift {
        downs.push(0x10);
    }
    if combo.alt {
        downs.push(0x12);
    }
    if combo.meta {
        downs.push(0x5B);
    }
    downs.push(key);
    let mut inputs = Vec::with_capacity(downs.len() * 2);
    for code in &downs {
        inputs.push(key_event(*code, false));
    }
    for code in downs.iter().rev() {
        inputs.push(key_event(*code, true));
    }
    let sent = unsafe { SendInput(inputs.len() as u32, inputs.as_ptr(), std::mem::size_of::<Input>() as i32) };
    if sent != inputs.len() as u32 {
        return Err("Windows did not take the key.".into());
    }
    Ok(())
}

#[cfg(all(windows, target_pointer_width = "64"))]
const KEYUP: u32 = 0x0002;
#[cfg(all(windows, target_pointer_width = "64"))]
const EXTENDED: u32 = 0x0001;

#[cfg(all(windows, target_pointer_width = "64"))]
#[repr(C)]
struct Input {
    kind: u32,
    _pad0: u32,
    vk: u16,
    scan: u16,
    flags: u32,
    time: u32,
    _pad1: u32,
    extra: usize,
    _tail: [u8; 8],
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn key_event(code: u16, up: bool) -> Input {
    let scan = unsafe { MapVirtualKeyW(code as u32, 0) } as u16;
    let mut flags = if up { KEYUP } else { 0 };
    if is_extended(code) {
        flags |= EXTENDED;
    }
    Input {
        kind: 1,
        _pad0: 0,
        vk: code,
        scan,
        flags,
        time: 0,
        _pad1: 0,
        extra: 0,
        _tail: [0; 8],
    }
}

#[cfg(all(windows, target_pointer_width = "64"))]
#[link(name = "user32")]
extern "system" {
    fn SendInput(count: u32, inputs: *const Input, size: i32) -> u32;
    fn MapVirtualKeyW(code: u32, map: u32) -> u32;
    fn GetForegroundWindow() -> *mut core::ffi::c_void;
    fn SetForegroundWindow(hwnd: *mut core::ffi::c_void) -> i32;
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn remember_other(our: isize) {
    let fg = unsafe { GetForegroundWindow() } as isize;
    if fg == 0 || fg == our {
        return;
    }
    if let Ok(mut slot) = PREVIOUS.lock() {
        *slot = fg;
    }
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn watch_foreground(our: isize) {
    std::thread::spawn(move || {
        loop {
            remember_other(our);
            std::thread::sleep(Duration::from_millis(150));
        }
    });
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn window_hwnd(win: &tauri::WebviewWindow) -> Option<isize> {
    let handle = win.window_handle().ok()?;
    let RawWindowHandle::Win32(raw) = handle.as_raw() else {
        return None;
    };
    Some(raw.hwnd.get())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                reveal(app);
            }))
            .plugin(tauri_plugin_autostart::init(
                tauri_plugin_autostart::MacosLauncher::LaunchAgent,
                None,
            ));
    }

    builder
        .invoke_handler(tauri::generate_handler![
            press_combo,
            hide_window,
            fit_window,
            quit_app,
            set_always_on_top,
            set_open_at_login
        ])
        .setup(|app| {
            #[cfg(all(windows, target_pointer_width = "64"))]
            if let Some(win) = app.get_webview_window("main") {
                if let Some(hwnd) = window_hwnd(&win) {
                    remember_other(hwnd);
                    watch_foreground(hwnd);
                }
            }
            #[cfg(desktop)]
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_skip_taskbar(false);
                if let Some(icon) = app.default_window_icon() {
                    let _ = win.set_icon(icon.clone());
                }
            }
            #[cfg(desktop)]
            install_shell(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Stile");
}
