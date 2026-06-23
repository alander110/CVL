import { create } from 'zustand';
import type { ClipItem, DiffResult } from '../types';
import { compareItems } from '../hooks/useTauriCommand';

interface DiffState {
  pendingCompareItem: ClipItem | null;
  diffResult: DiffResult | null;
  isComparing: boolean;
  viewMode: 'line' | 'word';
  compareError: string | null;

  /** 首次点击设为待比对项，再次点击直接比对并跳转 */
  startCompare: (item: ClipItem) => Promise<void>;
  cancelCompare: () => void;
  setViewMode: (mode: 'line' | 'word') => void;
  close: () => void;
  clearError: () => void;
}

export const useDiffStore = create<DiffState>((set, get) => ({
  pendingCompareItem: null,
  diffResult: null,
  isComparing: false,
  viewMode: 'line',
  compareError: null,

  startCompare: async (item: ClipItem) => {
    const { pendingCompareItem } = get();

    // 没有待比对项 → 设为待比对
    if (!pendingCompareItem) {
      set({ pendingCompareItem: item, compareError: null });
      return;
    }

    // 点击的是同一个条目 → 取消
    if (pendingCompareItem.id === item.id) {
      set({ pendingCompareItem: null });
      return;
    }

    // 两个条目都已选择 → 开始比对
    set({ isComparing: true, pendingCompareItem: null, compareError: null });
    try {
      const result = await compareItems(pendingCompareItem.id, item.id);
      set({ diffResult: result, isComparing: false });
    } catch (err) {
      console.error('compare error:', err);
      const msg = err instanceof Error ? err.message : String(err);
      set({ isComparing: false, compareError: msg || '对比失败，请重试' });
    }
  },

  cancelCompare: () => {
    set({ pendingCompareItem: null, compareError: null });
  },

  setViewMode: (mode: 'line' | 'word') => {
    set({ viewMode: mode });
  },

  close: () => {
    set({
      pendingCompareItem: null,
      diffResult: null,
      isComparing: false,
      compareError: null,
    });
  },

  clearError: () => {
    set({ compareError: null });
  },
}));
