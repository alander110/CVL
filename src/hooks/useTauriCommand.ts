import { invoke } from '@tauri-apps/api/core';
import type { ClipItem, GetItemsParams, GetItemsResult, DbStats, Tag, DiffResult, ImageData, FormatResult } from '../types';

export async function getItems(params: GetItemsParams): Promise<GetItemsResult> {
  return invoke<GetItemsResult>('get_items', { params });
}

export async function deleteItem(id: string): Promise<void> {
  return invoke<void>('delete_item', { id });
}

export async function permanentDeleteItem(id: string): Promise<void> {
  return invoke<void>('permanent_delete_item', { id });
}

export async function toggleFavorite(id: string): Promise<boolean> {
  return invoke<boolean>('toggle_favorite', { id });
}

export async function togglePin(id: string): Promise<boolean> {
  return invoke<boolean>('toggle_pin', { id });
}

export async function searchItems(query: string): Promise<ClipItem[]> {
  return invoke<ClipItem[]>('search_items', { query });
}

export async function copyToClipboard(id: string): Promise<void> {
  return invoke<void>('copy_to_clipboard', { id });
}

export async function getStats(): Promise<DbStats> {
  return invoke<DbStats>('get_stats');
}

export async function togglePause(): Promise<boolean> {
  return invoke<boolean>('toggle_pause');
}

export async function clearHistory(): Promise<number> {
  return invoke<number>('clear_history');
}

// ── 标签相关 ──────────────────────────────────────────────────────────────────

export async function createTag(name: string, color: string, parentId?: string): Promise<Tag> {
  return invoke<Tag>('create_tag', { name, color, parentId: parentId ?? null });
}

export async function deleteTag(id: string): Promise<void> {
  return invoke<void>('delete_tag', { id });
}

export async function updateTag(id: string, name?: string, color?: string): Promise<void> {
  return invoke<void>('update_tag', { id, name: name ?? null, color: color ?? null });
}

export async function getTags(): Promise<Tag[]> {
  return invoke<Tag[]>('get_tags');
}

export async function addItemTag(itemId: string, tagId: string): Promise<void> {
  return invoke<void>('add_item_tag', { itemId, tagId });
}

export async function removeItemTag(itemId: string, tagId: string): Promise<void> {
  return invoke<void>('remove_item_tag', { itemId, tagId });
}

export async function getItemTags(itemId: string): Promise<Tag[]> {
  return invoke<Tag[]>('get_item_tags', { itemId });
}

export async function mergeTags(sourceId: string, targetId: string): Promise<void> {
  return invoke<void>('merge_tags', { sourceId, targetId });
}

export async function getItemsByTags(
  tagIds: string[],
  useAnd: boolean,
  page: number,
  pageSize: number,
): Promise<GetItemsResult> {
  return invoke<GetItemsResult>('get_items_by_tags', { tagIds, useAnd, page, pageSize });
}

// ── 对比相关 ────────────────────────────────────────────────────────────────────

export async function compareItems(itemId1: string, itemId2: string): Promise<DiffResult> {
  return invoke<DiffResult>('compare_items', { item_id_1: itemId1, item_id_2: itemId2 });
}

export async function getDiffHistory(): Promise<Array<{
  id: number;
  item_id_1: string;
  item_id_2: string;
  created_at: number;
}>> {
  return invoke('get_diff_history');
}

export async function clearDiffHistory(): Promise<void> {
  return invoke<void>('clear_diff_history');
}

// ── 拖拽相关 ────────────────────────────────────────────────────────────────────

export async function startDrag(id: string) {
  return invoke('start_drag', { id });
}

// ── 图片相关 ────────────────────────────────────────────────────────────────────

export async function getImageData(id: string): Promise<ImageData> {
  return invoke<ImageData>('get_image_data', { id });
}

export async function convertImage(id: string, targetFormat: string): Promise<string> {
  return invoke<string>('convert_image', { id, targetFormat });
}

// ── 代码相关 ────────────────────────────────────────────────────────────────────

export async function formatCode(content: string, language: string): Promise<FormatResult> {
  return invoke<FormatResult>('format_code', { content, language });
}

export async function detectLanguage(content: string): Promise<string> {
  return invoke<string>('detect_language', { content });
}

// ── 批量操作 ────────────────────────────────────────────────────────────────────

export async function batchDelete(ids: string[]): Promise<number> {
  return invoke<number>('batch_delete', { ids });
}

export async function batchPermanentDelete(ids: string[]): Promise<number> {
  return invoke<number>('batch_permanent_delete', { ids });
}

export async function batchFavorite(ids: string[], favorite: boolean): Promise<void> {
  return invoke<void>('batch_favorite', { ids, favorite });
}

export async function batchAddTag(itemIds: string[], tagId: string): Promise<void> {
  return invoke<void>('batch_add_tag', { itemIds, tagId });
}

// ── 回收站 ──────────────────────────────────────────────────────────────────────

export async function getDeletedItems(page: number, pageSize: number): Promise<GetItemsResult> {
  return invoke<GetItemsResult>('get_deleted_items', { page, pageSize });
}

export async function restoreItem(id: string): Promise<void> {
  return invoke<void>('restore_item', { id });
}

export async function restoreItems(ids: string[]): Promise<number> {
  return invoke<number>('restore_items', { ids });
}

export async function emptyRecycleBin(): Promise<number> {
  return invoke<number>('empty_recycle_bin');
}

// ── 内容编辑 ────────────────────────────────────────────────────────────────────

export async function editItemContent(id: string, newContent: string): Promise<void> {
  return invoke<void>('edit_item_content', { id, newContent });
}

// ── 设置相关 ────────────────────────────────────────────────────────────────────

export interface AppInfo {
  version: string;
  db_path: string;
  db_size_bytes: number;
  images_path: string;
  total_items: number;
  os_version: string;
}

export async function getSettings(): Promise<[string, string][]> {
  return invoke<[string, string][]>('get_settings');
}

export async function updateSetting(key: string, value: string): Promise<void> {
  return invoke<void>('update_setting', { key, value });
}

export async function getAppInfo(): Promise<AppInfo> {
  return invoke<AppInfo>('get_app_info');
}

export async function exportItems(ids: string[], format: string): Promise<string> {
  return invoke<string>('export_items', { ids, format });
}

export async function importItems(data: string): Promise<number> {
  return invoke<number>('import_items', { data });
}

export async function backupDatabase(): Promise<string> {
  return invoke<string>('backup_database');
}

export async function restoreDatabase(path: string): Promise<void> {
  return invoke<void>('restore_database', { path });
}

export async function vacuumDatabase(): Promise<void> {
  return invoke<void>('vacuum_database');
}

export async function resetAllData(): Promise<void> {
  return invoke<void>('reset_all_data');
}
