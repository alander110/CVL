use tauri::State;
use crate::commands::AppState;
use crate::db::Database;
use serde::{Serialize, Deserialize};

// ─── 应用信息 ─────────────────────────────────────────────────────────────────

#[derive(Serialize, Deserialize)]
pub struct AppInfo {
    pub version: String,
    pub db_path: String,
    pub db_size_bytes: i64,
    pub images_path: String,
    pub total_items: i64,
    pub os_version: String,
}

#[tauri::command]
pub async fn get_app_info(state: State<'_, AppState>) -> Result<AppInfo, String> {
    let db_path = Database::db_path_pub();
    let images_path = Database::images_dir();

    let db_size_bytes = std::fs::metadata(&db_path)
        .map(|m| m.len() as i64)
        .unwrap_or(0);

    let total_items = state.db.count_all_items().map_err(|e| e.to_string())?;

    let os_version = {
        #[cfg(target_os = "windows")]
        {
            let output = std::process::Command::new("cmd")
                .args(["/C", "ver"])
                .output();
            match output {
                Ok(o) => String::from_utf8_lossy(&o.stdout).trim().to_string(),
                Err(_) => "Windows".to_string(),
            }
        }
        #[cfg(not(target_os = "windows"))]
        {
            std::env::consts::OS.to_string()
        }
    };

    Ok(AppInfo {
        version: "2.0.0".to_string(),
        db_path: db_path.to_string_lossy().to_string(),
        db_size_bytes,
        images_path: images_path.to_string_lossy().to_string(),
        total_items,
        os_version,
    })
}

// ─── 导出 ─────────────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn export_items(
    state: State<'_, AppState>,
    ids: Vec<String>,
    format: String,
) -> Result<String, String> {
    let items = if ids.is_empty() {
        state.db.get_all_items_for_export().map_err(|e| e.to_string())?
    } else {
        state.db.get_items_by_ids(&ids).map_err(|e| e.to_string())?
    };

    match format.as_str() {
        "json" => {
            serde_json::to_string_pretty(&items).map_err(|e| e.to_string())
        }
        "csv" => {
            let mut lines = vec!["id,type,content_plain,created_at".to_string()];
            for item in &items {
                let content = item.content_plain.replace('"', "\"\"");
                lines.push(format!(
                    "{},{},\"{}\",{}",
                    item.id, item.item_type, content, item.created_at
                ));
            }
            Ok(lines.join("\n"))
        }
        "text" => {
            let lines: Vec<&str> = items.iter().map(|i| i.content_plain.as_str()).collect();
            Ok(lines.join("\n---\n"))
        }
        _ => Err(format!("不支持的格式: {}", format)),
    }
}

// ─── 导入 ─────────────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn import_items(state: State<'_, AppState>, data: String) -> Result<u64, String> {
    use crate::models::ClipItem;
    let items: Vec<ClipItem> = serde_json::from_str(&data)
        .map_err(|e| format!("JSON 解析失败: {}", e))?;

    let mut count = 0u64;
    for item in items {
        // 跳过 hash 重复的条目
        match state.db.get_item_by_hash(&item.hash) {
            Ok(Some(_)) => continue,
            Ok(None) => {
                state.db.insert_item(&item).map_err(|e| e.to_string())?;
                count += 1;
            }
            Err(e) => return Err(e.to_string()),
        }
    }
    Ok(count)
}

// ─── 备份 ─────────────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn backup_database(_state: State<'_, AppState>) -> Result<String, String> {
    let db_path = Database::db_path_pub();
    let timestamp = chrono::Utc::now().format("%Y%m%d_%H%M%S");
    let backup_name = format!("clipboard_backup_{}.db", timestamp);
    let backup_path = db_path
        .parent()
        .ok_or("无法获取数据库目录")?
        .join(&backup_name);

    std::fs::copy(&db_path, &backup_path)
        .map_err(|e| format!("备份失败: {}", e))?;

    Ok(backup_path.to_string_lossy().to_string())
}

// ─── 还原 ─────────────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn restore_database(_state: State<'_, AppState>, path: String) -> Result<(), String> {
    let backup_path = std::path::PathBuf::from(&path);
    if !backup_path.exists() {
        return Err("备份文件不存在".to_string());
    }

    // 验证是否为有效 SQLite 文件（检查文件头 magic）
    let mut f = std::fs::File::open(&backup_path)
        .map_err(|e| format!("无法打开备份文件: {}", e))?;
    use std::io::Read;
    let mut magic = [0u8; 16];
    f.read_exact(&mut magic)
        .map_err(|e| format!("读取文件头失败: {}", e))?;
    if &magic[..6] != b"SQLite" {
        return Err("所选文件不是有效的 SQLite 数据库".to_string());
    }

    let db_path = Database::db_path_pub();
    std::fs::copy(&backup_path, &db_path)
        .map_err(|e| format!("还原失败: {}", e))?;

    Ok(())
}

// ─── VACUUM ────────────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn vacuum_database(state: State<'_, AppState>) -> Result<(), String> {
    state.db.vacuum().map_err(|e| e.to_string())
}

// ─── 重置所有数据 ──────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn reset_all_data(state: State<'_, AppState>) -> Result<(), String> {
    state.db.reset_all_data().map_err(|e| e.to_string())
}
