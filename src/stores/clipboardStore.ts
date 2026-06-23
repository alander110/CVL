import { create } from 'zustand';
import type { ClipItem, TypeFilter } from '../types';
import { getItems } from '../hooks/useTauriCommand';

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
    set({ typeFilter: filter, page: 1, selectedIndex: 0 });
    get().fetchItems();
  },

  setSearchQuery: (query) => {
    set({ searchQuery: query, page: 1, selectedIndex: 0 });
    get().fetchItems();
  },

  setSelectedIndex: (index) => {
    set({ selectedIndex: index });
  },

  removeItem: (id) => {
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
      total: Math.max(0, state.total - 1),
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
    set({ page: 1 });
    await get().fetchItems();
  },

  setStats: (stats) => {
    set({ stats });
  },
}));
