use std::fs;
use std::io::Write;
use std::path::PathBuf;
use tauri::{Emitter, Manager};

const DATA_FILE_NAME: &str = "quill-data.json";
const BACKUP_FILE_NAME: &str = "quill-data.json.bak";
const TEMP_FILE_NAME: &str = "quill-data.json.tmp";

fn resolve_data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取应用数据目录: {}", e))?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建应用数据目录: {}", e))?;
    Ok(dir)
}

#[tauri::command]
fn get_data_file_path(app: tauri::AppHandle) -> Result<String, String> {
    let dir = resolve_data_dir(&app)?;
    Ok(dir.join(DATA_FILE_NAME).to_string_lossy().to_string())
}

#[tauri::command]
fn load_store_data(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let dir = resolve_data_dir(&app)?;
    let data_path = dir.join(DATA_FILE_NAME);
    let backup_path = dir.join(BACKUP_FILE_NAME);

    if data_path.exists() {
        if let Ok(content) = fs::read_to_string(&data_path) {
            if !content.trim().is_empty()
                && serde_json::from_str::<serde_json::Value>(&content).is_ok()
            {
                return Ok(Some(content));
            }
        }
    }

    // 主文件缺失或损坏时自动回退到备份文件
    if backup_path.exists() {
        if let Ok(content) = fs::read_to_string(&backup_path) {
            if !content.trim().is_empty()
                && serde_json::from_str::<serde_json::Value>(&content).is_ok()
            {
                return Ok(Some(content));
            }
        }
    }

    Ok(None)
}

#[tauri::command]
fn save_store_data(app: tauri::AppHandle, content: String) -> Result<String, String> {
    if content.trim().is_empty() {
        return Err("拒绝写入空数据".to_string());
    }
    // 校验 JSON 合法性，防止截断数据覆盖磁盘
    serde_json::from_str::<serde_json::Value>(&content)
        .map_err(|e| format!("数据 JSON 校验失败: {}", e))?;

    let dir = resolve_data_dir(&app)?;
    let data_path = dir.join(DATA_FILE_NAME);
    let backup_path = dir.join(BACKUP_FILE_NAME);
    let temp_path = dir.join(TEMP_FILE_NAME);

    // 1. 先写入临时文件并强制刷盘
    {
        let mut tmp_file = fs::File::create(&temp_path)
            .map_err(|e| format!("创建临时文件失败: {}", e))?;
        tmp_file
            .write_all(content.as_bytes())
            .map_err(|e| format!("写入临时文件失败: {}", e))?;
        tmp_file
            .sync_all()
            .map_err(|e| format!("临时文件刷盘失败: {}", e))?;
    }

    // 2. 将当前有效主文件备份为 .bak
    if data_path.exists() {
        let _ = fs::copy(&data_path, &backup_path);
    }

    // 3. 原子替换目标文件（兼容 Windows 目标已存在时的 rename 行为）
    if let Err(_) = fs::rename(&temp_path, &data_path) {
        if data_path.exists() {
            fs::remove_file(&data_path).map_err(|e| format!("移除旧数据文件失败: {}", e))?;
        }
        fs::rename(&temp_path, &data_path).map_err(|e| format!("替换数据文件失败: {}", e))?;
    }

    Ok(data_path.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            let _ = app.get_webview_window("main").expect("no main window").set_focus();
            app.emit("single-instance", args).unwrap();
        }))
        .plugin(tauri_plugin_cli::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_data_file_path,
            load_store_data,
            save_store_data
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
