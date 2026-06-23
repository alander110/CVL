import { create } from 'zustand';
import type { ClipItem, DiffResult } from '../types';
import { compareItems } from '../hooks/useTauriCommand';

interface DiffState {
  leftSlot: ClipItem | null;
  rightSlot: ClipItem | null;
  diffResult: DiffResult | null;
  isComparing: boolean;
  viewMode: 'line' | 'word';

  setLeftSlot: (item: ClipItem) => void;
  setRightSlot: (item: ClipItem) => void;
  clearSlots: () => void;
  compare: () => Promise<void>;
  setViewMode: (mode: 'line' | 'word') => void;
  close: () => void;
}

export const useDiffStore = create<DiffState>((set, get) => ({
  leftSlot: null,
  rightSlot: null,
  diffResult: null,
  isComparing: false,
  viewMode: 'line',

  setLeftSlot: (item: ClipItem) => {
    set({ leftSlot: item });
    // 两个槽位都填满时自动启动对比
    const { rightSlot } = get();
    if (rightSlot) {
      get().compare();
    }
  },

  setRightSlot: (item: ClipItem) => {
    set({ rightSlot: item });
    const { leftSlot } = get();
    if (leftSlot) {
      get().compare();
    }
  },

  clearSlots: () => {
    set({ leftSlot: null, rightSlot: null, diffResult: null });
  },

  compare: async () => {
    const { leftSlot, rightSlot } = get();
    if (!leftSlot || !rightSlot) return;

    set({ isComparing: true });
    try {
      const result = await compareItems(leftSlot.id, rightSlot.id);
      set({ diffResult: result, isComparing: false });
    } catch (err) {
      console.error('compare error:', err);
      set({ isComparing: false });
    }
  },

  setViewMode: (mode: 'line' | 'word') => {
    set({ viewMode: mode });
  },

  close: () => {
    set({
      leftSlot: null,
      rightSlot: null,
      diffResult: null,
      isComparing: false,
    });
  },
}));
