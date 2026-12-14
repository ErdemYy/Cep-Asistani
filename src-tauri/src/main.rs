#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod desktop;
mod state;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

fn open(app: &tauri::AppHandle, page: &str) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
        let _ = app.emit_to("main", "center-visible", true);
        if !page.is_empty() {
            let _ = app.emit_to("main", "navigate", page);
        }
    }
}

fn tray(app: &tauri::AppHandle, english: bool) -> tauri::Result<()> {
    let labels = [
        ("open", "Cep Asistanı'nı aç", "Open Cep Asistanı"),
        ("show", "Robotu göster", "Show companion"),
        ("hide", "Robotu gizle", "Hide companion"),
        ("focus", "Odaklanmayı başlat", "Start focus"),
        ("pause", "Zamanlayıcıyı duraklat", "Pause timer"),
        ("mute", "Sesleri kapat", "Mute sounds"),
        ("click", "Tıklama geçişini kapat", "Disable click-through"),
        ("settings", "Ayarlar", "Settings"),
        ("exit", "Tamamen çık", "Quit"),
    ];
    let menu = Menu::new(app)?;
    for (id, tr, en) in labels {
        menu.append(&MenuItem::with_id(
            app,
            id,
            if english { en } else { tr },
            true,
            None::<&str>,
        )?)?;
    }
    if let Some(icon) = app.tray_by_id("piko") {
        return icon.set_menu(Some(menu));
    }
    TrayIconBuilder::with_id("piko")
        .menu(&menu)
        .icon(tauri::image::Image::from_bytes(include_bytes!(
            "../icons/tray.png"
        ))?)
        .tooltip("Cep Asistanı")
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            ) {
                open(tray.app_handle(), "");
            }
        })
        .on_menu_event(|app, event| {
            use serde_json::json;
            match event.id().as_ref() {
                "open" => open(app, ""),
                "settings" => open(app, "settings"),
                "exit" => app.exit(0),
                "show" => {
                    let _ = state::apply(app, "show", json!(true));
                }
                "hide" => {
                    let _ = state::apply(app, "show", json!(false));
                }
                "mute" => {
                    let _ = state::apply(app, "settings", json!({"sound":false}));
                }
                "click" => {
                    let _ = state::apply(app, "settings", json!({"clickThrough":false}));
                }
                "focus" => {
                    let _ = state::apply(app, "start", json!({"kind":"work","minutes":25}));
                }
                "pause" => {
                    let _ = state::apply(app, "pause", json!(null));
                }
                _ => {}
            }
        })
        .build(app)
        .map(|_| ())
}

#[tauri::command]
fn center(app: tauri::AppHandle, page: String) {
    let allowed = [
        "home",
        "character",
        "personality",
        "focus",
        "tasks",
        "notes",
        "reminders",
        "desktop",
        "settings",
        "studio",
    ];
    open(
        &app,
        if allowed.contains(&page.as_str()) {
            &page
        } else {
            ""
        },
    );
}

#[tauri::command]
fn quit(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn behavior(app: tauri::AppHandle, window: tauri::WebviewWindow, name: String, clip: String) {
    if window.label() == "companion" && name.len() < 25 && clip.len() < 25 {
        let _ = app.emit_to(
            "main",
            "companion-behavior",
            serde_json::json!({"name":name,"clip":clip}),
        );
    }
}

pub(crate) const HOTKEY: &str = "Ctrl+Alt+Shift+P";

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            open(app, "")
        }))
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .arg("--background")
                .build(),
        )
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _, event| {
                    if event.state == ShortcutState::Pressed {
                        let _ = state::apply(app, "toggle", serde_json::Value::Null);
                    }
                })
                .build(),
        )
        .setup(|app| {
            let handle = app.handle();
            let data = state::load(handle);
            let settings = &data["settings"];
            tray(handle, settings["language"] == "en")?;
            if settings["globalShortcut"] == true
                && handle.global_shortcut().register(HOTKEY).is_err()
            {
                let mut data = data.clone();
                data["settings"]["globalShortcut"] = false.into();
                app.manage(state::Runtime::new(data));
            } else {
                app.manage(state::Runtime::new(data));
            }
            let _ = handle.autolaunch().is_enabled();
            desktop::configure(handle, true);
            if !std::env::args().any(|arg| arg == "--background") {
                open(handle, "");
            }
            state::start_clock(handle.clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main"
                    && state::current(window.app_handle())["settings"]["closeToTray"] == false
                {
                    window.app_handle().exit(0);
                } else {
                    api.prevent_close();
                    if window.label() == "main" {
                        let _ = window.hide();
                        let _ = window.app_handle().emit_to("main", "center-visible", false);
                    } else {
                        let _ = state::apply(window.app_handle(), "show", false.into());
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            center,
            quit,
            behavior,
            state::snapshot,
            state::dispatch,
            desktop::monitors,
            desktop::move_companion,
            desktop::drag_companion,
            desktop::save_position,
            desktop::desktop_pointer,
            desktop::system_status
        ])
        .run(tauri::generate_context!())
        .expect("Cep Asistanı could not start");
}
