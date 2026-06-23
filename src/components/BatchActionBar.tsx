import { useState, useRef, useCallback, useEffect } from 'react';
import { useClipboardStore } from '../stores/clipboardStore';
import { useTagStore } from '../stores/tagStore';
import { TrashIcon, StarIcon, TagIcon, ExportIcon } from '../utils/icons';

export default function BatchActionBar() {
  const selectedIds = useClipboardStore((s) => s.selectedIds);
  const selectAll = useClipboardStore((s) => s.selectAll);
  const clearSelection = useClipboardStore((s) => s.clearSelection);
  const batchDelete = useClipboardStore((s) => s.batchDelete);
  const batchFavorite = useClipboardStore((s) => s.batchFavorite);
  const batchAddTag = useClipboardStore((s) => s.batchAddTag);

  const [tagSelectorOpen, setTagSelectorOpen] = useState(false);
  const [tagSearch, setTagSearch] = useState('');
  const tagDropdownRef = useRef<HTMLDivElement>(null);

  const tags = useTagStore((s) => s.tags);
  const fetchTags = useTagStore((s) => s.fetchTags);

  useEffect(() => {
    if (tagSelectorOpen) {
      fetchTags();
      setTagSearch('');
    }
  }, [tagSelectorOpen, fetchTags]);

  // 点击外部关闭标签选择器
  useEffect(() => {
    if (!tagSelectorOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (tagDropdownRef.current && !tagDropdownRef.current.contains(e.target as Node)) {
        setTagSelectorOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [tagSelectorOpen]);

  const handleBatchDelete = useCallback(async () => {
    await batchDelete();
  }, [batchDelete]);

  const handleBatchFavorite = useCallback(async () => {
    await batchFavorite(true);
  }, [batchFavorite]);

  const handleTagSelect = useCallback(async (tagId: string) => {
    await batchAddTag(tagId);
    setTagSelectorOpen(false);
  }, [batchAddTag]);

  const filteredTags = tags.filter((t) =>
    t.name.toLowerCase().includes(tagSearch.toLowerCase()),
  );

  if (selectedIds.size <= 1) return null;

  return (
    <div className="shrink-0 h-10 flex items-center justify-between px-3
                    bg-blue-500/90 dark:bg-blue-600/90 backdrop-blur-sm
                    text-white text-xs"
         style={{ animation: 'slideUp 0.2s ease-out' }}>
      {/* 左侧：选中信息 */}
      <div className="flex items-center gap-2">
        <span className="font-medium">已选中 {selectedIds.size} 项</span>
        <button
          onClick={selectAll}
          className="px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 transition-colors"
        >
          全选
        </button>
        <button
          onClick={clearSelection}
          className="px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 transition-colors"
        >
          取消
        </button>
      </div>

      {/* 右侧：操作按钮 */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={handleBatchDelete}
          className="flex items-center gap-1 px-2.5 py-1 rounded
                     bg-white/15 hover:bg-red-500/80 transition-colors"
        >
          <TrashIcon className="size-3.5" />
          <span>删除</span>
        </button>

        <button
          onClick={handleBatchFavorite}
          className="flex items-center gap-1 px-2.5 py-1 rounded
                     bg-white/15 hover:bg-yellow-500/80 transition-colors"
        >
          <StarIcon className="size-3.5" />
          <span>收藏</span>
        </button>

        {/* 标签选择器 */}
        <div className="relative" ref={tagDropdownRef}>
          <button
            onClick={() => setTagSelectorOpen((v) => !v)}
            className="flex items-center gap-1 px-2.5 py-1 rounded
                       bg-white/15 hover:bg-purple-500/80 transition-colors"
          >
            <TagIcon className="size-3.5" />
            <span>标签</span>
          </button>

          {tagSelectorOpen && (
            <div className="absolute bottom-full right-0 mb-1 w-48
                            bg-white dark:bg-gray-800 rounded-lg shadow-xl
                            border border-black/10 dark:border-white/10 overflow-hidden z-50">
              {/* 搜索 */}
              <div className="p-2 border-b border-black/5 dark:border-white/5">
                <input
                  type="text"
                  value={tagSearch}
                  onChange={(e) => setTagSearch(e.target.value)}
                  placeholder="搜索标签..."
                  className="w-full px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 rounded-md
                             outline-none focus:ring-1 focus:ring-blue-400 text-gray-800 dark:text-gray-200
                             placeholder-gray-400"
                  autoFocus
                />
              </div>
              {/* 标签列表 */}
              <div className="max-h-40 overflow-y-auto py-1">
                {filteredTags.length === 0 ? (
                  <div className="px-3 py-2 text-[11px] text-gray-400 text-center">暂无标签</div>
                ) : (
                  filteredTags.map((tag) => (
                    <button
                      key={tag.id}
                      onClick={() => handleTagSelect(tag.id)}
                      className="flex items-center gap-2 w-full px-3 py-1.5 text-left
                                 hover:bg-black/3 dark:hover:bg-white/3 transition-colors"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span className="text-xs text-gray-700 dark:text-gray-300 truncate">
                        {tag.name}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <button
          onClick={() => {
            const ids = [...selectedIds];
            const items = useClipboardStore.getState().items;
            const contents = items
              .filter((item) => ids.includes(item.id))
              .map((item) => item.content_plain || item.content)
              .join('\n---\n');
            navigator.clipboard.writeText(contents);
          }}
          className="flex items-center gap-1 px-2.5 py-1 rounded
                     bg-white/15 hover:bg-green-500/80 transition-colors"
        >
          <ExportIcon className="size-3.5" />
          <span>导出</span>
        </button>
      </div>
    </div>
  );
}
