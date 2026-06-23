import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import { formatFileSize } from '../utils/format';

// ─── 类型 ──────────────────────────────────────────────────────────────────────

export interface ImagePreviewProps {
  /** 原图路径（本地文件系统路径） */
  imagePath: string;
  /** 缩略图路径 */
  thumbnailPath?: string;
  /** 图片元数据 */
  metadata: {
    width: number;
    height: number;
    format: string;
    size: number;
  };
  /** 关闭回调 */
  onClose: () => void;
}

// ─── 常量 ──────────────────────────────────────────────────────────────────────

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 5.0;
const ZOOM_STEP = 0.1;
const FADE_DURATION = 200;

// ─── 组件 ──────────────────────────────────────────────────────────────────────

/**
 * 全屏图片预览
 *
 * 交互：
 * - 滚轮缩放（10% ~ 500%，步进 10%）
 * - R 键旋转（每次 90°）
 * - 关闭：Escape / 释放 Ctrl / 点击遮罩
 */
export default function ImagePreview({
  imagePath,
  metadata,
  onClose,
}: ImagePreviewProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 加载图片为 data URL
  useEffect(() => {
    invoke<string>('read_image_file', { path: imagePath })
      .then(setImageUrl)
      .catch(() => {});
  }, [imagePath]);

  // ── 淡入 ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
  }, []);

  // ── 关闭动画 ──────────────────────────────────────────────────────────────
  const handleClose = useCallback(() => {
    setClosing(true);
    setVisible(false);
    setTimeout(onClose, FADE_DURATION);
  }, [onClose]);

  // ── 键盘事件 ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        setRotation((prev) => (prev + 90) % 360);
        return;
      }
      // Ctrl 释放时关闭
      if (e.key === 'Control' && !e.ctrlKey) {
        handleClose();
      }
    };

    // 监听 Ctrl 键释放（keyup）
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control') {
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleClose]);

  // ── 滚轮缩放 ─────────────────────────────────────────────────────────────
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
    setZoom((prev) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(prev + delta).toFixed(1))));
  }, []);

  // ── 计算样式 ──────────────────────────────────────────────────────────────
  const isRotated90or270 = rotation === 90 || rotation === 270;
  const imgMaxW = isRotated90or270 ? '90vh' : '90vw';
  const imgMaxH = isRotated90or270 ? '90vw' : '90vh';

  return createPortal(
    <div
      ref={containerRef}
      className="fixed inset-0 z-[99998] flex items-center justify-center"
      style={{
        backgroundColor: 'rgba(0,0,0,0.85)',
        opacity: visible ? 1 : 0,
        transition: `opacity ${FADE_DURATION}ms ease`,
        pointerEvents: closing ? 'none' : 'auto',
      }}
      onClick={(e) => {
        // 点击遮罩区域（非图片）关闭
        if (e.target === e.currentTarget) handleClose();
      }}
      onWheel={handleWheel}
    >
      {/* 图片 */}
      {imageUrl ? (
        <img
          src={imageUrl}
          alt="预览"
          draggable={false}
          style={{
            maxWidth: imgMaxW,
            maxHeight: imgMaxH,
            transform: `rotate(${rotation}deg) scale(${zoom})`,
            transition: 'transform 0.15s ease',
            objectFit: 'contain',
            userSelect: 'none',
          }}
          className="shadow-2xl"
          onError={(e) => {
            (e.target as HTMLImageElement).alt = '图片加载失败';
          }}
        />
      ) : (
        <div className="text-white/60 text-sm">图片加载中...</div>
      )}

      {/* 信息面板 */}
      <div
        className="absolute bottom-6 left-1/2 -translate-x-1/2
                    flex items-center gap-4 px-4 py-2.5 rounded-xl
                    bg-black/60 backdrop-blur-md text-white/90
                    text-xs font-mono select-none"
      >
        {/* 分辨率 */}
        <span>
          {metadata.width} × {metadata.height}
        </span>

        <span className="w-px h-3 bg-white/30" />

        {/* 格式 */}
        <span className="uppercase">{metadata.format}</span>

        <span className="w-px h-3 bg-white/30" />

        {/* 文件大小 */}
        <span>{formatFileSize(metadata.size)}</span>

        <span className="w-px h-3 bg-white/30" />

        {/* 缩放比例 */}
        <span>{Math.round(zoom * 100)}%</span>

        <span className="w-px h-3 bg-white/30" />

        {/* 旋转角度 */}
        <span>{rotation}°</span>

        <span className="w-px h-3 bg-white/30" />

        {/* 操作提示 */}
        <span className="text-white/50">
          滚轮缩放 · R 旋转 · Esc 关闭
        </span>
      </div>
    </div>,
    document.body,
  );
}
