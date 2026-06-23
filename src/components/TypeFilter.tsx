import { useRef, useCallback, useState, useEffect } from 'react';
import { useClipboardStore } from '../stores/clipboardStore';
import type { TypeFilter } from '../types';

interface FilterTab {
  key: TypeFilter;
  label: string;
}

const MAIN_TABS: FilterTab[] = [
  { key: 'all', label: '全部' },
  { key: 'text', label: '文本' },
  { key: 'image', label: '图片' },
  { key: 'files', label: '文件' },
  { key: 'favorite', label: '收藏' },
];

interface MoreOption {
  key: TypeFilter;
  label: string;
}

const MORE_OPTIONS: MoreOption[] = [
  { key: 'code', label: '代码' },
  { key: 'html', label: 'HTML' },
  { key: 'rtf', label: 'RTF' },
  { key: 'document', label: '文档' },
  { key: 'csv', label: 'CSV' },
];

const MORE_KEYS = new Set<TypeFilter>(MORE_OPTIONS.map((o) => o.key));

export default function TypeFilter() {
  const typeFilter = useClipboardStore((s) => s.typeFilter);
  const setTypeFilter = useClipboardStore((s) => s.setTypeFilter);
  const scrollRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});

  // 打开下拉时计算位置
  useEffect(() => {
    if (!dropdownOpen) return;
    const btn = moreBtnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    setDropdownStyle({
      position: 'fixed',
      top: rect.bottom + 4,
      right: window.innerWidth - rect.right,
      minWidth: 100,
    });

    const handleClickOutside = (e: MouseEvent) => {
      if (btn && !btn.contains(e.target as Node)) {
        const dropdown = document.getElementById('more-dropdown');
        if (dropdown && !dropdown.contains(e.target as Node)) {
          setDropdownOpen(false);
        }
      }
    };
    // 小延迟避免点击按钮时同时触发关闭
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [dropdownOpen]);

  // 滚轮横向滚动
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft += e.deltaY;
    }
  }, []);

  const isMoreActive = MORE_KEYS.has(typeFilter);

  const handleSelect = (key: TypeFilter) => {
    if (!MORE_KEYS.has(key) && typeFilter === key) {
      setTypeFilter('all');
    } else {
      setTypeFilter(key);
    }
    setDropdownOpen(false);
  };

  return (
    <>
      <div
        ref={scrollRef}
        onWheel={handleWheel}
        className="flex items-center gap-0.5 px-2 py-1.5 overflow-x-auto shrink-0
                   border-b border-black/5 dark:border-white/5 scrollbar-hide"
        style={{ scrollbarWidth: 'none' }}
      >
        {MAIN_TABS.map((tab) => {
          const isActive = typeFilter === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => handleSelect(tab.key)}
              className={`px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all shrink-0
                          ${isActive
                            ? 'bg-blue-500 text-white shadow-sm'
                            : 'text-gray-600 dark:text-gray-400 hover:bg-black/8 dark:hover:bg-white/8 hover:text-gray-800 dark:hover:text-gray-200'
                          }`}
            >
              {tab.label}
            </button>
          );
        })}

        {/* 更多按钮 */}
        <button
          ref={moreBtnRef}
          onClick={() => setDropdownOpen((v) => !v)}
          className={`px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all shrink-0
                      flex items-center gap-0.5
                      ${isMoreActive
                        ? 'bg-blue-500 text-white shadow-sm'
                        : 'text-gray-600 dark:text-gray-400 hover:bg-black/8 dark:hover:bg-white/8 hover:text-gray-800 dark:hover:text-gray-200'
                      }`}
        >
          更多
          <svg
            className={`w-3 h-3 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 4.5l3 3 3-3" />
          </svg>
        </button>
      </div>

      {/* 下拉菜单 — 通过 fixed 定位避开 overflow 裁剪 */}
      {dropdownOpen && (
        <div
          id="more-dropdown"
          style={dropdownStyle}
          className="bg-white dark:bg-gray-800
                     border border-gray-200 dark:border-gray-700
                     rounded-lg shadow-lg py-1 z-50"
        >
          {MORE_OPTIONS.map((opt) => {
            const isActive = typeFilter === opt.key;
            return (
              <button
                key={opt.key}
                onClick={() => handleSelect(opt.key)}
                className={`w-full text-left px-3 py-1.5 text-xs transition-colors
                            ${isActive
                              ? 'bg-blue-500 text-white'
                              : 'text-gray-700 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10'
                            }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
