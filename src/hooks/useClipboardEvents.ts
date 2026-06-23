import { useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useClipboardStore } from '../stores/clipboardStore';
import { useUIStore } from '../stores/uiStore';

export function useClipboardEvents() {
  const refreshList = useClipboardStore((s) => s.refreshList);
  const setIsPaused = useUIStore((s) => s.setIsPaused);

  useEffect(() => {
    let unlistenClipboard: (() => void) | undefined;
    let unlistenPause: (() => void) | undefined;

    const setup = async () => {
      unlistenClipboard = await listen<void>('clipboard-changed', () => {
        refreshList();
      });

      unlistenPause = await listen<boolean>('pause-changed', (event) => {
        setIsPaused(event.payload);
      });
    };

    setup().catch(console.error);

    return () => {
      unlistenClipboard?.();
      unlistenPause?.();
    };
  }, [refreshList, setIsPaused]);
}
