import { create } from 'zustand';
import { togglePause as tauriTogglePause } from '../hooks/useTauriCommand';

interface UIState {
  isPaused: boolean;
  isDarkMode: boolean;
  isSettingsOpen: boolean;

  togglePause: () => Promise<void>;
  setIsPaused: (paused: boolean) => void;
  setDarkMode: (dark: boolean) => void;
  toggleSettings: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  isPaused: false,
  isDarkMode: window.matchMedia('(prefers-color-scheme: dark)').matches,
  isSettingsOpen: false,

  togglePause: async () => {
    try {
      const newState = await tauriTogglePause();
      set({ isPaused: newState });
    } catch (err) {
      console.error('togglePause error:', err);
    }
  },

  setIsPaused: (paused) => {
    set({ isPaused: paused });
  },

  setDarkMode: (dark) => {
    set({ isDarkMode: dark });
    if (dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  },

  toggleSettings: () => {
    set((state) => ({ isSettingsOpen: !state.isSettingsOpen }));
  },
}));
