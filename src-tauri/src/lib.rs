#[cfg_attr(not(all(windows, target_pointer_width = "64")), allow(dead_code))]
mod focus;
mod keys;

use serde::{Deserialize, Serialize};

#[cfg(desktop)]
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(all(windows, target_pointer_width = "64"))]
use std::sync::atomic::AtomicU32;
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

#[derive(Serialize, Deserialize)]
struct WindowPos {
    x: i32,
    y: i32,
}

#[cfg(all(windows, target_pointer_width = "64"))]
static PREVIOUS: Mutex<isize> = Mutex::new(0);
#[cfg(all(windows, target_pointer_width = "64"))]
static OUR_PID: AtomicU32 = AtomicU32::new(0);
#[cfg(all(windows, target_pointer_width = "64"))]
static HOOK_THREAD: AtomicU32 = AtomicU32::new(0);

#[cfg(all(windows, target_pointer_width = "64"))]
const EVENT_SYSTEM_FOREGROUND: u32 = 0x0003;
#[cfg(all(windows, target_pointer_width = "64"))]
const WINEVENT_OUTOFCONTEXT: u32 = 0x0000;
#[cfg(all(windows, target_pointer_width = "64"))]
const WM_QUIT: u32 = 0x0012;
#[cfg(all(windows, target_pointer_width = "64"))]
const SW_RESTORE: i32 = 9;

