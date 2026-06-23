import { getCurrentWindow } from '@tauri-apps/api/window';
import { useUIStore } from '../stores/uiStore';
import { LightningIcon, PlayIcon, PauseIcon, GearIcon, CloseIcon } from '../utils/icons';

export default function TitleBar() {
  const isPaused = useUIStore((s) => s.isPaused);
  const togglePause = useUIStore((s) => s.togglePause);

  const handleMinimize = async () => {
    const win = getCurrentWindow();
    await win.minimize();
  };

  const handleClose = async () => {
    const win = getCurrentWindow();
    await win.hide();
  };

  // 窗口拖拽：排除交互元素（按钮等）
  const handleDragStart = async (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, textarea, [data-no-drag]')) {
      return;
    }
    await getCurrentWindow().startDragging();
  };

  return (
    <div
      className="flex items-center justify-between h-8 px-3 select-none shrink-0 cursor-grab active:cursor-grabbing
                 bg-white/60 dark:bg-black/40 border-b border-white/20 dark:border-white/10"
      data-tauri-drag-region
      onMouseDown={handleDragStart}
    >
      {/* 左侧：图标 + 标题 + 暂停状态 */}
      <div className="flex items-center gap-2" data-tauri-drag-region>
        <LightningIcon className="size-3.5 text-gray-600 dark:text-gray-300" />
        <span className="text-sm font-semibold text-gray-800 dark:text-gray-100 tracking-wide">
          CVL
        </span>
        {isPaused && (
          <span className="text-xs px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50
                           text-amber-700 dark:text-amber-300 font-medium leading-none">
            暂停
          </span>
        )}
      </div>

      {/* 右侧：操作按钮 */}
      <div className="flex items-center gap-0.5">
        {/* 暂停/恢复 */}
        <button
          onClick={togglePause}
          title={isPaused ? '恢复监听' : '暂停监听'}
          className="w-7 h-6 flex items-center justify-center rounded
                     text-gray-500 dark:text-gray-400 hover:bg-black/10 dark:hover:bg-white/10
                     hover:text-gray-800 dark:hover:text-gray-100 transition-colors"
        >
          {isPaused ? <PlayIcon className="size-3" /> : <PauseIcon className="size-3" />}
        </button>

        {/* 设置 */}
        <button
          onClick={() => useUIStore.getState().toggleSettings()}
          title="设置 (Ctrl+,)"
          className="w-7 h-6 flex items-center justify-center rounded
                     text-gray-500 dark:text-gray-400 hover:bg-black/10 dark:hover:bg-white/10
                     hover:text-gray-800 dark:hover:text-gray-100 transition-colors"
        >
          <GearIcon className="size-3" />
        </button>

        {/* 最小化 */}
        <button
          onClick={handleMinimize}
          title="最小化"
          className="w-7 h-6 flex items-center justify-center rounded text-xs
                     text-gray-500 dark:text-gray-400 hover:bg-black/10 dark:hover:bg-white/10
                     hover:text-gray-800 dark:hover:text-gray-100 transition-colors"
        >
          ─
        </button>

        {/* 关闭（隐藏） */}
        <button
          onClick={handleClose}
          title="隐藏到托盘"
          className="w-7 h-6 flex items-center justify-center rounded
                     text-gray-500 dark:text-gray-400 hover:bg-red-500 hover:text-white
                     transition-colors"
        >
          <CloseIcon className="size-3" />
        </button>
      </div>
    </div>
  );
}
