import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClipItem } from '../types';
import { formatRelativeTime, formatFileSize, getTypeLabel, getTypeIcon } from '../utils/format';
import { copyToClipboard, deleteItem, toggleFavorite, togglePin } from '../hooks/useTauriCommand';
import { invoke } from '@tauri-apps/api/core';
import type { ImageData } from '../types';
import { useClipboardStore } from '../stores/clipboardStore';
import { useTagStore } from '../stores/tagStore';
import { useDiffStore } from '../stores/diffStore';
import { useDrag } from '../hooks/useDrag';
import { useImagePreview } from '../hooks/useImagePreview';
import { getCurrentWindow } from '@tauri-apps/api/window';
import ContentEditor from './ContentEditor';
import TagSelector from './TagSelector';
import CodePreview from './CodePreview';
import ImagePreview from './ImagePreview';
import DragGhost from './DragGhost';
import { ClipboardIcon, TrashIcon, StarIcon, TagIcon, PinIcon } from '../utils/icons';

interface ClipItemCardProps {
  item: ClipItem;
  isSelected: boolean;
  index: number;
}

// ─── 类型颜色映射 ──────────────────────────────────────────────────────────

function getTypeColor(type: string, subtype: string): string {
  if (type === 'text') {
    if (subtype === 'code') return '#6366f1'; // indigo
    if (subtype === 'url') return '#06b6d4';  // cyan
    return '#3b82f6'; // blue
  }
  if (type === 'html') return '#8b5cf6';  // violet
  if (type === 'rtf') return '#f97316';   // orange
  if (type === 'image') return '#22c55e'; // green
  if (type === 'files') return '#f59e0b'; // amber
  if (type === 'csv') return '#14b8a6';   // teal
  if (type === 'document') return '#6b7280'; // gray
  return '#9ca3af';
}

// ─── 标签药丸子组件 ─────────────────────────────────────────────────────────────

function TagPills({ tags }: { tags: import('../types').Tag[] }) {
  if (tags.length === 0) return null;
  return (
    <div className="flex items-center gap-1 flex-wrap mt-1">
      {tags.slice(0, 3).map((tag) => (
        <span
          key={tag.id}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-medium border"
          style={{ borderColor: tag.color + '40', backgroundColor: tag.color + '15', color: tag.color }}
        >
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: tag.color }} />
          <span className="truncate max-w-[60px]">{tag.name}</span>
        </span>
      ))}
      {tags.length > 3 && (
        <span className="text-[9px] text-gray-400 dark:text-gray-500">+{tags.length - 3}</span>
      )}
    </div>
  );
}

// ─── 图片缩略图子组件 ───────────────────────────────────────────────────────────

function ImageThumbnail({ itemId }: { itemId: string }) {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    invoke<ImageData>('get_image_data', { id: itemId })
      .then((data) => {
        if (data.thumbnail_data_url) {
          setThumbUrl(data.thumbnail_data_url);
        }
      })
      .catch(() => {});
  }, [itemId]);

  if (!thumbUrl) return null;

  return (
    <div className="mt-1.5 rounded-md overflow-hidden border border-gray-200 dark:border-gray-700">
      <img
        src={thumbUrl}
        alt="缩略图"
        className="w-full h-16 object-cover"
        draggable={false}
      />
    </div>
  );
}

// ─── 主组件 ─────────────────────────────────────────────────────────────────────

