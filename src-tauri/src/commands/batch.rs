use tauri::State;

use crate::commands::AppState;
use crate::models::*;

#[tauri::command]
pub async fn batch_delete(state: State<'_, AppState>, ids: Vec<String>) -> Result<u64, String> {
    state.db.batch_delete(&ids).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn batch_permanent_delete(
    state: State<'_, AppState>,
    ids: Vec<String>,
) -> Result<u64, String> {
    state
        .db
        .batch_permanent_delete(&ids)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn batch_favorite(
    state: State<'_, AppState>,
    ids: Vec<String>,
    favorite: bool,
) -> Result<(), String> {
    state
        .db
        .batch_favorite(&ids, favorite)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn batch_add_tag(
    state: State<'_, AppState>,
    item_ids: Vec<String>,
    tag_id: String,
) -> Result<(), String> {
    state
        .db
        .batch_add_tag(&item_ids, &tag_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_deleted_items(
    state: State<'_, AppState>,
    page: u32,
    page_size: u32,
) -> Result<GetItemsResult, String> {
    state
        .db
        .get_deleted_items(page, page_size)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn restore_item(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.restore_item(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn restore_items(state: State<'_, AppState>, ids: Vec<String>) -> Result<u64, String> {
    state.db.restore_items(&ids).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn empty_recycle_bin(state: State<'_, AppState>) -> Result<u64, String> {
    state.db.empty_recycle_bin().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn edit_item_content(
    state: State<'_, AppState>,
    id: String,
    new_content: String,
) -> Result<(), String> {
    state
        .db
        .update_item_content(&id, &new_content)
        .map_err(|e| e.to_string())
}
