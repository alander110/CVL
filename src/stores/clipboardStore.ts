import { create } from 'zustand';
import type { ClipItem, TypeFilter } from '../types';
import {
  getItems,
  batchDelete as tauriBatchDelete,
  batchFavorite as tauriBatchFavorite,
  batchAddTag as tauriBatchAddTag,
} from '../hooks/useTauriCommand';

interface ClipboardState {
  items: ClipItem[];
  total: number;
  page: number;
  pageSize: number;
  typeFilter: TypeFilter;
  searchQuery: string;
  selectedIndex: number;
  isLoading: boolean;
  stats: { total_items: number; db_size_bytes: number } | null;

  // 多选相关
  selectedIds: Set<string>;
  isMultiSelectMode: boolean;
  lastSelectedIndex: number | null;

  // 回收站
  isRecycleBinOpen: boolean;

  // 编辑
  editingItemId: string | null;

  // Actions
  fetchItems: () => Promise<void>;
  setTypeFilter: (filter: TypeFilter) => void;
  setSearchQuery: (query: string) => void;
  setSelectedIndex: (index: number) => void;
  removeItem: (id: string) => void;
  toggleItemFavorite: (id: string) => void;
  toggleItemPin: (id: string) => void;
  refreshList: () => Promise<void>;
  setStats: (stats: { total_items: number; db_size_bytes: number }) => void;

  // 多选 Actions
  toggleSelect: (id: string, index: number, shiftKey: boolean, ctrlKey: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  batchDelete: () => Promise<void>;
  batchFavorite: (favorite: boolean) => Promise<void>;
  batchAddTag: (tagId: string) => Promise<void>;

  // 回收站 Actions
  setRecycleBinOpen: (open: boolean) => void;

  // 编辑 Actions
  setEditingItemId: (id: string | null) => void;
}

export const useClipboardStore = create<ClipboardState>((set, get) => ({
  items: [],
  total: 0,
  page: 1,
  pageSize: 50,
  typeFilter: 'all',
  searchQuery: '',
  selectedIndex: 0,
  isLoading: false,
  stats: null,

  // 多选
  selectedIds: new Set<string>(),
  isMultiSelectMode: false,
  lastSelectedIndex: null,

  // 回收站
  isRecycleBinOpen: false,

  // 编辑
  editingItemId: null,

  fetchItems: async () => {
    const { page, pageSize, typeFilter, searchQuery } = get();
    set({ isLoading: true });
    try {
      const favoritesOnly = typeFilter === 'favorite';
      let type_filter: string | null = null;
      if (typeFilter === 'text') type_filter = 'text';
      else if (typeFilter === 'image') type_filter = 'image';
      else if (typeFilter === 'files') type_filter = 'files';
      else if (typeFilter === 'code') type_filter = 'code';
      else if (typeFilter === 'html') type_filter = 'html';
      else if (typeFilter === 'rtf') type_filter = 'rtf';
      else if (typeFilter === 'document') type_filter = 'document';
      else if (typeFilter === 'csv') type_filter = 'csv';

      const result = await getItems({
        page,
        page_size: pageSize,
        type_filter,
        search_query: searchQuery.trim() || null,
        favorites_only: favoritesOnly,
        include_deleted: false,
      });
      set({
        items: result.items,
        total: result.total,
        isLoading: false,
        selectedIndex: 0,
      });
    } catch (err) {
      console.error('fetchItems error:', err);
      set({ isLoading: false });
    }
  },

  setTypeFilter: (filter) => {
    set({ typeFilter: filter, page: 1, selectedIndex: 0, selectedIds: new Set(), isMultiSelectMode: false });
    get().fetchItems();
  },

  setSearchQuery: (query) => {
    set({ searchQuery: query, page: 1, selectedIndex: 0, selectedIds: new Set(), isMultiSelectMode: false });
    get().fetchItems();
  },

  setSelectedIndex: (index) => {
    set({ selectedIndex: index });
  },

  removeItem: (id) => {
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
      total: Math.max(0, state.total - 1),
      selectedIds: new Set([...state.selectedIds].filter((sid) => sid !== id)),
    }));
  },

