import { useCallback } from 'react';
import type { ClipItem } from '../types';
import { formatRelativeTime, formatFileSize, getTypeLabel, getTypeIcon } from '../utils/format';
import { copyToClipboard, deleteItem, toggleFavorite, togglePin } from '../hooks/useTauriCommand';
import { useClipboardStore } from '../stores/clipboardStore';
import { getCurrentWindow } from '@tauri-apps/api/window';

interface ClipItemCardProps {
  item: ClipItem;
  isSelected: boolean;
  index: number;
}

export default function ClipItemCard({ item, isSelected, index }: ClipItemCardProps) {
  const setSelectedIndex = useClipboardStore((s) => s.setSelectedIndex);
  const removeItem = useClipboardStore((s) => s.removeItem);
  const toggleItemFavorite = useClipboardStore((s) => s.toggleItemFavorite);
  const toggleItemPin = useClipboardStore((s) => s.toggleItemPin);

  const handleCopy = useCallback(async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await copyToClipboard(item.id);
    } catch (err) {
      console.error('copyToClipboard error:', err);
    }
  }, [item.id]);

  const handleDoubleClick = useCallback(async () => {
    try {
      await copyToClipboard(item.id);
      const win = getCurrentWindow();
      await win.hide();
    } catch (err) {
      console.error('doubleClick error:', err);
    }
  }, [item.id]);

  const handleDelete = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteItem(item.id);
      removeItem(item.id);
    } catch (err) {
      console.error('deleteItem error:', err);
    }
  }, [item.id, removeItem]);

  const handleToggleFavorite = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await toggleFavorite(item.id);
      toggleItemFavorite(item.id);
    } catch (err) {
      console.error('toggleFavorite error:', err);
    }
  }, [item.id, toggleItemFavorite]);

  const handleTogglePin = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await togglePin(item.id);
      toggleItemPin(item.id);
    } catch (err) {
      console.error('togglePin error:', err);
    }
  }, [item.id, toggleItemPin]);

  const displayText = item.preview || item.content_plain || item.content || '';
  const isCode = item.item_type === 'text' && item.subtype === 'code';
  const isImage = item.item_type === 'image';

  return (
    <div
      onClick={() => setSelectedIndex(index)}
      onDoubleClick={handleDoubleClick}
      className={`group relative mx-2 my-0.5 rounded-lg cursor-pointer transition-all
                  border overflow-hidden
                  ${isSelected
                    ? 'border-blue-500/70 bg-blue-50/80 dark:bg-blue-900/20 shadow-sm'
                    : 'border-black/5 dark:border-white/8 bg-white/60 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10 hover:border-black/10 dark:hover:border-white/15'
                  }
                  ${item.is_pinned ? 'border-l-2 border-l-amber-400' : ''}
                 `}
    >
      {/* 置顶/收藏 角标 */}
      {(item.is_pinned || item.is_favorite) && (
        <div className="absolute top-1.5 right-1.5 flex gap-0.5 z-10">
          {item.is_pinned && (
            <span className="text-amber-500 text-[10px] leading-none">📌</span>
          )}
          {item.is_favorite && (
            <span className="text-yellow-500 text-[10px] leading-none">⭐</span>
          )}
        </div>
      )}

      <div className="p-2.5">
        {/* 内容预览 */}
        <div className="mb-1.5">
          {isImage ? (
            <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
              <span className="text-lg">🖼️</span>
              <span className="text-xs">图片内容</span>
            </div>
          ) : (
            <p
              className={`text-xs leading-relaxed text-gray-700 dark:text-gray-200
                          line-clamp-3 break-all
                          ${isCode ? 'font-mono text-[11px]' : ''}`}
            >
              {displayText || <span className="text-gray-400 italic">（空内容）</span>}
            </p>
          )}
        </div>

        {/* 元信息行 */}
        <div className="flex items-center gap-2 text-[10px] text-gray-400 dark:text-gray-500 flex-wrap">
          {/* 时间 */}
          <span className="shrink-0">{formatRelativeTime(item.last_used_at || item.created_at)}</span>

          {/* 大小 */}
          {item.size > 0 && (
            <span className="shrink-0">{formatFileSize(item.size)}</span>
          )}

          {/* 复制次数 */}
          {item.copy_count > 0 && (
            <span className="shrink-0">×{item.copy_count}</span>
          )}

          {/* 类型标签 */}
          <span className="shrink-0 px-1 py-0.5 rounded bg-black/5 dark:bg-white/8
                           text-gray-500 dark:text-gray-400 font-medium">
            {getTypeIcon(item.item_type, item.subtype)} {getTypeLabel(item.item_type, item.subtype)}
          </span>

          {/* 来源应用 */}
          {item.source_app && (
            <span className="shrink-0 text-gray-400 dark:text-gray-500 truncate max-w-[80px]"
                  title={item.source_window || item.source_app}>
              {item.source_app}
            </span>
          )}
        </div>
      </div>

      {/* 操作按钮行（hover 时显示） */}
      <div className={`absolute bottom-0 right-0 flex items-center gap-0.5 px-1.5 py-1
                       opacity-0 group-hover:opacity-100 transition-opacity
                       ${isSelected ? 'opacity-100' : ''}`}>
        {/* 复制 */}
        <button
          onClick={handleCopy}
          title="复制"
          className="w-6 h-6 flex items-center justify-center rounded text-[10px]
                     bg-blue-500 text-white hover:bg-blue-600 transition-colors"
        >
          📋
        </button>

        {/* 收藏 */}
        <button
          onClick={handleToggleFavorite}
          title={item.is_favorite ? '取消收藏' : '收藏'}
          className={`w-6 h-6 flex items-center justify-center rounded text-[10px]
                      transition-colors
                      ${item.is_favorite
                        ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600'
                        : 'bg-black/5 dark:bg-white/8 text-gray-500 hover:bg-yellow-100 dark:hover:bg-yellow-900/30 hover:text-yellow-600'
                      }`}
        >
          ⭐
        </button>

        {/* 置顶 */}
        <button
          onClick={handleTogglePin}
          title={item.is_pinned ? '取消置顶' : '置顶'}
          className={`w-6 h-6 flex items-center justify-center rounded text-[10px]
                      transition-colors
                      ${item.is_pinned
                        ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-600'
                        : 'bg-black/5 dark:bg-white/8 text-gray-500 hover:bg-amber-100 dark:hover:bg-amber-900/30 hover:text-amber-600'
                      }`}
        >
          📌
        </button>

        {/* 删除 */}
        <button
          onClick={handleDelete}
          title="删除"
          className="w-6 h-6 flex items-center justify-center rounded text-[10px]
                     bg-black/5 dark:bg-white/8 text-gray-500
                     hover:bg-red-100 dark:hover:bg-red-900/30 hover:text-red-600
                     transition-colors"
        >
          🗑️
        </button>
      </div>
    </div>
  );
}
