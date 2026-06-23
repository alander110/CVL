import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';

// ── 类型定义 ───────────────────────────────────────────────────────────────────

export type Theme = 'light' | 'dark' | 'system';
export type FontSize = 'small' | 'medium' | 'large' | 'xlarge';
export type PasteFormat = 'original' | 'plain';

export interface Settings {
  // 通用
  'general.maxHistoryItems': number;
  'general.autoClearDays': number;
  'general.excludeFavorites': boolean;
  'general.excludePinned': boolean;
  'general.excludeTagged': boolean;
  'general.launchAtStartup': boolean;
  'general.startMinimized': boolean;
  'general.pasteFormat': PasteFormat;
  'general.internalCopyDebounce': number;
  // 外观
  'appearance.theme': Theme;
  'appearance.accentColor': string;
  'appearance.fontSize': FontSize;
  'appearance.fontFamily': string;
  'appearance.monoFont': string;
  'appearance.opacity': number;
  'appearance.compactMode': boolean;
  'appearance.acrylicEffect': boolean;
  'appearance.showThumbnails': boolean;
  // 行为
  'behavior.closeOnBlur': boolean;
  // 隐私
  'privacy.blacklist': string;
  // 快捷键
  'shortcut.toggleWindow': string;
  'shortcut.togglePause': string;
  'shortcut.quickPaste1': string;
  'shortcut.quickPaste2': string;
  'shortcut.quickPaste3': string;
  'shortcut.quickPaste4': string;
  'shortcut.quickPaste5': string;
  'shortcut.quickPaste6': string;
  'shortcut.quickPaste7': string;
  'shortcut.quickPaste8': string;
  'shortcut.quickPaste9': string;
  'shortcut.quickFavorite': string;
}

const DEFAULTS: Settings = {
  'general.maxHistoryItems': 1000,
  'general.autoClearDays': 0,
  'general.excludeFavorites': true,
  'general.excludePinned': true,
  'general.excludeTagged': false,
  'general.launchAtStartup': false,
  'general.startMinimized': false,
  'general.pasteFormat': 'original',
  'general.internalCopyDebounce': 800,
  'appearance.theme': 'system',
  'appearance.accentColor': '#3b82f6',
  'appearance.fontSize': 'medium',
  'appearance.fontFamily': 'system',
  'appearance.monoFont': 'Cascadia Code',
  'appearance.opacity': 85,
  'appearance.compactMode': false,
  'appearance.acrylicEffect': true,
  'appearance.showThumbnails': true,
  'behavior.closeOnBlur': false,
  'privacy.blacklist': '[]',
  'shortcut.toggleWindow': 'Ctrl+Shift+V',
  'shortcut.togglePause': 'Ctrl+Shift+P',
  'shortcut.quickPaste1': '',
  'shortcut.quickPaste2': '',
  'shortcut.quickPaste3': '',
  'shortcut.quickPaste4': '',
  'shortcut.quickPaste5': '',
  'shortcut.quickPaste6': '',
  'shortcut.quickPaste7': '',
  'shortcut.quickPaste8': '',
  'shortcut.quickPaste9': '',
  'shortcut.quickFavorite': '',
};

// ── Store ─────────────────────────────────────────────────────────────────────

interface SettingsState {
  settings: Partial<Settings>;
  isLoading: boolean;

  fetchSettings: () => Promise<void>;
  updateSetting: (key: string, value: string) => Promise<void>;
  getSetting: <T>(key: string, defaultValue: T) => T;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: {},
  isLoading: false,

  fetchSettings: async () => {
    set({ isLoading: true });
    try {
      const pairs = await invoke<[string, string][]>('get_settings');
      const settings: Partial<Settings> = {};
      for (const [key, value] of pairs) {
        // 尝试解析数字、布尔
        try {
          (settings as Record<string, unknown>)[key] = JSON.parse(value);
        } catch {
          (settings as Record<string, unknown>)[key] = value;
        }
      }
      set({ settings });
    } catch (err) {
      console.error('fetchSettings error:', err);
    } finally {
      set({ isLoading: false });
    }
  },

  updateSetting: async (key: string, value: string) => {
    // 先乐观更新本地状态
    set((state) => {
      const next = { ...state.settings };
      try {
        (next as Record<string, unknown>)[key] = JSON.parse(value);
      } catch {
        (next as Record<string, unknown>)[key] = value;
      }
      return { settings: next };
    });
    // 持久化到后端
    await invoke('update_setting', { key, value });
  },

  getSetting: <T>(key: string, defaultValue: T): T => {
    const { settings } = get();
    const val = (settings as Record<string, unknown>)[key];
    if (val === undefined || val === null) return defaultValue;
    return val as T;
  },
}));
