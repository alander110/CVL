import { useCallback, useRef, useState } from 'react';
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
  threshold?: number;
}

// ─── 后端调用 ──────────────────────────────────────────────────────────────────

async function fetchDragData(id: string): Promise<DragData> {
  return invoke<DragData>('start_drag', { id });
}

// ─── Hook ──────────────────────────────────────────────────────────────────────

export function useDrag(options: UseDragOptions) {
  const { item, threshold = 5 } = options;

  const startRef = useRef<{ x: number; y: number } | null>(null);
  const isDraggingRef = useRef(false);
  const [ghost, setGhost] = useState<DragGhostState>({
    visible: false,
    x: 0,
    y: 0,
    item: null,
  });

  // ── 鼠标按下：记录起点 ────────────────────────────────────────────────────
  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      // 仅响应左键
      if (e.button !== 0) return;
      // 不拦截按钮等交互元素
      if ((e.target as HTMLElement).closest('button, a, input')) return;

      startRef.current = { x: e.clientX, y: e.clientY };
      isDraggingRef.current = false;
    },
    [],
  );

  // ── 鼠标移动：检测拖拽意图 ────────────────────────────────────────────────
  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const start = startRef.current;
      if (!start) return;

      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;

      if (!isDraggingRef.current && Math.sqrt(dx * dx + dy * dy) > threshold) {
        isDraggingRef.current = true;
      }

      if (isDraggingRef.current) {
        setGhost((prev) => ({
          ...prev,
          visible: true,
          x: e.clientX,
          y: e.clientY,
          item,
        }));
      }
    },
    [item, threshold],
  );

  // ── 鼠标释放 / 拖拽结束 ──────────────────────────────────────────────────
  const onMouseUp = useCallback(() => {
    startRef.current = null;
    isDraggingRef.current = false;
    setGhost((prev) => ({ ...prev, visible: false, item: null }));
  }, []);

  // ── HTML5 dragstart：设置 DataTransfer ────────────────────────────────────
  const onDragStart = useCallback(
    async (e: React.DragEvent) => {
      // 设置自定义拖拽图像（隐藏默认）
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

  const onDragEnd = useCallback(() => {
    startRef.current = null;
    isDraggingRef.current = false;
    setGhost((prev) => ({ ...prev, visible: false, item: null }));
  }, []);

  return {
    /** 拖拽幽灵状态（传给 DragGhost 组件） */
    ghost,
    /** 绑定到拖拽容器的 props */
    dragProps: {
      onMouseDown,
      onMouseMove,
      onMouseUp,
      onDragStart,
      onDragEnd,
      draggable: true as const,
    },
  };
}