export default function ClipItemCard({ item, isSelected, index }: ClipItemCardProps) {
  const setSelectedIndex = useClipboardStore((s) => s.setSelectedIndex);
  const removeItem = useClipboardStore((s) => s.removeItem);
  const toggleItemFavorite = useClipboardStore((s) => s.toggleItemFavorite);
  const toggleItemPin = useClipboardStore((s) => s.toggleItemPin);
  const selectedIds = useClipboardStore((s) => s.selectedIds);
  const isMultiSelectMode = useClipboardStore((s) => s.isMultiSelectMode);
  const toggleSelect = useClipboardStore((s) => s.toggleSelect);
  const editingItemId = useClipboardStore((s) => s.editingItemId);
  const setEditingItemId = useClipboardStore((s) => s.setEditingItemId);

  // 标签相关
  const itemTagsMap = useTagStore((s) => s.itemTagsMap);
  const fetchItemTags = useTagStore((s) => s.fetchItemTags);
  const [tagSelectorOpen, setTagSelectorOpen] = useState(false);
  const tagButtonRef = useRef<HTMLButtonElement>(null);
  const itemTags = itemTagsMap[item.id] || [];

  // 对比
  const startCompare = useDiffStore((s) => s.startCompare);

  // 拖拽 Hook
  const { ghost, dragProps } = useDrag({ item });

  // 图片预览 Hook
  const {
    isPreviewOpen,
    previewImage,
    closePreview,
    imagePreviewProps,
  } = useImagePreview();

  const isItemSelected = selectedIds.has(item.id);
  const isEditing = editingItemId === item.id;
  const isEditableType = ['text', 'html', 'rtf'].includes(item.item_type);
  const isCode = item.item_type === 'text' && item.subtype === 'code';
  const isImage = item.item_type === 'image';
  const typeColor = getTypeColor(item.item_type, item.subtype);

  // 加载条目标签
  useEffect(() => {
    if (!itemTagsMap[item.id]) {
      fetchItemTags(item.id);
    }
  }, [item.id, itemTagsMap, fetchItemTags]);

  const handleCopy = useCallback(async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await copyToClipboard(item.id);
    } catch (err) {
      console.error('copyToClipboard error:', err);
    }
  }, [item.id]);

  const handleDoubleClick = useCallback(async (e: React.MouseEvent) => {
    if (isEditableType && !isMultiSelectMode) {
      e.preventDefault();
      setEditingItemId(item.id);
      return;
    }
    try {
      await copyToClipboard(item.id);
      const win = getCurrentWindow();
      await win.hide();
    } catch (err) {
      console.error('doubleClick error:', err);
    }
  }, [item.id, isEditableType, isMultiSelectMode, setEditingItemId]);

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

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (isMultiSelectMode || e.ctrlKey || e.metaKey || e.shiftKey) {
      toggleSelect(item.id, index, e.shiftKey, e.ctrlKey || e.metaKey);
    } else {
      setSelectedIndex(index);
    }
  }, [item.id, index, isMultiSelectMode, toggleSelect, setSelectedIndex]);

  // 对比
  const handleCompare = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    startCompare(item);
  }, [item, startCompare]);

  // 标签选择器切换
  const handleToggleTagSelector = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setTagSelectorOpen((prev) => !prev);
  }, []);

  const displayText = item.preview || item.content_plain || item.content || '';

  return (
    <>
      <div
        {...dragProps}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onMouseEnter={() => isImage && imagePreviewProps.onMouseEnter(item.id)}
        onMouseLeave={() => isImage && imagePreviewProps.onMouseLeave()}
        className={`group relative mx-2 my-0.5 rounded-lg cursor-pointer transition-all
                    border overflow-hidden
                    ${isSelected && !isItemSelected
                      ? 'border-blue-500/70 bg-blue-50/80 dark:bg-blue-900/20 shadow-sm'
                      : isItemSelected
                      ? 'border-blue-500 bg-blue-50/90 dark:bg-blue-900/30 shadow-sm'
                      : 'border-black/5 dark:border-white/8 bg-white/60 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10 hover:border-black/10 dark:hover:border-white/15'
                    }
                   `}
        style={{
          borderLeft: `3px solid ${
            isItemSelected ? '#3b82f6' : item.is_pinned ? '#f59e0b' : typeColor
          }`,
        }}
      >
        {/* 置顶/收藏 角标 */}
        {(item.is_pinned || item.is_favorite) && (
          <div className="absolute top-1.5 right-1.5 flex gap-0.5 z-10">
            {item.is_pinned && (
              <PinIcon className="size-3 text-amber-500" />
            )}
            {item.is_favorite && (
              <StarIcon className="size-3 text-yellow-500" />
            )}
          </div>
        )}

        {/* 多选复选框 */}
        {isMultiSelectMode && (
          <div className="absolute top-2 left-2 z-10">
            <span
              className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors ${
                isItemSelected
                  ? 'bg-blue-500 border-blue-500 text-white'
                  : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700'
              }`}
            >
              {isItemSelected && (
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                  <path d="M1 4L3 6L7 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
          </div>
        )}

        <div className={`p-2.5 ${isMultiSelectMode ? 'pl-8' : ''}`}>
          {/* 编辑模式 */}
          {isEditing ? (
            <ContentEditor
              itemId={item.id}
              initialContent={item.content_plain || item.content}
            />
          ) : (
            <>
              {/* 内容预览 */}
              <div className="mb-1.5">
                {isImage ? (
                  <div>
                    {/* 图片缩略图 */}
                    <ImageThumbnail itemId={item.id} />
                  </div>
                ) : isCode ? (
                  /* 代码类型：显示高亮预览 */
                  <div>
                    <CodePreview
                      code={displayText}
                      language={item.subtype || item.language || undefined}
                      maxLines={5}
                      showLineNumbers={false}
                      className="text-[11px]"
                    />
                  </div>
                ) : (
                  <p
                    className="text-xs leading-relaxed text-gray-700 dark:text-gray-200 line-clamp-3 break-all"
                  >
                    {displayText || <span className="text-gray-400 italic">（空内容）</span>}
                  </p>
                )}
              </div>

              {/* 标签药丸 */}
              <TagPills tags={itemTags} />

              {/* 元信息行 */}
              <div className="flex items-center gap-2 text-[10px] text-gray-400 dark:text-gray-500 flex-wrap mt-1">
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
                <span className="inline-flex items-center gap-1 shrink-0 px-1.5 py-0.5 rounded
                                 bg-black/5 dark:bg-white/8
                                 text-gray-500 dark:text-gray-400 font-medium">
                  {getTypeIcon(item.item_type, item.subtype)}
                  <span>{getTypeLabel(item.item_type, item.subtype)}</span>
                </span>

                {/* 来源应用 */}
                {item.source_app && (
                  <span className="shrink-0 text-gray-400 dark:text-gray-500 truncate max-w-[80px]"
                        title={item.source_window || item.source_app}>
                    {item.source_app}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* 操作按钮行（hover 时显示，编辑模式隐藏） */}
        {!isEditing && (
          <div className="absolute bottom-0 right-0 flex items-center gap-0.5 px-1.5 py-1
                           opacity-0 group-hover:opacity-100 transition-opacity">
            {/* 复制 */}
            <button
              onClick={handleCopy}
              title="复制"
              className="w-6 h-6 flex items-center justify-center rounded text-[10px]
                         bg-blue-500 text-white hover:bg-blue-600 transition-colors"
            >
              <ClipboardIcon className="size-3.5" />
            </button>

            {/* 标签 */}
            <button
              ref={tagButtonRef}
              onClick={handleToggleTagSelector}
              title="管理标签"
              className="w-6 h-6 flex items-center justify-center rounded text-[10px]
                         bg-black/5 dark:bg-white/8 text-gray-500
                         hover:bg-purple-100 dark:hover:bg-purple-900/30 hover:text-purple-600
                         transition-colors"
            >
              <TagIcon className="size-3.5" />
            </button>

            {/* 对比 */}
            <button
              onClick={handleCompare}
              title="对比"
              className="w-6 h-6 flex items-center justify-center rounded text-[10px]
                         bg-black/5 dark:bg-white/8 text-gray-500
                         hover:bg-blue-100 dark:hover:bg-blue-900/30 hover:text-blue-600
                         transition-colors"
            >
              对比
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
              <StarIcon className="size-3.5" />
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
              <PinIcon className="size-3.5" />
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
              <TrashIcon className="size-3.5" />
            </button>
          </div>
        )}

        {/* 标签选择器 */}
        {tagButtonRef.current && (
          <TagSelector
            itemId={item.id}
            selectedTagIds={itemTags.map((t) => t.id)}
            triggerRef={tagButtonRef}
            open={tagSelectorOpen}
            onClose={() => setTagSelectorOpen(false)}
          />
        )}
      </div>

      {/* 拖拽幽灵 */}
      {ghost.visible && ghost.item && (
        <DragGhost ghost={ghost} />
      )}

      {/* 图片全屏预览 */}
      {isPreviewOpen && previewImage && (
        <ImagePreview
          imagePath={previewImage.imagePath}
          thumbnailPath={previewImage.thumbnailPath}
          metadata={previewImage.metadata}
          onClose={closePreview}
        />
      )}
    </>
  );
}
