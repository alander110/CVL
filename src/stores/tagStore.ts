import { create } from 'zustand';
import type { Tag, GetItemsResult } from '../types';
import {
  getTags,
  createTag as apiCreateTag,
  deleteTag as apiDeleteTag,
  updateTag as apiUpdateTag,
  mergeTags as apiMergeTags,
  addItemTag as apiAddItemTag,
  removeItemTag as apiRemoveItemTag,
  getItemTags as apiGetItemTags,
  getItemsByTags as apiGetItemsByTags,
} from '../hooks/useTauriCommand';

interface TagState {
  tags: Tag[];
  selectedTagIds: string[];
  tagFilterMode: 'and' | 'or';
  isLoading: boolean;
  itemTagsMap: Record<string, Tag[]>;

  fetchTags: () => Promise<void>;
  createTag: (name: string, color: string, parentId?: string) => Promise<Tag | null>;
  deleteTag: (id: string) => Promise<void>;
  updateTag: (id: string, name?: string, color?: string) => Promise<void>;
  mergeTags: (sourceId: string, targetId: string) => Promise<void>;
  toggleTagFilter: (tagId: string) => void;
  clearTagFilter: () => void;
  setFilterMode: (mode: 'and' | 'or') => void;
  fetchItemTags: (itemId: string) => Promise<Tag[]>;
  addItemTag: (itemId: string, tagId: string) => Promise<void>;
  removeItemTag: (itemId: string, tagId: string) => Promise<void>;
  getFilteredItems: (page: number, pageSize: number) => Promise<GetItemsResult | null>;
}

export const useTagStore = create<TagState>((set, get) => ({
  tags: [],
  selectedTagIds: [],
  tagFilterMode: 'or',
  isLoading: false,
  itemTagsMap: {},

  fetchTags: async () => {
    set({ isLoading: true });
    try {
      const tags = await getTags();
      set({ tags, isLoading: false });
    } catch (err) {
      console.error('fetchTags error:', err);
      set({ isLoading: false });
    }
  },

  createTag: async (name: string, color: string, parentId?: string) => {
    try {
      const tag = await apiCreateTag(name, color, parentId);
      set((state) => ({ tags: [...state.tags, tag] }));
      return tag;
    } catch (err) {
      console.error('createTag error:', err);
      return null;
    }
  },

  deleteTag: async (id: string) => {
    try {
      await apiDeleteTag(id);
      set((state) => ({
        tags: state.tags.filter((t) => t.id !== id),
        selectedTagIds: state.selectedTagIds.filter((tid) => tid !== id),
      }));
    } catch (err) {
      console.error('deleteTag error:', err);
    }
  },

  updateTag: async (id: string, name?: string, color?: string) => {
    try {
      await apiUpdateTag(id, name, color);
      set((state) => ({
        tags: state.tags.map((t) =>
          t.id === id
            ? { ...t, ...(name !== undefined && { name }), ...(color !== undefined && { color }) }
            : t,
        ),
      }));
    } catch (err) {
      console.error('updateTag error:', err);
    }
  },

  mergeTags: async (sourceId: string, targetId: string) => {
    try {
      await apiMergeTags(sourceId, targetId);
      set((state) => ({
        tags: state.tags.filter((t) => t.id !== sourceId),
        selectedTagIds: state.selectedTagIds.filter((tid) => tid !== sourceId),
      }));
      // Refresh tags to get updated item_count
      get().fetchTags();
    } catch (err) {
      console.error('mergeTags error:', err);
    }
  },

  toggleTagFilter: (tagId: string) => {
    set((state) => {
      const exists = state.selectedTagIds.includes(tagId);
      return {
        selectedTagIds: exists
          ? state.selectedTagIds.filter((id) => id !== tagId)
          : [...state.selectedTagIds, tagId],
      };
    });
  },

  clearTagFilter: () => {
    set({ selectedTagIds: [] });
  },

  setFilterMode: (mode: 'and' | 'or') => {
    set({ tagFilterMode: mode });
  },

  fetchItemTags: async (itemId: string) => {
    try {
      const tags = await apiGetItemTags(itemId);
      set((state) => ({
        itemTagsMap: { ...state.itemTagsMap, [itemId]: tags },
      }));
      return tags;
    } catch (err) {
      console.error('fetchItemTags error:', err);
      return [];
    }
  },

  addItemTag: async (itemId: string, tagId: string) => {
    try {
      await apiAddItemTag(itemId, tagId);
      // Refresh item tags and tag list (for item_count update)
      get().fetchItemTags(itemId);
      get().fetchTags();
    } catch (err) {
      console.error('addItemTag error:', err);
    }
  },

  removeItemTag: async (itemId: string, tagId: string) => {
    try {
      await apiRemoveItemTag(itemId, tagId);
      set((state) => ({
        itemTagsMap: {
          ...state.itemTagsMap,
          [itemId]: (state.itemTagsMap[itemId] ?? []).filter((t) => t.id !== tagId),
        },
      }));
      get().fetchTags();
    } catch (err) {
      console.error('removeItemTag error:', err);
    }
  },

  getFilteredItems: async (page: number, pageSize: number) => {
    const { selectedTagIds, tagFilterMode } = get();
    if (selectedTagIds.length === 0) return null;
    try {
      return await apiGetItemsByTags(selectedTagIds, tagFilterMode === 'and', page, pageSize);
    } catch (err) {
      console.error('getFilteredItems error:', err);
      return null;
    }
  },
}));
