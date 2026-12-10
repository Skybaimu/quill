use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{Emitter, Manager};

const DATA_FILE_NAME: &str = "quill-data.json";
const BACKUP_FILE_NAME: &str = "quill-data.json.bak";
const TEMP_FILE_NAME: &str = "quill-data.json.tmp";
const STORAGE_CONFIG_NAME: &str = "storage-config.json";

#[derive(Debug, Serialize, Deserialize)]
struct StorageConfig {
    data_dir: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageInfo {
    data_dir: String,
    default_dir: String,
    is_custom: bool,
    data_file_size: u64,
    media_count: usize,
    media_size: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct MigrateResult {
    new_dir: String,
    moved_media_count: usize,
}

fn default_app_data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取应用数据目录: {}", e))?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建应用数据目录: {}", e))?;
    Ok(dir)
}

fn resolve_data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base_dir = default_app_data_dir(app)?;
    let cfg_path = base_dir.join(STORAGE_CONFIG_NAME);

    if cfg_path.exists() {
        if let Ok(raw) = fs::read_to_string(&cfg_path) {
            if let Ok(cfg) = serde_json::from_str::<StorageConfig>(&raw) {
                let custom = PathBuf::from(cfg.data_dir.trim());
                if !cfg.data_dir.trim().is_empty() && fs::create_dir_all(&custom).is_ok() {
                    return Ok(custom);
                }
            }
        }
    }

    Ok(base_dir)
}

/// 跨盘安全移动文件（先尝试 rename，跨分区则 copy + sync + remove）
fn move_file_cross_device(src: &Path, dst: &Path) -> Result<(), String> {
    if !src.exists() {
        return Ok(());
    }
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建目标目录失败: {}", e))?;
    }
    if fs::rename(src, dst).is_ok() {
        return Ok(());
    }
    fs::copy(src, dst).map_err(|e| format!("复制文件失败 ({} -> {}): {}", src.display(), dst.display(), e))?;
    fs::remove_file(src).map_err(|e| format!("删除源文件失败 ({}): {}", src.display(), e))?;
    Ok(())
}

fn calc_dir_media_stats(media_dir: &Path) -> (usize, u64) {
    if !media_dir.exists() {
        return (0, 0);
    }
    let mut count = 0usize;
    let mut total_bytes = 0u64;
    if let Ok(entries) = fs::read_dir(media_dir) {
        for entry in entries.flatten() {
            if let Ok(meta) = entry.metadata() {
                if meta.is_file() {
                    count += 1;
                    total_bytes += meta.len();
                }
            }
        }
    }
    (count, total_bytes)
}

#[tauri::command]
fn get_data_file_path(app: tauri::AppHandle) -> Result<String, String> {
    let dir = resolve_data_dir(&app)?;
    Ok(dir.join(DATA_FILE_NAME).to_string_lossy().to_string())
}

#[tauri::command]
fn get_storage_info(app: tauri::AppHandle) -> Result<StorageInfo, String> {
    let default_dir = default_app_data_dir(&app)?;
    let data_dir = resolve_data_dir(&app)?;
    let data_file = data_dir.join(DATA_FILE_NAME);
    let data_file_size = fs::metadata(&data_file).map(|m| m.len()).unwrap_or(0);
    let (media_count, media_size) = calc_dir_media_stats(&data_dir.join("media"));

    Ok(StorageInfo {
        data_dir: data_dir.to_string_lossy().to_string(),
        default_dir: default_dir.to_string_lossy().to_string(),
        is_custom: data_dir != default_dir,
        data_file_size,
        media_count,
        media_size,
    })
}

