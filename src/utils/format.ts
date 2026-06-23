/**
 * 将时间戳格式化为相对时间字符串
 */
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;

  if (diff < 0) return '刚刚';
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) {
    const mins = Math.floor(diff / 60_000);
    return `${mins}分钟前`;
  }
  if (diff < 86_400_000) {
    const hours = Math.floor(diff / 3_600_000);
    return `${hours}小时前`;
  }
  if (diff < 172_800_000) {
    return '昨天';
  }
  if (diff < 604_800_000) {
    const days = Math.floor(diff / 86_400_000);
    return `${days}天前`;
  }
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const currentYear = new Date().getFullYear();
  if (year === currentYear) {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }
  return `${year}年${date.getMonth() + 1}月${date.getDate()}日`;
}

/**
 * 将字节数格式化为可读的文件大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 0) return '0B';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)}GB`;
}

/**
 * 返回友好的类型名称
 */
export function getTypeLabel(type: string, subtype: string): string {
  if (type === 'text') {
    switch (subtype) {
      case 'code': return '代码';
      case 'url': return 'URL';
      case 'json': return 'JSON';
      case 'email': return '邮件';
      case 'phone': return '电话';
      case 'markdown': return 'Markdown';
      case 'csv': return 'CSV';
      default: return '文字';
    }
  }
  if (type === 'html') return 'HTML';
  if (type === 'rtf') return 'RTF';
  if (type === 'image') return '图片';
  if (type === 'files') return '文件';
  if (type === 'csv') return 'CSV';
  if (type === 'document') return '文档';
  return '未知';
}

import { createElement, type ReactNode } from 'react';

// ── SVG 工厂 ────────────────────────────────────────────────────────────────




function ic(...d: string[]): ReactNode {
  return createElement(
    'svg',
    { xmlns: 'http://www.w3.org/2000/svg', width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const },
    ...d.map((path) => createElement('path', { d: path })),
  );
}

const _CodeSvg    = ic('M4.5 3.5L2 6l2.5 2.5M7.5 3.5L10 6l-2.5 2.5');
const _LinkSvg    = ic('M5.5 6.5a2.5 2.5 0 0 0 3.5 0l2-2a2.5 2.5 0 0 0-3.5-3.5l-1 1M6.5 5.5a2.5 2.5 0 0 0-3.5 0l-2 2a2.5 2.5 0 0 0 3.5 3.5l1-1');
const _FileSvg    = ic('M3 1.5h4l3 3v5.5a.5.5 0 0 1-.5.5h-6.5a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5z', 'M7 1.5v3h3');
const _FileTextSvg = ic('M3 1.5h4l3 3v5.5a.5.5 0 0 1-.5.5h-6.5a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5z', 'M7 1.5v3h3', 'M4 6h4', 'M4 8h3', 'M4 10h2');
const _AtSvg      = createElement('svg', { xmlns: 'http://www.w3.org/2000/svg', width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }, createElement('circle', { cx: 6, cy: 6, r: 3.5 }), createElement('path', { d: 'M9 6a3 3 0 0 1-3 3c-1.5 0-2.5-1-2.5-3s1-3 2.5-3a2.8 2.8 0 0 1 2.5 1.5V7' }));
const _PhoneSvg   = ic('M2.5 1.5h2l1 2.5-1.5 1.5a7 7 0 0 0 3.5 3.5l1.5-1.5 2.5 1v2a1 1 0 0 1-1 1A9 9 0 0 1 1.5 2.5a1 1 0 0 1 1-1z');
const _GlobeSvg   = createElement('svg', { xmlns: 'http://www.w3.org/2000/svg', width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }, createElement('circle', { cx: 6, cy: 6, r: 4.5 }), createElement('path', { d: 'M1.5 6h9M6 1.5A6.5 6.5 0 0 1 8 6a6.5 6.5 0 0 1-2 4.5M6 1.5A6.5 6.5 0 0 0 4 6a6.5 6.5 0 0 0 2 4.5' }));
const _ClipboardSvg = ic('M4.5 1.5h3a.5.5 0 0 1 .5.5v.5a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5z', 'M3 2.5h-.5A1 1 0 0 0 1.5 3.5v6a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1H9', 'M4 6h4', 'M4 8h2.5');
const _ImageSvg   = createElement('svg', { xmlns: 'http://www.w3.org/2000/svg', width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }, createElement('rect', { x: 1.5, y: 1.5, width: 9, height: 9, rx: 0.5 }), createElement('circle', { cx: 4.5, cy: 4.5, r: 1 }), createElement('path', { d: 'M1.5 9l3-2.5 2 2 1.5-1.5L10.5 9' }));
const _FolderSvg  = ic('M1.5 3.5a1 1 0 0 1 1-1h2.5l1 2h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1v-6z');
const _PinSvg     = ic('M8 2l2 2-4 4H4V6l4-4z', 'M8.5 7.5V10M4 6H2');

/**
 * 返回类型对应的图标组件
 */
export function getTypeIcon(type: string, subtype: string): ReactNode {
  if (type === 'text') {
    switch (subtype) {
      case 'code': return _CodeSvg;
      case 'url': return _LinkSvg;
      case 'json': return _CodeSvg;
      case 'email': return _AtSvg;
      case 'phone': return _PhoneSvg;
      case 'markdown': return _FileSvg;
      default: return _FileTextSvg;
    }
  }
  if (type === 'html') return _GlobeSvg;
  if (type === 'rtf') return _ClipboardSvg;
  if (type === 'image') return _ImageSvg;
  if (type === 'files') return _FolderSvg;
  if (type === 'csv') return _GridSvg;
  if (type === 'document') return _FileSvg;
  return _PinSvg;
}

// Grid has rects, handle separately
const _GridSvg = createElement(
  'svg',
  { xmlns: 'http://www.w3.org/2000/svg', width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const },
  createElement('rect', { x: 1.5, y: 1.5, width: 3, height: 3, rx: 0.5 }),
  createElement('rect', { x: 7.5, y: 1.5, width: 3, height: 3, rx: 0.5 }),
  createElement('rect', { x: 1.5, y: 7.5, width: 3, height: 3, rx: 0.5 }),
  createElement('rect', { x: 7.5, y: 7.5, width: 3, height: 3, rx: 0.5 }),
);