#[tauri::command]
async fn press_combo(combo: Combo) -> Result<(), String> {
    #[cfg(all(windows, target_pointer_width = "64"))]
    {
        tauri::async_runtime::spawn_blocking(move || send_combo(&combo))
            .await
            .map_err(|err| format!("Key press task failed: {err}"))?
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
fn get_window_position(window: tauri::WebviewWindow) -> Result<WindowPos, String> {
    let pos = window.outer_position().map_err(|err| err.to_string())?;
    Ok(WindowPos { x: pos.x, y: pos.y })
}

#[tauri::command]
fn set_window_position(window: tauri::WebviewWindow, x: i32, y: i32) -> Result<(), String> {
    let size = window.outer_size().map_err(|err| err.to_string())?;
    let win_w = size.width as i32;
    let win_h = size.height as i32;

    if let Ok(monitors) = window.available_monitors() {
        let on_any_monitor = monitors.iter().any(|monitor| {
            let area = monitor.work_area();
            let left = area.position.x;
            let top = area.position.y;
            let right = left + area.size.width as i32;
            let bottom = top + area.size.height as i32;
            // Require at least 48px of the window to sit inside a monitor's work area.
            x + win_w >= left + 48 && x <= right - 48 && y + win_h >= top + 48 && y <= bottom - 48
        });

        if !on_any_monitor {
            if let Some(primary) = window
                .primary_monitor()
                .ok()
                .flatten()
                .or_else(|| monitors.into_iter().next())
            {
                let area = primary.work_area();
                let max_x = area.position.x + (area.size.width as i32 - win_w).max(0);
                let max_y = area.position.y + (area.size.height as i32 - win_h).max(0);
                let clamped_x = x.clamp(area.position.x, max_x);
                let clamped_y = y.clamp(area.position.y, max_y);
                return window
                    .set_position(tauri::Position::Physical(tauri::PhysicalPosition::new(
                        clamped_x, clamped_y,
                    )))
                    .map_err(|err| err.to_string());
            }
        }
    }

    window
        .set_position(tauri::Position::Physical(tauri::PhysicalPosition::new(
            x, y,
        )))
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
        if on {
            launch.enable().map_err(|err| err.to_string())
        } else {
            launch.disable().map_err(|err| err.to_string())
        }
    }
    #[cfg(not(desktop))]
    {
        let _ = (app, on);
        Err("Start with Windows only works in the Windows app.".into())
    }
}

#[tauri::command]
fn get_open_at_login(app: tauri::AppHandle) -> Result<bool, String> {
    #[cfg(desktop)]
    {
        use tauri_plugin_autostart::ManagerExt;
        app.autolaunch().is_enabled().map_err(|err| err.to_string())
    }
    #[cfg(not(desktop))]
    {
        let _ = app;
        Ok(false)
    }
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    #[cfg(desktop)]
    QUITTING.store(true, Ordering::SeqCst);
    #[cfg(all(windows, target_pointer_width = "64"))]
    stop_foreground_watch();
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
        let handle = app.handle().clone();
        win.on_window_event(move |event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                QUITTING.store(true, Ordering::SeqCst);
                #[cfg(all(windows, target_pointer_width = "64"))]
                stop_foreground_watch();
                handle.exit(0);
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
                #[cfg(all(windows, target_pointer_width = "64"))]
                stop_foreground_watch();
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
fn focus_target(target: isize) -> Result<(), String> {
    if target == 0 {
        return Err("No previous window to send to.".into());
    }
    let hwnd = target as *mut core::ffi::c_void;
    if unsafe { IsWindow(hwnd) } == 0 {
        return Err("The previous window is no longer open.".into());
    }
    if unsafe { IsIconic(hwnd) } != 0 {
        unsafe {
            ShowWindow(hwnd, SW_RESTORE);
        }
    }
    let initial = unsafe { GetForegroundWindow() } as isize;
    let settle = focus::needs_focus_settle(initial, target);
    for attempt in 0..focus::FOCUS_ATTEMPTS {
        let _ = unsafe { SetForegroundWindow(hwnd) };
        let foreground = unsafe { GetForegroundWindow() } as isize;
        match focus::focus_tick(target, foreground, attempt) {
            focus::FocusTick::Ready => {
                if settle {
                    std::thread::sleep(Duration::from_millis(focus::FOCUS_SETTLE_MS));
                }
                return Ok(());
            }
            focus::FocusTick::GiveUp => break,
            focus::FocusTick::Retry => {
                std::thread::sleep(Duration::from_millis(focus::FOCUS_STEP_MS));
            }
        }
    }
    Err("Could not focus the other window.".into())
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn send_combo(combo: &Combo) -> Result<(), String> {
    let key = keys::win_key(&combo.code)
        .ok_or_else(|| format!("No Windows key for {}", combo.code))?;
    let previous = PREVIOUS.lock().unwrap_or_else(|err| err.into_inner());
    let target = *previous;
    drop(previous);
    focus_target(target)?;
    let mut downs: Vec<(u16, bool)> = Vec::with_capacity(6);
    if combo.ctrl {
        downs.push((0xA2, false)); // VK_LCONTROL
    }
    if combo.shift {
        downs.push((0xA0, false)); // VK_LSHIFT
    }
    if combo.alt {
        downs.push((0xA4, false)); // VK_LMENU
    }
    if combo.meta {
        downs.push((0x5B, true)); // VK_LWIN, extended
    }
    downs.push((key.vk, key.extended));
    let mut inputs = Vec::with_capacity(downs.len() * 2);
    for (code, extended) in &downs {
        inputs.push(key_event(*code, false, *extended));
    }
    for (code, extended) in downs.iter().rev() {
        inputs.push(key_event(*code, true, *extended));
    }
    let sent = unsafe {
        SendInput(
            inputs.len() as u32,
            inputs.as_ptr(),
            std::mem::size_of::<Input>() as i32,
        )
    };
    if sent != inputs.len() as u32 {
        return Err("Windows blocked the shortcut (target window may be elevated).".into());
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
fn key_event(code: u16, up: bool, extended: bool) -> Input {
    let scan = unsafe { MapVirtualKeyW(code as u32, 0) } as u16;
    let mut flags = if up { KEYUP } else { 0 };
    if extended {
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
    fn IsWindow(hwnd: *mut core::ffi::c_void) -> i32;
    fn IsWindowVisible(hwnd: *mut core::ffi::c_void) -> i32;
    fn IsIconic(hwnd: *mut core::ffi::c_void) -> i32;
    fn ShowWindow(hwnd: *mut core::ffi::c_void, cmd: i32) -> i32;
    fn GetClassNameW(hwnd: *mut core::ffi::c_void, buf: *mut u16, max_count: i32) -> i32;
    fn GetWindowThreadProcessId(hwnd: *mut core::ffi::c_void, pid: *mut u32) -> u32;
    fn SetWinEventHook(
        event_min: u32,
        event_max: u32,
        module: *mut core::ffi::c_void,
        proc: Option<
            unsafe extern "system" fn(
                *mut core::ffi::c_void,
                u32,
                *mut core::ffi::c_void,
                i32,
                i32,
                u32,
                u32,
            ),
        >,
        process: u32,
        thread: u32,
        flags: u32,
    ) -> *mut core::ffi::c_void;
    fn UnhookWinEvent(hook: *mut core::ffi::c_void) -> i32;
    fn GetMessageW(msg: *mut Msg, hwnd: *mut core::ffi::c_void, min: u32, max: u32) -> i32;
    fn TranslateMessage(msg: *const Msg) -> i32;
    fn DispatchMessageW(msg: *const Msg) -> isize;
    fn PostThreadMessageW(thread: u32, msg: u32, wparam: usize, lparam: isize) -> i32;
}

#[cfg(all(windows, target_pointer_width = "64"))]
#[link(name = "kernel32")]
extern "system" {
    fn GetCurrentThreadId() -> u32;
}

/// Buffer for the hook thread's message pump. Fields are unused; size is enough for MSG on x64.
#[cfg(all(windows, target_pointer_width = "64"))]
#[repr(C, align(8))]
struct Msg([u8; 64]);

#[cfg(all(windows, target_pointer_width = "64"))]
fn window_pid(hwnd: isize) -> u32 {
    if hwnd == 0 {
        return 0;
    }
    let mut pid = 0u32;
    unsafe { GetWindowThreadProcessId(hwnd as *mut core::ffi::c_void, &mut pid) };
    pid
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn window_class_name(hwnd: isize) -> String {
    if hwnd == 0 {
        return String::new();
    }
    let mut buf = [0u16; 128];
    let len = unsafe { GetClassNameW(hwnd as *mut core::ffi::c_void, buf.as_mut_ptr(), buf.len() as i32) };
    if len <= 0 {
        return String::new();
    }
    String::from_utf16_lossy(&buf[..len as usize])
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn remember_hwnd(hwnd: isize, our_pid: u32) {
    let raw = hwnd as *mut core::ffi::c_void;
    if hwnd == 0 || unsafe { IsWindow(raw) } == 0 || unsafe { IsWindowVisible(raw) } == 0 {
        return;
    }
    let class_name = window_class_name(hwnd);
    if !focus::should_remember_foreground(hwnd, window_pid(hwnd), our_pid, &class_name) {
        return;
    }
    let mut slot = PREVIOUS.lock().unwrap_or_else(|err| err.into_inner());
    *slot = hwnd;
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn remember_current(our_pid: u32) {
    let fg = unsafe { GetForegroundWindow() } as isize;
    remember_hwnd(fg, our_pid);
}

#[cfg(all(windows, target_pointer_width = "64"))]
unsafe extern "system" fn on_foreground(
    _hook: *mut core::ffi::c_void,
    _event: u32,
    hwnd: *mut core::ffi::c_void,
    _id_object: i32,
    _id_child: i32,
    _event_thread: u32,
    _time: u32,
) {
    remember_hwnd(hwnd as isize, OUR_PID.load(Ordering::Relaxed));
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn stop_foreground_watch() {
    let tid = HOOK_THREAD.load(Ordering::Relaxed);
    if tid != 0 {
        unsafe {
            PostThreadMessageW(tid, WM_QUIT, 0, 0);
        }
    }
}

#[cfg(all(windows, target_pointer_width = "64"))]
fn watch_foreground(our_pid: u32) {
    OUR_PID.store(our_pid, Ordering::Relaxed);
    std::thread::spawn(move || {
        let hook = unsafe {
            SetWinEventHook(
                EVENT_SYSTEM_FOREGROUND,
                EVENT_SYSTEM_FOREGROUND,
                core::ptr::null_mut(),
                Some(on_foreground),
                0,
                0,
                WINEVENT_OUTOFCONTEXT,
            )
        };
        if hook.is_null() {
            eprintln!("Stile: SetWinEventHook failed; falling back to polling the foreground window.");
            while !QUITTING.load(Ordering::Relaxed) {
                remember_current(our_pid);
                std::thread::sleep(Duration::from_millis(150));
            }
            return;
        }
        HOOK_THREAD.store(unsafe { GetCurrentThreadId() }, Ordering::Relaxed);
        let mut msg = Msg([0; 64]);
        loop {
            let status = unsafe { GetMessageW(&mut msg, core::ptr::null_mut(), 0, 0) };
            if status <= 0 {
                break;
            }
            unsafe {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        }
        unsafe {
            UnhookWinEvent(hook);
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
            set_open_at_login,
            get_open_at_login,
            get_window_position,
            set_window_position
        ])
        .setup(|app| {
            #[cfg(all(windows, target_pointer_width = "64"))]
            if let Some(win) = app.get_webview_window("main") {
                if window_hwnd(&win).is_some() {
                    let our_pid = std::process::id();
                    remember_current(our_pid);
                    watch_foreground(our_pid);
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
