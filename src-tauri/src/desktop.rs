use serde_json::{json, Value};
use tauri::{AppHandle, Manager, Monitor, PhysicalPosition, PhysicalSize, WebviewWindow};
use windows_sys::Win32::{
    Foundation::{FILETIME, POINT},
    System::{
        Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS},
        SystemInformation::{GetTickCount, GlobalMemoryStatusEx, MEMORYSTATUSEX},
        Threading::GetSystemTimes,
    },
    UI::{
        Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO},
        WindowsAndMessaging::GetCursorPos,
    },
};

fn window(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("companion")
}
fn selected(win: &WebviewWindow, data: &Value) -> Option<Monitor> {
    let name = data["settings"]["monitor"].as_str().unwrap_or("");
    if !name.is_empty() {
        return win
            .available_monitors()
            .ok()?
            .into_iter()
            .find(|m| m.name().map(String::as_str) == Some(name))
            .or_else(|| win.primary_monitor().ok().flatten());
    }
    win.current_monitor()
        .ok()
        .flatten()
        .or_else(|| win.primary_monitor().ok().flatten())
}
fn by_position(win: &WebviewWindow, x: i32, y: i32) -> Option<Monitor> {
    win.monitor_from_point(f64::from(x), f64::from(y))
        .ok()
        .flatten()
}
fn clamp(win: &WebviewWindow, monitor: &Monitor, x: i32, y: i32) -> PhysicalPosition<i32> {
    let area = monitor.work_area();
    let size = win.outer_size().unwrap_or(PhysicalSize::new(230, 275));
    PhysicalPosition::new(
        x.clamp(
            area.position.x,
            area.position
                .x
                .saturating_add(area.size.width.saturating_sub(size.width) as i32),
        ),
        y.clamp(
            area.position.y,
            area.position
                .y
                .saturating_add(area.size.height.saturating_sub(size.height) as i32),
        ),
    )
}
fn sized(win: &WebviewWindow, monitor: &Monitor, data: &Value) -> PhysicalSize<u32> {
    let (width, height) = match data["settings"]["size"].as_str() {
        Some("mini") => (198., 230.),
        Some("medium") => (266., 309.),
        Some("large") => (304., 354.),
        _ => (230., 270.),
    };
    let area = monitor.work_area().size;
    let scale = monitor.scale_factor();
    let size = PhysicalSize::new(
        ((width * scale) as u32).min(area.width),
        ((height * scale) as u32).min(area.height),
    );
    if win.outer_size().ok() != Some(size) {
        let _ = win.set_size(size);
    }
    size
}
fn position(win: &WebviewWindow, data: &Value) {
    let rx = data["position"]["x"]
        .as_i64()
        .and_then(|n| i32::try_from(n).ok());
    let ry = data["position"]["y"]
        .as_i64()
        .and_then(|n| i32::try_from(n).ok());
    let remembered = rx
        .zip(ry)
        .filter(|_| data["settings"]["startPosition"] == "remember")
        .and_then(|(x, y)| by_position(win, x, y).map(|m| (m, x, y)));
    let chosen = if data["settings"]["monitor"] == "" {
        remembered
            .as_ref()
            .map(|(m, _, _)| m.clone())
            .or_else(|| win.primary_monitor().ok().flatten())
    } else {
        selected(win, data)
    };
    let Some(monitor) = chosen else { return };
    let size = sized(win, &monitor, data);
    let area = monitor.work_area();
    let right = area.position.x + area.size.width.saturating_sub(size.width) as i32;
    let bottom = area.position.y + area.size.height.saturating_sub(size.height) as i32;
    let initial = if let Some((m, x, y)) =
        remembered.filter(|(m, _, _)| m.position() == monitor.position())
    {
        clamp(win, &m, x, y)
    } else {
        let x = if data["settings"]["startPosition"] == "left" {
            area.position.x + 18
        } else {
            right - 22
        };
        clamp(win, &monitor, x, bottom - 10)
    };
    let _ = win.set_position(initial);
}
pub fn configure(app: &AppHandle, reposition: bool) {
    let Some(win) = window(app) else { return };
    let data = crate::state::current(app);
    let settings = &data["settings"];
    if reposition {
        position(&win, &data);
    }
    let _ = win.set_always_on_top(settings["top"] == true);
    let _ = win.set_ignore_cursor_events(settings["clickThrough"] == true);
    if settings["visible"] == true
        && !["game", "invisible"].contains(&settings["profile"].as_str().unwrap_or(""))
    {
        if win.is_visible().ok() != Some(true) {
            let _ = win.show();
        }
    } else {
        let _ = win.hide();
    }
}
#[tauri::command]
pub fn monitors(app: AppHandle) -> Vec<Value> {
    window(&app).and_then(|w| w.available_monitors().ok()).unwrap_or_default().into_iter()
        .map(|m| json!({"name":m.name().cloned().unwrap_or_default(),"width":m.size().width,"height":m.size().height,"scale":m.scale_factor()})).collect()
}
#[tauri::command]
pub fn move_companion(app: AppHandle, x: i32, y: i32) -> Result<Value, String> {
    let win = window(&app).ok_or("Companion unavailable")?;
    let data = crate::state::current(&app);
    let current = win.outer_position().map_err(|e| e.to_string())?;
    let monitor = by_position(&win, current.x, current.y)
        .or_else(|| selected(&win, &data))
        .ok_or("No monitor")?;
    let p = clamp(&win, &monitor, x, y);
    if p != current {
        win.set_position(p).map_err(|e| e.to_string())?;
    }
    Ok(json!({"x":p.x,"y":p.y}))
}
#[tauri::command]
pub fn save_position(app: AppHandle) -> Result<Value, String> {
    let win = window(&app).ok_or("Companion unavailable")?;
    let actual = win.outer_position().map_err(|e| e.to_string())?;
    let size = win.outer_size().map_err(|e| e.to_string())?;
    let data = crate::state::current(&app);
    let monitor = by_position(
        &win,
        actual.x + (size.width / 2) as i32,
        actual.y + (size.height / 2) as i32,
    )
    .or_else(|| selected(&win, &data))
    .ok_or("No monitor")?;
    sized(&win, &monitor, &data);
    let p = clamp(&win, &monitor, actual.x, actual.y);
    let _ = win.set_position(p);
    let name = monitor.name().cloned().unwrap_or_default();
    if data["settings"]["monitor"] != "" && data["settings"]["monitor"] != name {
        crate::state::apply(&app, "settings", json!({"monitor":""}))?;
        let _ = win.set_position(p);
    }
    crate::state::apply(&app, "position", json!({"x":p.x,"y":p.y}))
}
#[tauri::command]
pub fn drag_companion(app: AppHandle, offset: Option<[i32; 2]>) -> Result<[i32; 2], String> {
    let win = window(&app).ok_or("Companion unavailable")?;
    let mut point = POINT { x: 0, y: 0 };
    if unsafe { GetCursorPos(&mut point) } == 0 {
        return Err("Cursor unavailable".into());
    }
    if let Some([x, y]) = offset {
        win.set_position(PhysicalPosition::new(
            point.x.saturating_sub(x.clamp(-2048, 2048)),
            point.y.saturating_sub(y.clamp(-2048, 2048)),
        ))
        .map_err(|e| e.to_string())?;
        Ok([x, y])
    } else {
        let position = win.outer_position().map_err(|e| e.to_string())?;
        Ok([
            point.x.saturating_sub(position.x),
            point.y.saturating_sub(position.y),
        ])
    }
}
#[tauri::command]
pub fn desktop_pointer(app: AppHandle, cursor: bool) -> Result<Value, String> {
    let win = window(&app).ok_or("Companion unavailable")?;
    let data = crate::state::current(&app);
    let mut p = win.outer_position().map_err(|e| e.to_string())?;
    if by_position(&win, p.x, p.y).is_none() {
        position(&win, &data);
        p = win.outer_position().unwrap_or(p);
    }
    let monitor = by_position(&win, p.x, p.y)
        .or_else(|| selected(&win, &data))
        .ok_or("No monitor")?;
    let safe = clamp(&win, &monitor, p.x, p.y);
    if safe != p {
        let _ = win.set_position(safe);
        p = safe;
    }
    let scale = monitor.scale_factor();
    let area = monitor.work_area();
    let size = win.outer_size().map_err(|e| e.to_string())?;
    let mut point = POINT { x: 0, y: 0 };
    let local = if cursor
        && data["settings"]["mouse"] == true
        && unsafe { GetCursorPos(&mut point) } != 0
    {
        json!({"x":f64::from(point.x.saturating_sub(p.x))/scale,"y":f64::from(point.y.saturating_sub(p.y))/scale})
    } else {
        Value::Null
    };
    Ok(
        json!({"x":p.x,"y":p.y,"left":area.position.x,"right":area.position.x+area.size.width.saturating_sub(size.width) as i32,
        "floor":area.position.y+area.size.height.saturating_sub(size.height) as i32,"scale":scale,"pointer":local}),
    )
}

