import { useCallback, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { ClipItem } from '../types';

// ─── 类型 ──────────────────────────────────────────────────────────────────────

export interface DragGhostState {
  visible: boolean;
  x: number;
  y: number;
  item: ClipItem | null;
}

export interface DragData {
  original_path: string;
  thumbnail_path: string | null;
  file_paths: string[] | null;
}

interface UseDragOptions {
  item: ClipItem;
}

// ─── 后端调用 ──────────────────────────────────────────────────────────────────

async function fetchDragData(id: string): Promise<DragData> {
  return invoke<DragData>('start_drag', { id });
}

// ─── Hook ──────────────────────────────────────────────────────────────────────

export function useDrag(options: UseDragOptions) {
  const { item } = options;

  const [ghost, setGhost] = useState<DragGhostState>({
    visible: false,
    x: 0,
    y: 0,
    item: null,
  });

  // ── HTML5 dragstart：启动拖拽 & 设置 DataTransfer ───────────────────────────
  const onDragStart = useCallback(
    async (e: React.DragEvent) => {
      // 不拦截按钮等交互元素
      if ((e.target as HTMLElement).closest('button, a, input, textarea')) {
        e.preventDefault();
        return;
      }

      // 显示自定义拖拽幽灵
      setGhost({ visible: true, x: e.clientX, y: e.clientY, item });

      // 隐藏浏览器默认拖拽图像
      const img = new Image();
      img.src =
        'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      e.dataTransfer.setDragImage(img, 0, 0);

      const { item_type, subtype, content, content_plain } = item;

      if (item_type === 'text' || item_type === 'html' || item_type === 'rtf' || item_type === 'csv') {
        // 文本类型
        e.dataTransfer.setData('text/plain', content_plain || content);
        if (item_type === 'html') {
          e.dataTransfer.setData('text/html', content);
        }

        // URL 子类型
        if (subtype === 'url') {
          e.dataTransfer.setData('text/uri-list', content_plain || content);
          e.dataTransfer.setData('text/plain', content_plain || content);
        }
      } else if (item_type === 'image' || item_type === 'files') {
        // 图片 / 文件：调用后端获取路径
        try {
          const data = await fetchDragData(item.id);
          if (data.file_paths && data.file_paths.length > 0) {
            e.dataTransfer.setData('text/plain', data.file_paths.join('\n'));
            e.dataTransfer.setData(
              'application/x-cvl-file-list',
              JSON.stringify(data.file_paths),
            );
          }
          if (data.original_path) {
            e.dataTransfer.setData('text/uri-list', `file://${data.original_path}`);
          }
          if (item_type === 'image' && data.original_path) {
            e.dataTransfer.setData(
              'text/html',
              `<img src="file://${data.original_path}" />`,
            );
          }
        } catch (err) {
          console.error('fetchDragData error:', err);
          // 降级：使用 content 作为纯文本
          e.dataTransfer.setData('text/plain', content_plain || content);
        }
      } else {
        // 其他类型
        e.dataTransfer.setData('text/plain', content_plain || content);
      }

      // 自定义 effectAllowed
      e.dataTransfer.effectAllowed = 'copy';
    },
    [item],
  );

  // ── drag：拖拽过程中持续更新幽灵位置 ─────────────────────────────────────
  const onDrag = useCallback(
    (e: React.DragEvent) => {
      setGhost((prev) => ({
        ...prev,
        x: e.clientX,
        y: e.clientY,
      }));
    },
    [],
  );

  // ── dragend：拖拽结束 ────────────────────────────────────────────────────────
  const onDragEnd = useCallback(() => {
    setGhost({ visible: false, x: 0, y: 0, item: null });
  }, []);

  return {
    /** 拖拽幽灵状态（传给 DragGhost 组件） */
    ghost,
    /** 绑定到拖拽容器的 props */
    dragProps: {
      onDragStart,
      onDrag,
      onDragEnd,
      draggable: true as const,
    },
  };
}
