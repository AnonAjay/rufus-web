// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg(target_os = "windows")]
fn start_ptt_hotkey_watcher(app_handle: tauri::AppHandle) {
    use std::time::Duration;
    use tauri::{Emitter, Manager};

    #[link(name = "user32")]
    unsafe extern "system" {
        fn GetAsyncKeyState(vKey: i32) -> i16;
    }

    const VK_MENU: i32 = 0x12; // Alt (Left or Right)
    const VK_OEM_COMMA: i32 = 0xBC; // ','

    std::thread::spawn(move || {
        let mut combo_held = false;
        loop {
            let (alt_down, comma_down) = unsafe {
                (
                    (GetAsyncKeyState(VK_MENU) as u16 & 0x8000) != 0,
                    (GetAsyncKeyState(VK_OEM_COMMA) as u16 & 0x8000) != 0,
                )
            };
            let down_now = alt_down && comma_down;

            if down_now && !combo_held {
                let capsule_visible = app_handle
                    .get_webview_window("capsule")
                    .and_then(|w| w.is_visible().ok())
                    .unwrap_or(false);
                if capsule_visible {
                    combo_held = true;
                    let _ = app_handle.emit_to("capsule", "ptt-hold-start", ());
                }
            } else if !down_now && combo_held {
                combo_held = false;
                let _ = app_handle.emit_to("capsule", "ptt-hold-release", ());
            }

            std::thread::sleep(Duration::from_millis(30));
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|_app| {
            #[cfg(target_os = "windows")]
            start_ptt_hotkey_watcher(_app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