  toggleItemFavorite: (id) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, is_favorite: !item.is_favorite } : item
      ),
    }));
  },

  toggleItemPin: (id) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, is_pinned: !item.is_pinned } : item
      ),
    }));
  },

  refreshList: async () => {
    set({ page: 1, selectedIds: new Set(), isMultiSelectMode: false });
    await get().fetchItems();
  },

  setStats: (stats) => {
    set({ stats });
  },

  // ── 多选 Actions ──────────────────────────────────────────────────────────────

  toggleSelect: (id, index, shiftKey, ctrlKey) => {
    set((state) => {
      const newSelected = new Set(state.selectedIds);

      if (shiftKey && state.lastSelectedIndex !== null) {
        // Shift+点击：范围选择
        const start = Math.min(state.lastSelectedIndex, index);
        const end = Math.max(state.lastSelectedIndex, index);
        for (let i = start; i <= end; i++) {
          const item = state.items[i];
          if (item) newSelected.add(item.id);
        }
      } else if (ctrlKey) {
        // Ctrl+点击：切换选中
        if (newSelected.has(id)) {
          newSelected.delete(id);
        } else {
          newSelected.add(id);
        }
      } else {
        // 普通点击：仅选中当前
        newSelected.clear();
        newSelected.add(id);
      }

      const isMulti = newSelected.size > 1;
      return {
        selectedIds: newSelected,
        isMultiSelectMode: isMulti,
        lastSelectedIndex: index,
        selectedIndex: index,
      };
    });
  },

  selectAll: () => {
    const { items } = get();
    const limit = Math.min(items.length, 500);
    const newSelected = new Set<string>();
    for (let i = 0; i < limit; i++) {
      newSelected.add(items[i].id);
    }
    set({ selectedIds: newSelected, isMultiSelectMode: newSelected.size > 1 });
  },

  clearSelection: () => {
    set({ selectedIds: new Set(), isMultiSelectMode: false });
  },

  batchDelete: async () => {
    const { selectedIds } = get();
    if (selectedIds.size === 0) return;
    try {
      await tauriBatchDelete([...selectedIds]);
      set((state) => ({
        items: state.items.filter((item) => !selectedIds.has(item.id)),
        total: Math.max(0, state.total - selectedIds.size),
        selectedIds: new Set(),
        isMultiSelectMode: false,
        selectedIndex: 0,
      }));
    } catch (err) {
      console.error('batchDelete error:', err);
    }
  },

  batchFavorite: async (favorite: boolean) => {
    const { selectedIds } = get();
    if (selectedIds.size === 0) return;
    try {
      await tauriBatchFavorite([...selectedIds], favorite);
      set((state) => ({
        items: state.items.map((item) =>
          selectedIds.has(item.id) ? { ...item, is_favorite: favorite } : item
        ),
        selectedIds: new Set(),
        isMultiSelectMode: false,
      }));
    } catch (err) {
      console.error('batchFavorite error:', err);
    }
  },

  batchAddTag: async (tagId: string) => {
    const { selectedIds } = get();
    if (selectedIds.size === 0) return;
    try {
      await tauriBatchAddTag([...selectedIds], tagId);
      set({ selectedIds: new Set(), isMultiSelectMode: false });
    } catch (err) {
      console.error('batchAddTag error:', err);
    }
  },

  // ── 回收站 Actions ────────────────────────────────────────────────────────────

  setRecycleBinOpen: (open) => {
    set({ isRecycleBinOpen: open });
  },

  // ── 编辑 Actions ──────────────────────────────────────────────────────────────

  setEditingItemId: (id) => {
    set({ editingItemId: id });
  },
}));
