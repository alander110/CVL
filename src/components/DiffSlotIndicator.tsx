import { useDiffStore } from '../stores/diffStore';

/** 对比槽位指示器 — 显示在搜索栏区域的小指示条 */
export default function DiffSlotIndicator() {
  const leftSlot = useDiffStore((s) => s.leftSlot);
  const rightSlot = useDiffStore((s) => s.rightSlot);
  const diffResult = useDiffStore((s) => s.diffResult);
  const isComparing = useDiffStore((s) => s.isComparing);
  const clearSlots = useDiffStore((s) => s.clearSlots);
  const close = useDiffStore((s) => s.close);

  // 没有任何槽位被选中且不在对比中，不显示
  if (!leftSlot && !rightSlot && !diffResult && !isComparing) return null;

  // 对比结果已显示时，显示最小指示器
  if (diffResult || isComparing) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-1 mx-3 mb-1 rounded-md
                      bg-blue-50 dark:bg-blue-900/20 border border-blue-200/50 dark:border-blue-700/30
                      text-[11px] text-blue-600 dark:text-blue-400">
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
        <span>{isComparing ? '对比中...' : '对比中'}</span>
        <button
          onClick={close}
          className="ml-auto text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 transition-colors"
        >
          ✕
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 mx-3 mb-1 rounded-md
                    bg-gray-50 dark:bg-gray-800/40 border border-black/5 dark:border-white/5">
      {/* 左侧槽位 */}
      <button
        onClick={() => {
          if (leftSlot) {
            clearSlots();
          }
        }}
        className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] transition-colors ${
          leftSlot
            ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50'
            : 'bg-gray-100 dark:bg-gray-700/50 text-gray-400 dark:text-gray-500'
        }`}
      >
        <span className="text-xs">{leftSlot ? '●' : '○'}</span>
        <span>左侧</span>
        {leftSlot && (
          <span className="max-w-[80px] truncate text-[10px] opacity-70">
            {leftSlot.preview.slice(0, 20)}
          </span>
        )}
      </button>

      {/* 连接符 */}
      <svg className="w-3 h-3 text-gray-300 dark:text-gray-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
      </svg>

      {/* 右侧槽位 */}
      <button
        onClick={() => {
          if (rightSlot) {
            clearSlots();
          }
        }}
        className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] transition-colors ${
          rightSlot
            ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50'
            : 'bg-gray-100 dark:bg-gray-700/50 text-gray-400 dark:text-gray-500'
        }`}
      >
        <span className="text-xs">{rightSlot ? '●' : '○'}</span>
        <span>右侧</span>
        {rightSlot && (
          <span className="max-w-[80px] truncate text-[10px] opacity-70">
            {rightSlot.preview.slice(0, 20)}
          </span>
        )}
      </button>

      {/* 清除按钮 */}
      {(leftSlot || rightSlot) && (
        <button
          onClick={clearSlots}
          className="ml-auto text-[10px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
        >
          清除
        </button>
      )}
    </div>
  );
}