/// 更改数据与媒体存储目录，并将旧目录下的笔记数据与 media 媒体文件自动剪切迁移过去
#[tauri::command]
fn change_storage_dir(app: tauri::AppHandle, new_dir: String) -> Result<MigrateResult, String> {
    let trimmed = new_dir.trim();
    if trimmed.is_empty() {
        return Err("目标目录路径不能为空".to_string());
    }
    let target_dir = PathBuf::from(trimmed);
    let old_dir = resolve_data_dir(&app)?;

    if target_dir == old_dir {
        return Ok(MigrateResult {
            new_dir: target_dir.to_string_lossy().to_string(),
            moved_media_count: 0,
        });
    }

    fs::create_dir_all(&target_dir).map_err(|e| format!("无法创建目标目录: {}", e))?;

    // 1. 剪切迁移 media/ 目录中的所有图片/视频
    let old_media_dir = old_dir.join("media");
    let new_media_dir = target_dir.join("media");
    let mut moved_media_count = 0usize;

    if old_media_dir.exists() {
        fs::create_dir_all(&new_media_dir).map_err(|e| format!("无法创建目标 media 目录: {}", e))?;
        if let Ok(entries) = fs::read_dir(&old_media_dir) {
            for entry in entries.flatten() {
                let src_path = entry.path();
                if src_path.is_file() {
                    if let Some(fname) = src_path.file_name() {
                        let dst_path = new_media_dir.join(fname);
                        move_file_cross_device(&src_path, &dst_path)?;
                        moved_media_count += 1;
                    }
                }
            }
        }
        let _ = fs::remove_dir(&old_media_dir);
    }

    // 2. 迁移主数据文件并自动更新 JSON 中指向旧 media 目录的路径
    let old_data_file = old_dir.join(DATA_FILE_NAME);
    let new_data_file = target_dir.join(DATA_FILE_NAME);
    if old_data_file.exists() {
        let raw = fs::read_to_string(&old_data_file)
            .map_err(|e| format!("读取旧数据文件失败: {}", e))?;
        let old_media_str = old_media_dir.to_string_lossy().to_string();
        let new_media_str = new_media_dir.to_string_lossy().to_string();

        // JSON 中反斜杠会被转义为 \\，同时兼容正斜杠
        let old_media_json = old_media_str.replace('\\', "\\\\");
        let new_media_json = new_media_str.replace('\\', "\\\\");
        let updated = raw
            .replace(&old_media_json, &new_media_json)
            .replace(&old_media_str.replace('\\', "/"), &new_media_str.replace('\\', "/"));

        let mut f = fs::File::create(&new_data_file)
            .map_err(|e| format!("写入新数据文件失败: {}", e))?;
        f.write_all(updated.as_bytes())
            .map_err(|e| format!("写入新数据内容失败: {}", e))?;
        f.sync_all()
            .map_err(|e| format!("刷盘新数据文件失败: {}", e))?;

        let _ = fs::remove_file(&old_data_file);
    }

    // 3. 迁移备份文件
    let old_bak_file = old_dir.join(BACKUP_FILE_NAME);
    let new_bak_file = target_dir.join(BACKUP_FILE_NAME);
    if old_bak_file.exists() {
        let _ = move_file_cross_device(&old_bak_file, &new_bak_file);
    }

    // 4. 更新默认目录中的指针配置 storage-config.json
    let base_dir = default_app_data_dir(&app)?;
    let cfg_path = base_dir.join(STORAGE_CONFIG_NAME);
    if target_dir == base_dir {
        let _ = fs::remove_file(&cfg_path);
    } else {
        let cfg = StorageConfig {
            data_dir: target_dir.to_string_lossy().to_string(),
        };
        let cfg_json =
            serde_json::to_string_pretty(&cfg).map_err(|e| format!("序列化配置失败: {}", e))?;
        fs::write(&cfg_path, cfg_json).map_err(|e| format!("写入存储位置配置失败: {}", e))?;
    }

    Ok(MigrateResult {
        new_dir: target_dir.to_string_lossy().to_string(),
        moved_media_count,
    })
}

