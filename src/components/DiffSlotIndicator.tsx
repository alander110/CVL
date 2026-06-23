import { useDiffStore } from '../stores/diffStore';
import { CloseIcon } from '../utils/icons';

/** 对比等待提示 — 用户选择第一个条目后显示 */
export default function DiffSlotIndicator() {
  const pendingCompareItem = useDiffStore((s) => s.pendingCompareItem);
  const diffResult = useDiffStore((s) => s.diffResult);
  const isComparing = useDiffStore((s) => s.isComparing);
  const compareError = useDiffStore((s) => s.compareError);
  const cancelCompare = useDiffStore((s) => s.cancelCompare);
  const clearError = useDiffStore((s) => s.clearError);

  // 对比结果或对比中 → 不显示（DiffViewer 会覆盖）
  if (diffResult || isComparing) return null;

  // 显示错误信息
  if (compareError) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 mx-3 mb-1 rounded-md
                      bg-red-50 dark:bg-red-900/20 border border-red-200/50 dark:border-red-700/30
                      text-[11px] text-red-600 dark:text-red-400">
        <span className="flex-1 truncate">
          {compareError}
        </span>
        <button
          onClick={clearError}
          className="shrink-0 text-red-400 hover:text-red-600 dark:hover:text-red-300 transition-colors"
          title="关闭"
        >
          <CloseIcon className="w-3 h-3" />
        </button>
      </div>
    );
  }

  // 有待比对条目 → 提示用户选择第二个
  if (pendingCompareItem) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 mx-3 mb-1 rounded-md
                      bg-blue-50 dark:bg-blue-900/20 border border-blue-200/50 dark:border-blue-700/30
                      text-[11px] text-blue-600 dark:text-blue-400">
        <span className="flex-1 truncate">
          已选择「{pendingCompareItem.preview.slice(0, 30)}」，请选择另一个条目进行对比
        </span>
        <button
          onClick={cancelCompare}
          className="shrink-0 text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 transition-colors"
          title="取消"
        >
          <CloseIcon className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return null;
}
