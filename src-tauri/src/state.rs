use serde_json::{json, Value};
use std::{
    fs,
    path::PathBuf,
    sync::Mutex,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_global_shortcut::GlobalShortcutExt;

pub struct Runtime {
    data: Mutex<(Value, Option<u64>)>,
}

impl Runtime {
    pub fn new(data: Value) -> Self {
        let deadline = data["timer"]["end"]
            .as_u64()
            .map(|end| ticks() + end.saturating_sub(now()));
        Self {
            data: Mutex::new((data, deadline)),
        }
    }
}

pub fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
fn ticks() -> u64 {
    unsafe { windows_sys::Win32::System::SystemInformation::GetTickCount64() }
}
fn defaults() -> Value {
    serde_json::from_str(include_str!("../../src/defaults.json")).unwrap()
}
fn fresh() -> Value {
    json!({"version":1,"settings":defaults(),"position":null,"tasks":[],"notes":[],"reminders":[],"history":[],"timer":null,"revision":0})
}
fn path(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|p| p.join("state-v1.json"))
        .map_err(|e| e.to_string())
}
fn save(app: &AppHandle, data: &Value) -> Result<(), String> {
    let path = path(app)?;
    let temporary = path.with_extension("tmp");
    fs::create_dir_all(path.parent().unwrap()).map_err(|e| e.to_string())?;
    let mut persistent = data.clone();
    persistent.as_object_mut().unwrap().remove("signal");
    fs::write(&temporary, serde_json::to_vec_pretty(&persistent).unwrap())
        .map_err(|e| e.to_string())?;
    fs::rename(temporary, path).map_err(|e| e.to_string())
}
pub fn load(app: &AppHandle) -> Value {
    let mut result = fresh();
    let file = path(app).ok().and_then(|p| fs::read(p).ok());
    if let Some(data) = file.and_then(|b| serde_json::from_slice::<Value>(&b).ok()) {
        if data["version"] != 1 {
            return result;
        }
        if let Some(settings) = data["settings"].as_object() {
            for (key, val) in settings {
                if valid_setting(key, val, &result["settings"][key]) {
                    result["settings"][key] = val.clone();
                }
            }
        }
        for list in ["tasks", "notes", "reminders", "history"] {
            if let Some(items) = data[list].as_array() {
                result[list] = json!(items
                    .iter()
                    .filter(|v| valid_record(list, v))
                    .take(1000)
                    .collect::<Vec<_>>());
            }
        }
        if data["position"]["x"].is_i64() && data["position"]["y"].is_i64() {
            result["position"] = data["position"].clone();
        }
        if ["work", "break"].contains(&data["timer"]["kind"].as_str().unwrap_or(""))
            && data["timer"]["minutes"]
                .as_u64()
                .is_some_and(|n| (1..=180).contains(&n))
            && data["timer"]["left"]
                .as_u64()
                .is_some_and(|n| n <= 10_800_000)
            && (data["timer"]["end"].is_null() || data["timer"]["end"].is_u64())
        {
            result["timer"] = data["timer"].clone();
        }
    }
    result
}

fn valid_setting(key: &str, value: &Value, default: &Value) -> bool {
    if default.is_boolean() {
        return value.is_boolean();
    }
    if default.is_number() {
        return value.as_u64().is_some_and(|n| match key {
            "workMinutes" | "breakMinutes" => (1..=180).contains(&n),
            _ => n <= 100,
        });
    }
    let Some(s) = value.as_str() else {
        return false;
    };
    match key {
        "name" => !s.trim().is_empty() && s.chars().count() <= 28,
        "monitor" => s.len() <= 256,
        "body" | "eyes" => {
            s.len() == 7
                && s.starts_with('#')
                && s.as_bytes()[1..].iter().all(u8::is_ascii_hexdigit)
        }
        "accessory" => ["none", "headphones", "antenna", "scarf", "cap", "backpack"].contains(&s),
        "size" => ["mini", "small", "medium", "large"].contains(&s),
        "personality" => ["calm", "cheerful", "curious", "pro", "sleepy"].contains(&s),
        "profile" => ["daily", "work", "game", "rest", "night", "invisible"].contains(&s),
        "startPosition" => ["remember", "left", "right"].contains(&s),
        "language" => ["tr", "en"].contains(&s),
        "theme" => ["light", "dark", "system"].contains(&s),
        "quality" => ["eco", "balanced", "high", "ultra"].contains(&s),
        "fps" => ["auto", "15", "30", "60"].contains(&s),
        _ => false,
    }
}