/// 打开当前数据存储目录
#[tauri::command]
fn open_storage_dir(app: tauri::AppHandle) -> Result<(), String> {
    let dir = resolve_data_dir(&app)?;
    let path_str = dir.to_string_lossy().to_string();

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(&path_str)
            .spawn()
            .map_err(|e| format!("打开文件夹失败: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&path_str)
            .spawn()
            .map_err(|e| format!("打开 Finder 失败: {}", e))?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(&path_str)
            .spawn()
            .map_err(|e| format!("打开文件夹失败: {}", e))?;
    }

    Ok(())
}

/// 真正清空磁盘数据文件（供“恢复默认数据”使用）
#[tauri::command]
fn reset_store_data(app: tauri::AppHandle) -> Result<(), String> {
    let dir = resolve_data_dir(&app)?;
    for name in [DATA_FILE_NAME, BACKUP_FILE_NAME, TEMP_FILE_NAME] {
        let p = dir.join(name);
        if p.exists() {
            let _ = fs::remove_file(p);
        }
    }
    Ok(())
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

/// 保存拖拽无路径或剪贴板粘贴的图片/视频到应用数据目录的 media 子目录
#[tauri::command]
fn save_pasted_media(
    app: tauri::AppHandle,
    filename: String,
    bytes: Vec<u8>,
) -> Result<String, String> {
    if bytes.is_empty() {
        return Err("媒体文件内容为空".to_string());
    }
    let dir = resolve_data_dir(&app)?.join("media");
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建媒体目录: {}", e))?;

    // 清洗文件名，保留扩展名并加时间戳防重名
    let safe_name: String = filename
        .chars()
        .map(|c| match c {
            '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            _ => c,
        })
        .collect();
    let final_base = if safe_name.trim().is_empty() {
        "media.png".to_string()
    } else {
        safe_name
    };
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let target_path = dir.join(format!("{}_{}", ts, final_base));

    let mut file =
        fs::File::create(&target_path).map_err(|e| format!("创建媒体文件失败: {}", e))?;
    file.write_all(&bytes)
        .map_err(|e| format!("写入媒体文件失败: {}", e))?;
    file.sync_all()
        .map_err(|e| format!("刷盘媒体文件失败: {}", e))?;

    Ok(target_path.to_string_lossy().to_string())
}

/// 将指定本地媒体文件复制到应用存储目录的 media 子目录（零前端内存拷贝，支持大视频）
#[tauri::command]
fn copy_media_to_storage(app: tauri::AppHandle, source_path: String) -> Result<String, String> {
    let src = Path::new(&source_path);
    if !src.exists() || !src.is_file() {
        return Err(format!("源文件不存在: {}", source_path));
    }

    let media_dir = resolve_data_dir(&app)?.join("media");
    fs::create_dir_all(&media_dir).map_err(|e| format!("无法创建媒体目录: {}", e))?;

    // 若文件已经在当前 media 目录内，直接返回避免重复复制
    if let (Ok(canon_src), Ok(canon_dir)) = (fs::canonicalize(src), fs::canonicalize(&media_dir)) {
        if canon_src.starts_with(&canon_dir) {
            return Ok(source_path);
        }
    }

    let orig_name = src
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "media.bin".to_string());
    let safe_name: String = orig_name
        .chars()
        .map(|c| match c {
            '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            _ => c,
        })
        .collect();

    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let target_path = media_dir.join(format!("{}_{}", ts, safe_name));

    fs::copy(src, &target_path).map_err(|e| format!("复制媒体文件失败: {}", e))?;
    Ok(target_path.to_string_lossy().to_string())
}

/// 在系统文件管理器中定位并选中指定文件
#[tauri::command]
fn reveal_in_folder(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("文件不存在或已被移动: {}", path));
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .args(["/select,", &path])
            .spawn()
            .map_err(|e| format!("打开资源管理器失败: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-R", &path])
            .spawn()
            .map_err(|e| format!("打开 Finder 失败: {}", e))?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let parent = p.parent().unwrap_or(p);
        Command::new("xdg-open")
            .arg(parent)
            .spawn()
            .map_err(|e| format!("打开文件管理器失败: {}", e))?;
    }

    Ok(())
}

/// 使用系统默认应用打开图片或视频
#[tauri::command]
fn open_media_external(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("文件不存在或已被移动: {}", path));
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "", &path])
            .spawn()
            .map_err(|e| format!("打开文件失败: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("打开文件失败: {}", e))?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("打开文件失败: {}", e))?;
    }

    Ok(())
}

/// 刷盘完成后安全退出应用（兜底避免前端 window.destroy 权限或状态异常导致无法关闭）
#[tauri::command]
fn force_exit_app(app: tauri::AppHandle) {
    app.exit(0);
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
            get_storage_info,
            change_storage_dir,
            open_storage_dir,
            reset_store_data,
            load_store_data,
            save_store_data,
            save_pasted_media,
            copy_media_to_storage,
            reveal_in_folder,
            open_media_external,
            force_exit_app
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
