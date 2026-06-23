use tauri::State;

use crate::commands::AppState;
use crate::models::*;

#[tauri::command]
pub async fn create_tag(
    state: State<'_, AppState>,
    name: String,
    color: String,
    parent_id: Option<String>,
) -> Result<Tag, String> {
    state
        .db
        .create_tag(&name, &color, parent_id.as_deref())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_tag(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_tag(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn update_tag(
    state: State<'_, AppState>,
    id: String,
    name: Option<String>,
    color: Option<String>,
) -> Result<(), String> {
    if let Some(ref new_name) = name {
        state.db.rename_tag(&id, new_name).map_err(|e| e.to_string())?;
    }
    if let Some(ref new_color) = color {
        state.db.update_tag_color(&id, new_color).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn get_tags(state: State<'_, AppState>) -> Result<Vec<Tag>, String> {
    state.db.get_all_tags().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn add_item_tag(
    state: State<'_, AppState>,
    item_id: String,
    tag_id: String,
) -> Result<(), String> {
    state
        .db
        .add_tag_to_item(&item_id, &tag_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn remove_item_tag(
    state: State<'_, AppState>,
    item_id: String,
    tag_id: String,
) -> Result<(), String> {
    state
        .db
        .remove_tag_from_item(&item_id, &tag_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_item_tags(
    state: State<'_, AppState>,
    item_id: String,
) -> Result<Vec<Tag>, String> {
    state
        .db
        .get_tags_for_item(&item_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn merge_tags(
    state: State<'_, AppState>,
    source_id: String,
    target_id: String,
) -> Result<(), String> {
    state
        .db
        .merge_tags(&source_id, &target_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_items_by_tags(
    state: State<'_, AppState>,
    tag_ids: Vec<String>,
    use_and: bool,
    page: u32,
    page_size: u32,
) -> Result<GetItemsResult, String> {
    state
        .db
        .get_items_by_tags(&tag_ids, use_and, page, page_size)
        .map_err(|e| e.to_string())
}
