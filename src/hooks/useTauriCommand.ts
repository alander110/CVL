import { invoke } from '@tauri-apps/api/core';
import type { ClipItem, GetItemsParams, GetItemsResult, DbStats } from '../types';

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