fn bounded(value: &Value, min: usize, max: usize) -> bool {
    value
        .as_str()
        .is_some_and(|s| (min..=max).contains(&s.chars().count()))
}
fn valid_record(list: &str, item: &Value) -> bool {
    if list == "history" {
        return item["at"].is_u64()
            && item["minutes"]
                .as_u64()
                .is_some_and(|m| (1..=180).contains(&m));
    }
    if !bounded(&item["id"], 1, 80) || !bounded(&item["title"], 1, 120) {
        return false;
    }
    match list {
        "tasks" => {
            item["day"]
                .as_str()
                .is_some_and(|s| !s.is_empty() && s.len() <= 12)
                && item["done"].is_boolean()
                && bounded(&item["text"], 0, 1000)
                && ["low", "normal", "high"].contains(&item["priority"].as_str().unwrap_or(""))
        }
        "notes" => bounded(&item["text"], 0, 20_000) && item["updated"].is_u64(),
        "reminders" => item["at"].is_u64() && item["enabled"].is_boolean(),
        _ => false,
    }
}

pub fn current(app: &AppHandle) -> Value {
    app.state::<Runtime>().data.lock().unwrap().0.clone()
}
#[tauri::command]
pub fn snapshot(app: AppHandle) -> Value {
    current(&app)
}
#[tauri::command]
pub fn dispatch(app: AppHandle, action: String, payload: Value) -> Result<Value, String> {
    apply(&app, &action, payload)
}

