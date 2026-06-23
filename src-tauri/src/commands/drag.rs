use serde::{Deserialize, Serialize};
use tauri::State;

use crate::commands::AppState;

// ─── 响应结构 ─────────────────────────────────────────────────────────────────

/// 拖拽数据（前端用于设置 DataTransfer）
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DragData {
    /// 原图路径（图片类型）或首个文件路径
    pub original_path: String,
    /// 缩略图路径
    pub thumbnail_path: Option<String>,
    /// 文件路径列表（文件类型时有多条）
    pub file_paths: Option<Vec<String>>,
}

// ─── 命令 ──────────────────────────────────────────────────────────────────────

/// 获取拖拽所需的文件路径信息
///
/// 图片类型：返回原图路径 + 缩略图路径
/// 文件类型：返回文件路径列表
#[tauri::command]
pub async fn start_drag(
    state: State<'_, AppState>,
    id: String,
) -> Result<DragData, String> {
    let item = state
        .db
        .get_item_by_id(&id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("条目 {} 不存在", id))?;

    let images_dir = crate::db::Database::images_dir();

    match item.item_type.as_str() {
        "image" => {
            // 原图路径：直接使用 item.content（基于 hash 的正确绝对路径）
            let original_path = item.content.clone();

            let path = std::path::Path::new(&original_path);
            let parent = path.parent().unwrap_or(std::path::Path::new(""));

            // 缩略图路径：images/thumbnails/{hash}_thumb.webp
            let thumb_path = parent
                .parent()
                .unwrap_or(&images_dir)
                .join("thumbnails")
                .join(format!(
                    "{}_thumb.webp",
                    path.file_stem().unwrap_or_default().to_string_lossy()
                ));
            let thumbnail_path = if thumb_path.exists() {
                Some(thumb_path.to_string_lossy().to_string())
            } else {
                None
            };

            Ok(DragData {
                original_path: original_path.clone(),
                thumbnail_path,
                file_paths: Some(vec![original_path]),
            })
        }
        "files" => {
            // content 是 JSON 文件路径数组
            let file_paths: Vec<String> = serde_json::from_str(&item.content)
                .unwrap_or_else(|_| {
                    // 降级：每行一个路径
                    item.content
                        .lines()
                        .map(|l| l.to_string())
                        .collect()
                });

            let first_path = file_paths.first().cloned().unwrap_or_default();

            Ok(DragData {
                original_path: first_path,
                thumbnail_path: None,
                file_paths: Some(file_paths),
            })
        }
        _ => {
            // 其他类型：content 作为纯文本路径（仅做降级）
            Ok(DragData {
                original_path: String::new(),
                thumbnail_path: None,
                file_paths: None,
            })
        }
    }
}
