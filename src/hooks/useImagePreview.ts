import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';

// ─── 类型 ──────────────────────────────────────────────────────────────────────

interface ImageData {
  original_path: string;
  thumbnail_path: string | null;
  width: number;
  height: number;
  format: string;
  size: number;
}

export interface PreviewImage {
  id: string;
  imagePath: string;
  thumbnailPath?: string;
  metadata: {
    width: number;
    height: number;
    format: string;
    size: number;
  };
}

// ─── 常量 ──────────────────────────────────────────────────────────────────────

/** Ctrl 按住后悬停触发的延迟（ms） */
const HOVER_DELAY = 300;

// ─── Hook ──────────────────────────────────────────────────────────────────────

/**
 * 图片预览 Hook
 *
 * 交互模式：Ctrl + 鼠标悬停图片卡片 → 弹出全屏预览
 * 关闭方式：释放 Ctrl / 鼠标移出 / Escape
 */
export function useImagePreview() {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<PreviewImage | null>(null);
  const [ctrlHeld, setCtrlHeld] = useState(false);

  // 当前悬停的图片条目 ID
  const hoveredIdRef = useRef<string | null>(null);
  // 悬停计时器
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 是否正在加载
  const loadingRef = useRef(false);

  // ── 关闭预览 ─────────────────────────────────────────────────────────────
  const closePreview = useCallback(() => {
    setIsPreviewOpen(false);
    // 延迟清除数据以配合淡出动画
    setTimeout(() => setPreviewImage(null), 200);
  }, []);

  // ── 打开预览 ─────────────────────────────────────────────────────────────
  const openPreview = useCallback(async (itemId: string) => {
    if (loadingRef.current) return;
    loadingRef.current = true;

    try {
      const data = await invoke<ImageData>('get_image_data', { id: itemId });
      setPreviewImage({
        id: itemId,
        imagePath: data.original_path,
        thumbnailPath: data.thumbnail_path ?? undefined,
        metadata: {
          width: data.width,
          height: data.height,
          format: data.format,
          size: data.size,
        },
      });
      setIsPreviewOpen(true);
    } catch (err) {
      console.error('get_image_data error:', err);
    } finally {
      loadingRef.current = false;
    }
  }, []);

  // ── 监听 Ctrl 键 ────────────────────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Control') {
        setCtrlHeld(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control') {
        setCtrlHeld(false);
        // 释放 Ctrl 时关闭预览
        closePreview();
      }
    };

    // 窗口失焦时重置
    const handleBlur = () => {
      setCtrlHeld(false);
      closePreview();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [closePreview]);

  // ── 鼠标进入图片卡片 ─────────────────────────────────────────────────────
  const onImageMouseEnter = useCallback(
    (itemId: string) => {
      hoveredIdRef.current = itemId;

      // 如果 Ctrl 已按下，启动延迟计时
      if (ctrlHeld) {
        hoverTimerRef.current = setTimeout(() => {
          if (hoveredIdRef.current === itemId) {
            openPreview(itemId);
          }
        }, HOVER_DELAY);
      }
    },
    [ctrlHeld, openPreview],
  );

  // ── 鼠标离开图片卡片 ─────────────────────────────────────────────────────
  const onImageMouseLeave = useCallback(() => {
    hoveredIdRef.current = null;

    // 清除计时器
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }

    // 如果预览已打开，关闭
    if (isPreviewOpen) {
      closePreview();
    }
  }, [isPreviewOpen, closePreview]);

  // ── Ctrl 状态变化时的副作用 ──────────────────────────────────────────────
  useEffect(() => {
    if (ctrlHeld && hoveredIdRef.current && !isPreviewOpen) {
      // Ctrl 按下且正在悬停：启动延迟打开
      hoverTimerRef.current = setTimeout(() => {
        if (hoveredIdRef.current) {
          openPreview(hoveredIdRef.current);
        }
      }, HOVER_DELAY);
    }

    if (!ctrlHeld && hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, [ctrlHeld, isPreviewOpen, openPreview]);

  return {
    /** 预览是否打开 */
    isPreviewOpen,
    /** 当前预览的图片数据 */
    previewImage,
    /** 打开预览 */
    openPreview,
    /** 关闭预览 */
    closePreview,
    /** 绑定到图片卡片的鼠标事件 props */
    imagePreviewProps: {
      onMouseEnter: (itemId: string) => onImageMouseEnter(itemId),
      onMouseLeave: onImageMouseLeave,
    },
    /** Ctrl 是否按下 */
    ctrlHeld,
  };
}
