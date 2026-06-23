import { useRef, useCallback } from 'react';
import { useClipboardStore } from '../stores/clipboardStore';
import { CloseIcon } from '../utils/icons';

export default function SearchBar() {
  const searchQuery = useClipboardStore((s) => s.searchQuery);
  const setSearchQuery = useClipboardStore((s) => s.setSearchQuery);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        setSearchQuery(value);
      }, 250);
    },
    [setSearchQuery]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        setSearchQuery('');
        if (inputRef.current) inputRef.current.value = '';
        inputRef.current?.blur();
      }
    },
    [setSearchQuery]
  );

  const handleClear = useCallback(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    setSearchQuery('');
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.focus();
    }
  }, [setSearchQuery]);

  return (
    <div className="px-3 py-2 shrink-0 border-b border-black/5 dark:border-white/5">
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg
                      bg-black/5 dark:bg-white/8 border border-transparent
                      focus-within:border-blue-500/50 focus-within:bg-white/80
                      dark:focus-within:bg-black/50 transition-all">
        {/* 搜索图标 */}
        <svg
          className="w-3.5 h-3.5 text-gray-400 shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>

        {/* 输入框 */}
        <input
          ref={inputRef}
          type="text"
          defaultValue={searchQuery}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="搜索剪贴板内容... (Ctrl+F)"
          className="flex-1 bg-transparent text-sm text-gray-700 dark:text-gray-200
                     placeholder-gray-400 dark:placeholder-gray-500 outline-none
                     min-w-0"
        />

        {/* 清除按钮 */}
        {searchQuery && (
          <button
            onClick={handleClear}
            className="shrink-0 w-4 h-4 flex items-center justify-center rounded-full
                       text-gray-400 hover:text-gray-600 dark:hover:text-gray-200
                       hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          >
            <CloseIcon className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
