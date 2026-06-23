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

export type TypeFilter = 'all' | 'text' | 'image' | 'files' | 'code' | 'favorite';
