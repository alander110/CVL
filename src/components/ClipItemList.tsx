import { useRef, useEffect, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useClipboardStore } from '../stores/clipboardStore';
import { copyToClipboard } from '../hooks/useTauriCommand';
import { getCurrentWindow } from '@tauri-apps/api/window';
import ClipItemCard from './ClipItemCard';
import { EmptyClipboardIcon } from '../utils/icons';

export default function ClipItemList() {
  const items = useClipboardStore((s) => s.items);
  const selectedIndex = useClipboardStore((s) => s.selectedIndex);
  const setSelectedIndex = useClipboardStore((s) => s.setSelectedIndex);
  const isLoading = useClipboardStore((s) => s.isLoading);
  const isMultiSelectMode = useClipboardStore((s) => s.isMultiSelectMode);
  const editingItemId = useClipboardStore((s) => s.editingItemId);

  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 84,
    overscan: 8,
    measureElement: (element) => element.getBoundingClientRect().height,
  });

  // 键盘导航
  const handleKeyDown = useCallback(
    async (e: KeyboardEvent) => {
      // 编辑模式下不拦截大部分键盘事件
      if (editingItemId) return;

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
      } else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
        // Ctrl+A 全选
        e.preventDefault();
        useClipboardStore.getState().selectAll();
      } else if (e.key === 'F2') {
        // F2 进入编辑模式
        e.preventDefault();
        const item = items[selectedIndex];
        if (item && ['text', 'html', 'rtf'].includes(item.item_type)) {
          useClipboardStore.getState().setEditingItemId(item.id);
        }
      } else if (e.key === 'Delete') {
        // Delete 删除选中项
        const { selectedIds, batchDelete } = useClipboardStore.getState();
        if (selectedIds.size > 1) {
          e.preventDefault();
          batchDelete();
        }
      }
    },
    [items, selectedIndex, setSelectedIndex, virtualizer, editingItemId]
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
        <span className="opacity-40"><EmptyClipboardIcon className="size-16" /></span>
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
              data-index={virtualItem.index}
              ref={virtualizer.measureElement}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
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
