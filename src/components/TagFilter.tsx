import { useCallback, useEffect, useRef } from 'react';
import { useTagStore } from '../stores/tagStore';
import { CloseIcon } from '../utils/icons';

export default function TagFilter() {
  const tags = useTagStore((s) => s.tags);
  const selectedTagIds = useTagStore((s) => s.selectedTagIds);
  const tagFilterMode = useTagStore((s) => s.tagFilterMode);
  const fetchTags = useTagStore((s) => s.fetchTags);
  const toggleTagFilter = useTagStore((s) => s.toggleTagFilter);
  const clearTagFilter = useTagStore((s) => s.clearTagFilter);
  const setFilterMode = useTagStore((s) => s.setFilterMode);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchTags();
  }, [fetchTags]);

  // 滚轮横向滚动
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft += e.deltaY;
    }
  }, []);

  if (tags.length === 0) return null;

  return (
    <div
      ref={scrollRef}
      onWheel={handleWheel}
      className="flex items-center gap-1 px-2 py-1.5 overflow-x-auto shrink-0
                 border-b border-black/5 dark:border-white/5 scrollbar-hide"
      style={{ scrollbarWidth: 'none' }}
    >
      {/* 标签药丸 */}
      {tags.map((tag) => {
        const isSelected = selectedTagIds.includes(tag.id);
        return (
          <button
            key={tag.id}
            onClick={() => toggleTagFilter(tag.id)}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium
                        whitespace-nowrap transition-all shrink-0 border
                        ${
                          isSelected
                            ? 'text-white shadow-sm'
                            : 'text-gray-600 dark:text-gray-400 hover:bg-black/5 dark:hover:bg-white/5 border-gray-200 dark:border-gray-700'
                        }`}
            style={isSelected ? { backgroundColor: tag.color, borderColor: tag.color } : {}}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: isSelected ? 'white' : tag.color }}
            />
            <span>{tag.name}</span>
            {tag.item_count > 0 && (
              <span className={`text-[9px] ${isSelected ? 'text-white/70' : 'text-gray-400'}`}>
                {tag.item_count}
              </span>
            )}
            {/* 已选中标签显示删除图标 */}
            {isSelected && (
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  toggleTagFilter(tag.id);
                }}
                className="ml-0.5 w-3 h-3 flex items-center justify-center rounded-full
                           hover:bg-white/20 transition-colors"
              >
                <CloseIcon className="w-3 h-3" />
              </span>
            )}
          </button>
        );
      })}

      {/* AND/OR 模式切换 */}
      {selectedTagIds.length > 1 && (
        <button
          onClick={() => setFilterMode(tagFilterMode === 'and' ? 'or' : 'and')}
          className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold
                     bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400
                     hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors shrink-0"
          title={tagFilterMode === 'and' ? '当前：同时满足所有标签' : '当前：满足任一标签'}
        >
          {tagFilterMode === 'and' ? 'AND' : 'OR'}
        </button>
      )}

      {/* 清除全部筛选 */}
      {selectedTagIds.length > 0 && (
        <button
          onClick={clearTagFilter}
          className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px]
                     text-gray-400 hover:text-gray-600 dark:hover:text-gray-300
                     hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0"
          title="清除全部标签筛选"
>
          <CloseIcon className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}
