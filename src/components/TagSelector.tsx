import { useState, useEffect, useRef, useCallback } from 'react';
import { useFloating, offset, flip, autoUpdate } from '@floating-ui/react';
import { useTagStore } from '../stores/tagStore';
import type { Tag } from '../types';

const PRESET_COLORS = [
  '#FF6B6B', '#FFB84D', '#FFD93D', '#6BCB77',
  '#4D96FF', '#9B59B6', '#1ABC9C', '#E91E63',
  '#FF5722', '#607D8B', '#795548', '#0078D4',
];

interface TagSelectorProps {
  itemId: string;
  /** 当前条目已有的标签 ID 集合 */
  selectedTagIds: string[];
  /** 定位参考元素 */
  triggerRef: React.RefObject<HTMLElement | null>;
  /** 选择器是否可见 */
  open: boolean;
  /** 关闭选择器 */
  onClose: () => void;
}

export default function TagSelector({
  itemId,
  selectedTagIds,
  triggerRef,
  open,
  onClose,
}: TagSelectorProps) {
  const tags = useTagStore((s) => s.tags);
  const fetchTags = useTagStore((s) => s.fetchTags);
  const createTag = useTagStore((s) => s.createTag);
  const addItemTag = useTagStore((s) => s.addItemTag);
  const removeItemTag = useTagStore((s) => s.removeItemTag);

  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]);
  const listRef = useRef<HTMLDivElement>(null);

  const { refs, floatingStyles } = useFloating({
    open,
    placement: 'bottom-start',
    whileElementsMounted: autoUpdate,
    middleware: [offset(4), flip()],
  });

  // 把 triggerRef 关联到 floating 的 reference
  useEffect(() => {
    if (triggerRef.current) {
      refs.setReference(triggerRef.current);
    }
  }, [triggerRef, refs]);

  useEffect(() => {
    if (open) {
      fetchTags();
      setSearch('');
      setShowCreate(false);
      setNewName('');
      setNewColor(PRESET_COLORS[0]);
    }
  }, [open, fetchTags]);

  // 点击外部关闭
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (
        refs.floating.current &&
        !refs.floating.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open, onClose, refs.floating]);

  const filteredTags = tags.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()),
  );

  // 最近使用的标签排前面（通过 item_count 近似）
  const sortedTags = [...filteredTags].sort((a, b) => b.item_count - a.item_count);

  const handleToggle = useCallback(
    async (tag: Tag) => {
      const isSelected = selectedTagIds.includes(tag.id);
      if (isSelected) {
        await removeItemTag(itemId, tag.id);
      } else {
        await addItemTag(itemId, tag.id);
      }
    },
    [itemId, selectedTagIds, addItemTag, removeItemTag],
  );

  const handleCreate = useCallback(async () => {
    const trimmed = newName.trim();
    if (!trimmed || trimmed.length > 20) return;
    const tag = await createTag(trimmed, newColor);
    if (tag) {
      await addItemTag(itemId, tag.id);
      setNewName('');
      setShowCreate(false);
    }
  }, [newName, newColor, createTag, addItemTag, itemId]);

  if (!open) return null;

  return (
    <div
      ref={refs.setFloating}
      style={floatingStyles}
      className="z-50 w-56 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-black/10 dark:border-white/10 overflow-hidden"
    >
      {/* 搜索 */}
      <div className="p-2 border-b border-black/5 dark:border-white/5">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索标签..."
          className="w-full px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 rounded-md
                     outline-none focus:ring-1 focus:ring-blue-400 text-gray-800 dark:text-gray-200
                     placeholder-gray-400"
          autoFocus
        />
      </div>

      {/* 标签列表 */}
      <div ref={listRef} className="max-h-48 overflow-y-auto py-1">
        {sortedTags.length === 0 ? (
          <div className="px-3 py-3 text-[11px] text-gray-400 text-center">
            {search ? '未找到匹配标签' : '暂无标签'}
          </div>
        ) : (
          sortedTags.map((tag) => {
            const isSelected = selectedTagIds.includes(tag.id);
            return (
              <button
                key={tag.id}
                onClick={() => handleToggle(tag)}
                className="flex items-center gap-2 w-full px-3 py-1.5 text-left
                           hover:bg-black/3 dark:hover:bg-white/3 transition-colors"
              >
                {/* 勾选框 */}
                <span
                  className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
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
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: tag.color }}
                />
                <span className="text-xs text-gray-700 dark:text-gray-300 truncate">
                  {tag.name}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* 新建标签入口 */}
      <div className="border-t border-black/5 dark:border-white/5">
        {showCreate ? (
          <div className="p-2">
            <div className="flex items-center gap-1.5 mb-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value.slice(0, 20))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreate();
                  if (e.key === 'Escape') setShowCreate(false);
                }}
                placeholder="标签名称..."
                className="flex-1 px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 rounded-md
                           outline-none focus:ring-1 focus:ring-blue-400 text-gray-800 dark:text-gray-200
                           placeholder-gray-400"
                autoFocus
              />
              <button
                onClick={handleCreate}
                disabled={!newName.trim()}
                className="px-2 py-1 text-[10px] font-medium text-white bg-blue-500 rounded-md
                           hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
              >
                创建
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setNewColor(c)}
                  className={`w-4 h-4 rounded-full border transition-all ${
                    newColor === c ? 'border-gray-800 dark:border-gray-200 scale-125' : 'border-transparent hover:scale-110'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1 w-full px-3 py-2 text-xs text-blue-500
                       hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
          >
            <span className="text-sm leading-none">+</span>
            <span>新建标签</span>
          </button>
        )}
      </div>
    </div>
  );
}
