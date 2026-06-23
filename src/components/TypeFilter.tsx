import { useRef } from 'react';
import { useClipboardStore } from '../stores/clipboardStore';
import type { TypeFilter } from '../types';

interface FilterTab {
  key: TypeFilter;
  label: string;
  icon: string;
}

const FILTER_TABS: FilterTab[] = [
  { key: 'all', label: '全部', icon: '📋' },
  { key: 'text', label: '文字', icon: '📄' },
  { key: 'image', label: '图片', icon: '🖼️' },
  { key: 'files', label: '文件', icon: '📁' },
  { key: 'code', label: '代码', icon: '💻' },
  { key: 'favorite', label: '收藏', icon: '⭐' },
];

export default function TypeFilter() {
  const typeFilter = useClipboardStore((s) => s.typeFilter);
  const setTypeFilter = useClipboardStore((s) => s.setTypeFilter);
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={scrollRef}
      className="flex items-center gap-1 px-3 py-1.5 overflow-x-auto shrink-0
                 border-b border-black/5 dark:border-white/5 scrollbar-hide"
      style={{ scrollbarWidth: 'none' }}
    >
      {FILTER_TABS.map((tab) => {
        const isActive = typeFilter === tab.key;
        return (
          <button
            key={tab.key}
            onClick={() => setTypeFilter(tab.key)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium
                        whitespace-nowrap transition-all shrink-0
                        ${
                          isActive
                            ? 'bg-blue-500 text-white shadow-sm'
                            : 'text-gray-600 dark:text-gray-400 hover:bg-black/8 dark:hover:bg-white/8 hover:text-gray-800 dark:hover:text-gray-200'
                        }`}
          >
            <span className="text-xs leading-none">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
