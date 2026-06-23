import { useRef, useEffect, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useClipboardStore } from '../stores/clipboardStore';
import { copyToClipboard } from '../hooks/useTauriCommand';
import { getCurrentWindow } from '@tauri-apps/api/window';
import ClipItemCard from './ClipItemCard';

export default function ClipItemList() {
  const items = useClipboardStore((s) => s.items);
  const selectedIndex = useClipboardStore((s) => s.selectedIndex);
  const setSelectedIndex = useClipboardStore((s) => s.setSelectedIndex);
  const isLoading = useClipboardStore((s) => s.isLoading);

  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 84,
    overscan: 5,
  });

  // 键盘导航
  const handleKeyDown = useCallback(
    async (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = Math.min(selectedIndex + 1, items.length - 1);
        setSelectedIndex(next);
        virtualizer.scrollToIndex(next, { align: 'auto' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = Math.max(selectedIndex - 1, 0);
        setSelectedIndex(prev);
        virtualizer.scrollToIndex(prev, { align: 'auto' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = items[selectedIndex];
        if (item) {
          try {
            await copyToClipboard(item.id);
            const win = getCurrentWindow();
            await win.hide();
          } catch (err) {
            console.error('Enter copy error:', err);
          }
        }
      }
    },
    [items, selectedIndex, setSelectedIndex, virtualizer]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // 加载骨架屏
  if (isLoading && items.length === 0) {
    return (
      <div className="flex-1 overflow-hidden px-2 py-1">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="mx-0 my-0.5 h-[76px] rounded-lg bg-black/5 dark:bg-white/5 animate-pulse"
          />
        ))}
      </div>
    );
  }

  // 空状态
  if (!isLoading && items.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-gray-400 dark:text-gray-500">
        <span className="text-4xl opacity-40">📋</span>
        <p className="text-sm">暂无剪贴板记录</p>
        <p className="text-xs opacity-60">复制内容后将自动出现在这里</p>
      </div>
    );
  }

  return (
    <div ref={parentRef} className="flex-1 overflow-y-auto">
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const item = items[virtualItem.index];
          return (
            <div
              key={virtualItem.key}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: `${virtualItem.size}px`,
                transform: `translateY(${virtualItem.start}px)`,
              }}
            >
              <ClipItemCard
                item={item}
                isSelected={virtualItem.index === selectedIndex}
                index={virtualItem.index}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
