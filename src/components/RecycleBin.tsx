import { useState, useEffect, useCallback, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useClipboardStore } from '../stores/clipboardStore';
import {
  getDeletedItems,
  restoreItem as tauriRestoreItem,
  permanentDeleteItem as tauriPermanentDelete,
  emptyRecycleBin as tauriEmptyRecycleBin,
  restoreItems as tauriRestoreItems,
  batchPermanentDelete as tauriBatchPermanentDelete,
} from '../hooks/useTauriCommand';
import { formatRelativeTime, getTypeLabel, getTypeIcon, formatFileSize } from '../utils/format';
import { TrashIcon, CloseIcon } from '../utils/icons';
import type { ClipItem } from '../types';

export default function RecycleBin() {
  const isRecycleBinOpen = useClipboardStore((s) => s.isRecycleBinOpen);
  const setRecycleBinOpen = useClipboardStore((s) => s.setRecycleBinOpen);
  const refreshList = useClipboardStore((s) => s.refreshList);

  const [items, setItems] = useState<ClipItem[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 72,
    overscan: 5,
  });

  // 加载回收站数据
  const fetchDeleted = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await getDeletedItems(1, 200);
      setItems(result.items);
      setTotal(result.total);
    } catch (err) {
      console.error('fetchDeleted error:', err);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (isRecycleBinOpen) {
      fetchDeleted();
      setSelectedIds(new Set());
    }
  }, [isRecycleBinOpen, fetchDeleted]);

  // Escape 关闭
  useEffect(() => {
    if (!isRecycleBinOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setRecycleBinOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRecycleBinOpen, setRecycleBinOpen]);

  const handleRestore = useCallback(async (id: string) => {
    try {
      await tauriRestoreItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      refreshList();
    } catch (err) {
      console.error('restoreItem error:', err);
    }
  }, [refreshList]);

  const handlePermanentDelete = useCallback(async (id: string) => {
    try {
      await tauriPermanentDelete(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (err) {
      console.error('permanentDelete error:', err);
    }
  }, []);

  const handleEmptyBin = useCallback(async () => {
    try {
      await tauriEmptyRecycleBin();
      setItems([]);
      setTotal(0);
      setSelectedIds(new Set());
    } catch (err) {
      console.error('emptyRecycleBin error:', err);
    }
  }, []);

  const handleBatchRestore = useCallback(async () => {
    if (selectedIds.size === 0) return;
    try {
      await tauriRestoreItems([...selectedIds]);
      setItems((prev) => prev.filter((item) => !selectedIds.has(item.id)));
      setTotal((prev) => Math.max(0, prev - selectedIds.size));
      setSelectedIds(new Set());
      refreshList();
    } catch (err) {
      console.error('batchRestore error:', err);
    }
  }, [selectedIds, refreshList]);

  const handleBatchPermanentDelete = useCallback(async () => {
    if (selectedIds.size === 0) return;
    try {
      await tauriBatchPermanentDelete([...selectedIds]);
      setItems((prev) => prev.filter((item) => !selectedIds.has(item.id)));
      setTotal((prev) => Math.max(0, prev - selectedIds.size));
      setSelectedIds(new Set());
    } catch (err) {
      console.error('batchPermanentDelete error:', err);
    }
  }, [selectedIds]);

  const toggleItemSelect = useCallback((id: string, ctrlKey: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (ctrlKey) {
        if (next.has(id)) next.delete(id);
        else next.add(id);
      } else {
        next.clear();
        next.add(id);
      }
      return next;
    });
  }, []);

  const selectAllItems = useCallback(() => {
    const limit = Math.min(items.length, 500);
    const newSet = new Set<string>();
    for (let i = 0; i < limit; i++) {
      newSet.add(items[i].id);
    }
    setSelectedIds(newSet);
  }, [items]);

  if (!isRecycleBinOpen) return null;

  return (
    <div className="absolute inset-0 z-40 flex flex-col
                    bg-white/95 dark:bg-[#1e1e1e]/95 backdrop-blur-sm">
      {/* 顶部标题栏 */}
      <div className="shrink-0 flex items-center justify-between h-10 px-3
                      border-b border-black/5 dark:border-white/8
                      bg-black/3 dark:bg-black/20">
        <div className="flex items-center gap-2">
          <TrashIcon className="size-4" />
          <span className="text-xs font-medium text-gray-700 dark:text-gray-300">回收站</span>
          <span className="text-[10px] text-gray-400">({total} 条)</span>
        </div>

        <div className="flex items-center gap-2">
          {selectedIds.size > 1 && (
            <>
              <span className="text-[10px] text-blue-500">已选 {selectedIds.size} 项</span>
              <button
                onClick={handleBatchRestore}
                className="px-2 py-0.5 text-[10px] rounded bg-blue-500 text-white
                           hover:bg-blue-600 transition-colors"
              >
                批量恢复
              </button>
              <button
                onClick={handleBatchPermanentDelete}
                className="px-2 py-0.5 text-[10px] rounded bg-red-500 text-white
                           hover:bg-red-600 transition-colors"
              >
                批量删除
              </button>
            </>
          )}

          {items.length > 0 && (
            <button
              onClick={handleEmptyBin}
              className="px-2 py-0.5 text-[10px] rounded bg-red-100 dark:bg-red-900/30
                         text-red-600 hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
            >
              清空回收站
            </button>
          )}

          {items.length > 0 && selectedIds.size === 0 && (
            <button
              onClick={selectAllItems}
              className="px-2 py-0.5 text-[10px] rounded bg-black/5 dark:bg-white/8
                         text-gray-500 hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
            >
              全选
            </button>
          )}

          <button
            onClick={() => setRecycleBinOpen(false)}
            className="w-6 h-6 flex items-center justify-center rounded
                       hover:bg-black/5 dark:hover:bg-white/10 transition-colors text-gray-400"
          >
                        <CloseIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 提示信息 */}
      <div className="shrink-0 px-3 py-1 text-[10px] text-gray-400 dark:text-gray-500
                      bg-yellow-50/50 dark:bg-yellow-900/10">
        条目将在 30 天后自动清除
      </div>

      {/* 列表 */}
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-xs text-gray-400">加载中...</div>
        </div>
      ) : items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-gray-400 dark:text-gray-500">
          <span className="opacity-40"><TrashIcon className="size-16" /></span>
          <p className="text-sm">回收站为空</p>
        </div>
      ) : (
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
              const isSelected = selectedIds.has(item.id);
              const displayText = item.preview || item.content_plain || item.content || '';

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
                  <div
                    onClick={(e) => toggleItemSelect(item.id, e.ctrlKey || e.metaKey)}
                    className={`mx-2 my-0.5 p-2 rounded-lg cursor-pointer transition-all border
                               ${isSelected
                                 ? 'border-blue-500/50 bg-blue-50/80 dark:bg-blue-900/20'
                                 : 'border-black/5 dark:border-white/8 bg-white/60 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10'
                               }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {/* 左侧：复选框 + 内容 */}
                      <div className="flex items-start gap-2 flex-1 min-w-0">
                        {/* 复选框 */}
                        <span
                          className={`mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-blue-500 border-blue-500 text-white'
                              : 'border-gray-300 dark:border-gray-600'
                          }`}
                        >
                          {isSelected && (
                            <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                              <path d="M1 4L3 6L7 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </span>

                        <div className="flex-1 min-w-0">
                          {/* 内容预览 */}
                          <p className="text-xs text-gray-700 dark:text-gray-200 line-clamp-2 break-all">
                            {displayText || <span className="text-gray-400 italic">（空内容）</span>}
                          </p>

                          {/* 元信息 */}
                          <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-400 dark:text-gray-500">
                            <span className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/8">
                              {getTypeIcon(item.item_type, item.subtype)} {getTypeLabel(item.item_type, item.subtype)}
                            </span>
                            {item.deleted_at && (
                              <span>删除于 {formatRelativeTime(item.deleted_at)}</span>
                            )}
                            {item.size > 0 && <span>{formatFileSize(item.size)}</span>}
                          </div>
                        </div>
                      </div>

                      {/* 右侧：操作按钮 */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRestore(item.id);
                          }}
                          className="px-2 py-0.5 text-[10px] rounded bg-blue-100 dark:bg-blue-900/30
                                     text-blue-600 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors"
                        >
                          恢复
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePermanentDelete(item.id);
                          }}
                          className="px-2 py-0.5 text-[10px] rounded bg-red-100 dark:bg-red-900/30
                                     text-red-600 hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
                        >
                          彻底删除
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
