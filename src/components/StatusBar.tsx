import { useClipboardStore } from '../stores/clipboardStore';
import { formatFileSize } from '../utils/format';
import { TrashIcon } from '../utils/icons';

export default function StatusBar() {
  const total = useClipboardStore((s) => s.total);
  const stats = useClipboardStore((s) => s.stats);
  const setRecycleBinOpen = useClipboardStore((s) => s.setRecycleBinOpen);

  return (
    <div className="flex items-center justify-between h-7 px-3 shrink-0
                    border-t border-black/5 dark:border-white/8
                    bg-black/3 dark:bg-black/20 text-[10px] text-gray-400 dark:text-gray-500">
      {/* 左侧：统计信息 */}
      <div className="flex items-center gap-2">
        <span>共 <span className="text-gray-600 dark:text-gray-300 font-medium">{total}</span> 条</span>
        {stats && (
          <>
            <span className="opacity-40">|</span>
            <span>
              DB: <span className="text-gray-600 dark:text-gray-300">{formatFileSize(stats.db_size_bytes)}</span>
            </span>
          </>
        )}
      </div>

      {/* 右侧：快捷键提示 + 回收站 */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setRecycleBinOpen(true)}
          className="flex items-center gap-0.5 opacity-60 hover:opacity-100 transition-opacity"
          title="回收站"
        >
          <TrashIcon className="size-3" />
          <span>回收站</span>
        </button>
        <span className="opacity-40">|</span>
        <span className="flex items-center gap-0.5 opacity-60">
          <kbd className="px-1 py-0.5 rounded bg-black/8 dark:bg-white/8 text-[9px] font-mono">↑↓</kbd>
          <span>导航</span>
        </span>
        <span className="flex items-center gap-0.5 opacity-60">
          <kbd className="px-1 py-0.5 rounded bg-black/8 dark:bg-white/8 text-[9px] font-mono">Enter</kbd>
          <span>粘贴</span>
        </span>
        <span className="flex items-center gap-0.5 opacity-60">
          <kbd className="px-1 py-0.5 rounded bg-black/8 dark:bg-white/8 text-[9px] font-mono">双击</kbd>
          <span>编辑</span>
        </span>
      </div>
    </div>
  );
}
