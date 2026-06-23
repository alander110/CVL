export interface ClipItem {
  id: string;
  item_type: string; // text | html | rtf | image | files | csv | document
  subtype: string;
  content: string;
  content_plain: string;
  content_formats: string; // JSON array string
  preview: string;
  hash: string;
  size: number;
  source_app: string;
  source_window: string;
  source_app_path: string;
  language: string | null;
  is_favorite: boolean;
  is_pinned: boolean;
  is_deleted: boolean;
  deleted_at: number | null;
  copy_count: number;
  created_at: number; // Unix ms
  last_used_at: number;
  pinned_order: number;
  metadata: string; // JSON string
}

export interface GetItemsParams {
  page: number;
  page_size: number;
  type_filter: string | null;
  search_query: string | null;
  favorites_only: boolean;
  include_deleted: boolean;
}

export interface GetItemsResult {
  items: ClipItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface DbStats {
  total_items: number;
  db_size_bytes: number;
}

export type TypeFilter = 'all' | 'text' | 'image' | 'files' | 'code' | 'favorite' | 'html' | 'rtf' | 'document' | 'csv';

export interface Tag {
  id: string;
  name: string;
  color: string;
  parent_id: string | null;
  sort_order: number;
  is_auto: boolean;
  auto_rule: string | null;
  created_at: number;
  item_count: number;
}

export interface ItemTag {
  item_id: string;
  tag_id: string;
  created_at: number;
}

export interface DiffLine {
  line_type: 'equal' | 'insert' | 'delete';
  old_line: number | null;
  new_line: number | null;
  content: string;
}

export interface DiffStats {
  total_lines: number;
  added: number;
  removed: number;
  modified: number;
  similarity: number;
}

export interface DiffResult {
  lines: DiffLine[];
  stats: DiffStats;
  left_item: ClipItem;
  right_item: ClipItem;
}

export interface ImageData {
  original_path: string;
  thumbnail_path: string | null;
  thumbnail_data_url: string | null;
  width: number;
  height: number;
  format: string;
  size: number;
}

export interface FormatResult {
  formatted: string;
  success: boolean;
  error: string | null;
}

export interface DragData {
  original_path: string;
  thumbnail_path: string | null;
  file_paths: string[] | null;
}
