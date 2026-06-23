use similar::{ChangeTag, TextDiff};
use tauri::State;

use crate::commands::AppState;
use crate::models::*;

/// 对比两个剪贴板条目
#[tauri::command]
pub async fn compare_items(
    state: State<'_, AppState>,
    item_id_1: String,
    item_id_2: String,
) -> Result<DiffResult, String> {
    // 1. 从数据库获取两个条目
    let left = state
        .db
        .get_item_by_id(&item_id_1)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("条目 {} 不存在", item_id_1))?;

    let right = state
        .db
        .get_item_by_id(&item_id_2)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("条目 {} 不存在", item_id_2))?;

    // 2. 使用 similar::TextDiff::from_lines 对比 content_plain
    let text_diff = TextDiff::from_lines(&left.content_plain, &right.content_plain);

    // 3. 遍历 changes 生成 DiffLine 列表
    let mut lines: Vec<DiffLine> = Vec::new();
    let mut old_line: u32 = 0;
    let mut new_line: u32 = 0;
    let mut added: u32 = 0;
    let mut removed: u32 = 0;
    let mut modified: u32 = 0;
    let mut total_changes: u32 = 0;

    for change in text_diff.iter_all_changes() {
        let line_type = match change.tag() {
            ChangeTag::Equal => "equal",
            ChangeTag::Delete => "delete",
            ChangeTag::Insert => "insert",
        };

        let (old_ln, new_ln) = match change.tag() {
            ChangeTag::Equal => {
                old_line += 1;
                new_line += 1;
                (Some(old_line), Some(new_line))
            }
            ChangeTag::Delete => {
                old_line += 1;
                (Some(old_line), None)
            }
            ChangeTag::Insert => {
                new_line += 1;
                (None, Some(new_line))
            }
        };

        if change.tag() == ChangeTag::Delete {
            removed += 1;
            total_changes += 1;
        } else if change.tag() == ChangeTag::Insert {
            added += 1;
            total_changes += 1;
        }

        lines.push(DiffLine {
            line_type: line_type.to_string(),
            old_line: old_ln,
            new_line: new_ln,
            content: change.to_string(),
        });
    }

    // 4. 计算统计信息
    let total_lines = std::cmp::max(old_line, new_line);
    // modified 近似为 min(added, removed)，即配对的增删视为"修改"
    modified = std::cmp::min(added, removed);
    let similarity = if total_lines == 0 {
        1.0
    } else {
        1.0 - (total_changes as f64 / total_lines as f64)
    };

    let stats = DiffStats {
        total_lines,
        added,
        removed,
        modified,
        similarity,
    };

    // 5. 保存到 diff_history 表
    let _ = state.db.save_diff_history(&item_id_1, &item_id_2);

    // 6. 返回 DiffResult
    Ok(DiffResult {
        lines,
        stats,
        left_item: left,
        right_item: right,
    })
}

/// 获取对比历史
#[tauri::command]
pub async fn get_diff_history(state: State<'_, AppState>) -> Result<Vec<DiffHistory>, String> {
    state
        .db
        .get_diff_history(10)
        .map_err(|e| e.to_string())
}

/// 清空对比历史
#[tauri::command]
pub async fn clear_diff_history(state: State<'_, AppState>) -> Result<(), String> {
    state.db.clear_diff_history().map_err(|e| e.to_string())
}