static CPU: std::sync::Mutex<Option<(u64, u64)>> = std::sync::Mutex::new(None);
#[tauri::command]
pub fn system_status(app: AppHandle) -> Value {
    let data = crate::state::current(&app);
    let mut result = json!({});
    unsafe {
        if data["settings"]["idleDetection"] == true {
            let mut info = LASTINPUTINFO {
                cbSize: size_of::<LASTINPUTINFO>() as u32,
                dwTime: 0,
            };
            if GetLastInputInfo(&mut info) != 0 {
                result["idle"] = (GetTickCount().wrapping_sub(info.dwTime) / 1000).into();
            }
        }
        if data["settings"]["system"] == true {
            let mut p: SYSTEM_POWER_STATUS = std::mem::zeroed();
            if GetSystemPowerStatus(&mut p) != 0
                && p.BatteryLifePercent <= 100
                && p.BatteryFlag & 128 == 0
            {
                result["battery"] = p.BatteryLifePercent.into();
                result["charging"] = (p.ACLineStatus == 1).into();
            }
            let mut m: MEMORYSTATUSEX = std::mem::zeroed();
            m.dwLength = size_of::<MEMORYSTATUSEX>() as u32;
            if GlobalMemoryStatusEx(&mut m) != 0 {
                result["memory"] = m.dwMemoryLoad.into();
            }
            let mut idle: FILETIME = std::mem::zeroed();
            let mut kernel = idle;
            let mut user = idle;
            let as_u64 =
                |f: FILETIME| (u64::from(f.dwHighDateTime) << 32) | u64::from(f.dwLowDateTime);
            if GetSystemTimes(&mut idle, &mut kernel, &mut user) != 0 {
                let idle = as_u64(idle);
                let total = as_u64(kernel) + as_u64(user);
                let mut old = CPU.lock().unwrap();
                if let Some((i, t)) = *old {
                    let delta = total.saturating_sub(t);
                    if delta > 0 {
                        result["cpu"] =
                            (100 - idle.saturating_sub(i).min(delta) * 100 / delta).into();
                    }
                }
                *old = Some((idle, total));
            }
        }
    }
    result
}
