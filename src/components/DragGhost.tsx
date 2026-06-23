import { createPortal } from 'react-dom';
import type { ClipItem } from '../types';
import type { DragGhostState } from '../hooks/useDrag';
import { getTypeIcon, getTypeLabel } from '../utils/format';
import { formatFileSize } from '../utils/format';

interface DragGhostProps {
  ghost: DragGhostState;
}

/**
 * 拖拽幽灵组件
 * 拖拽时跟随鼠标的浮动预览卡片，通过 Portal 渲染到 body
 */
export default function DragGhost({ ghost }: DragGhostProps) {
  if (!ghost.visible || !ghost.item) return null;

  const { item, x, y } = ghost;
  const previewText = getPreviewText(item);

  return createPortal(
    <div
      style={{
        position: 'fixed',
        left: x + 12,
        top: y + 12,
        pointerEvents: 'none',
        zIndex: 99999,
      }}
    >
      <div
        className={`
          flex items-center gap-2 px-3 py-2 rounded-lg
          bg-white/90 dark:bg-gray-800/90
          shadow-lg shadow-black/20
          border border-black/10 dark:border-white/10
          backdrop-blur-sm
          max-w-[280px]
          transition-opacity duration-150
        `}
      >
        {/* 类型图标 */}
        <span className="text-base shrink-0">
          {getTypeIcon(item.item_type, item.subtype)}
        </span>

        {/* 内容预览 */}
        <div className="flex flex-col min-w-0">
          <span className="text-xs text-gray-700 dark:text-gray-200 truncate leading-tight">
            {previewText}
          </span>
          <span className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
            {getTypeLabel(item.item_type, item.subtype)}
            {item.size > 0 && ` · ${formatFileSize(item.size)}`}
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ─── 工具函数 ────────────────────────────────────────────────────────────────

function getPreviewText(item: ClipItem): string {
  if (item.item_type === 'image') return '图片内容';
  if (item.item_type === 'files') return '文件列表';
  const text = item.preview || item.content_plain || item.content || '';
  // 取第一行
  const firstLine = text.split('\n')[0] || '';
  return firstLine.length > 60 ? firstLine.slice(0, 60) + '…' : firstLine;
}