fn signal(data: &mut Value, kind: &str, message: &str) {
    data["signal"] =
        json!({"kind":kind,"message":message,"id":data["revision"].as_u64().unwrap_or(0)+1});
}
pub fn apply(app: &AppHandle, action: &str, payload: Value) -> Result<Value, String> {
    let runtime = app.state::<Runtime>();
    let mut lock = runtime.data.lock().unwrap();
    let (mut data, mut mono) = lock.clone();
    let previous = data["settings"].clone();
    let mut reposition = false;
    match action {
        "settings" => {
            let settings = payload.as_object().ok_or("Invalid settings")?;
            let base = defaults();
            for (key, v) in settings {
                if !valid_setting(key, v, &base[key]) {
                    return Err(format!("Invalid setting: {key}"));
                }
                data["settings"][key] = v.clone();
            }
            reposition = ["monitor", "size", "startPosition"]
                .iter()
                .any(|k| previous[k] != data["settings"][k]);
        }
        "show" | "toggle" => {
            let visible = if action == "toggle" {
                data["settings"]["visible"] != true
            } else {
                payload.as_bool().ok_or("Invalid visibility")?
            };
            data["settings"]["visible"] = visible.into();
            if visible
                && ["invisible", "game"]
                    .contains(&data["settings"]["profile"].as_str().unwrap_or(""))
            {
                data["settings"]["profile"] = "daily".into();
            }
        }
        "position" => {
            if !payload.is_null()
                && (!payload["x"]
                    .as_i64()
                    .is_some_and(|n| i32::try_from(n).is_ok())
                    || !payload["y"]
                        .as_i64()
                        .is_some_and(|n| i32::try_from(n).is_ok()))
            {
                return Err("Invalid position".into());
            }
            data["position"] = payload;
        }
        "home" => reposition = true,
        "put" | "delete" => {
            let list = payload["list"].as_str().ok_or("Missing list")?;
            if !["tasks", "notes", "reminders"].contains(&list) {
                return Err("Invalid list".into());
            }
            let item = &payload["item"];
            let id = if action == "put" {
                item["id"].as_str()
            } else {
                payload["id"].as_str()
            }
            .ok_or("Missing ID")?;
            let records = data[list].as_array_mut().unwrap();
            if action == "delete" {
                records.retain(|v| v["id"] != id);
            } else {
                if !valid_record(list, item) {
                    return Err("Invalid entry".into());
                }
                let mut celebrated = false;
                if let Some(old) = records.iter_mut().find(|v| v["id"] == id) {
                    celebrated = list == "tasks" && old["done"] == false && item["done"] == true;
                    *old = item.clone();
                } else {
                    if records.len() >= 1000 {
                        return Err("Storage limit reached".into());
                    }
                    records.push(item.clone());
                }
                if celebrated && data["settings"]["celebrations"] == true {
                    signal(&mut data, "celebrate", "");
                }
            }
        }
        "start" => {
            let kind = payload["kind"]
                .as_str()
                .filter(|k| ["work", "break"].contains(k))
                .ok_or("Invalid timer kind")?;
            let minutes = payload["minutes"]
                .as_u64()
                .filter(|m| (1..=180).contains(m))
                .ok_or("Invalid minutes")?;
            let duration = minutes * 60_000;
            data["timer"] =
                json!({"kind":kind,"minutes":minutes,"end":now()+duration,"left":duration});
            mono = Some(ticks() + duration);
            signal(
                &mut data,
                if kind == "work" { "focus" } else { "break" },
                "",
            );
        }
        "pause" | "resume" | "clear" => {
            if !data["timer"].is_null() {
                match action {
                    "pause" => {
                        if let Some(end) = mono.take() {
                            data["timer"]["left"] = end.saturating_sub(ticks()).into();
                            data["timer"]["end"] = Value::Null;
                        }
                    }
                    "resume" => {
                        if mono.is_none() {
                            let left = data["timer"]["left"].as_u64().unwrap_or(0);
                            mono = Some(ticks() + left);
                            data["timer"]["end"] = (now() + left).into();
                        }
                    }
                    _ => {
                        data["timer"] = Value::Null;
                        mono = None;
                    }
                }
            }
        }
        "react" => {
            let kind = payload
                .as_str()
                .filter(|v| {
                    [
                        "greeting",
                        "sit",
                        "sleep",
                        "wake",
                        "thinking",
                        "happy",
                        "surprised",
                    ]
                    .contains(v)
                })
                .ok_or("Invalid reaction")?;
            signal(&mut data, kind, "");
        }
        "tick" => {
            let wall = now();
            if let Some(end) = mono {
                let left = end.saturating_sub(ticks());
                if left == 0 {
                    let work = data["timer"]["kind"] == "work";
                    if work {
                        let minutes = data["timer"]["minutes"].as_u64().unwrap_or(25);
                        let history = data["history"].as_array_mut().unwrap();
                        if history.len() >= 1000 {
                            history.remove(0);
                        }
                        history.push(json!({"at":wall,"minutes":minutes}));
                    }
                    data["timer"] = Value::Null;
                    mono = None;
                    signal(&mut data, if work { "workDone" } else { "breakDone" }, "");
                } else if (wall + left).abs_diff(data["timer"]["end"].as_u64().unwrap_or(0)) > 2000
                {
                    data["timer"]["end"] = (wall + left).into();
                }
            }
            let mut messages = Vec::new();
            for item in data["reminders"].as_array_mut().unwrap() {
                if item["enabled"] == true && item["at"].as_u64().unwrap_or(u64::MAX) <= wall {
                    item["enabled"] = false.into();
                    messages.push(item["title"].as_str().unwrap_or("").to_owned());
                }
            }
            if !messages.is_empty() && data["settings"]["alerts"] == true {
                let existing = if data["signal"] != lock.0["signal"] {
                    if data["settings"]["language"] == "en" {
                        "Timer complete · "
                    } else {
                        "Zamanlayıcı tamamlandı · "
                    }
                } else {
                    ""
                };
                signal(
                    &mut data,
                    "reminder",
                    &(existing.to_owned() + &messages.join(" · ")),
                );
            }
        }
        _ => return Err("Unknown action".into()),
    }
    if data == lock.0 && !reposition {
        return Ok(data);
    }
    let autostart = previous["autostart"] != data["settings"]["autostart"];
    let shortcut = previous["globalShortcut"] != data["settings"]["globalShortcut"];
    let set_autostart = |enabled| {
        if enabled {
            app.autolaunch().enable()
        } else {
            app.autolaunch().disable()
        }
    };
    let set_shortcut = |enabled| {
        if enabled {
            app.global_shortcut().register(crate::HOTKEY)
        } else {
            app.global_shortcut().unregister(crate::HOTKEY)
        }
    };
    if autostart {
        set_autostart(data["settings"]["autostart"] == true).map_err(|e| e.to_string())?;
    }
    if shortcut {
        if let Err(e) = set_shortcut(data["settings"]["globalShortcut"] == true) {
            if autostart {
                let _ = set_autostart(previous["autostart"] == true);
            }
            return Err(e.to_string());
        }
    }
    data["revision"] = (data["revision"].as_u64().unwrap_or(0) + 1).into();
    if action != "react" {
        if let Err(e) = save(app, &data) {
            if autostart {
                let _ = set_autostart(previous["autostart"] == true);
            }
            if shortcut {
                let _ = set_shortcut(previous["globalShortcut"] == true);
            }
            return Err(e);
        }
    }
    *lock = (data.clone(), mono);
    drop(lock);
    let _ = app.emit("state-update", &data);
    if previous["language"] != data["settings"]["language"] {
        let _ = crate::tray(app, data["settings"]["language"] == "en");
    }
    if reposition
        || ["visible", "top", "clickThrough", "profile"]
            .iter()
            .any(|k| previous[k] != data["settings"][k])
    {
        crate::desktop::configure(app, reposition);
    }
    Ok(data)
}

pub fn start_clock(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(1));
        let handle = app.clone();
        let _ = app.run_on_main_thread(move || {
            let _ = apply(&handle, "tick", Value::Null);
        });
    });
}
