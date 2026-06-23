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

/**
 * 返回类型对应的 emoji 图标
 */
export function getTypeIcon(type: string, subtype: string): string {
  if (type === 'text') {
    switch (subtype) {
      case 'code': return '💻';
      case 'url': return '🔗';
      case 'json': return '{ }';
      case 'email': return '📧';
      case 'phone': return '📞';
      case 'markdown': return '📝';
      default: return '📄';
    }
  }
  if (type === 'html') return '🌐';
  if (type === 'rtf') return '📋';
  if (type === 'image') return '🖼️';
  if (type === 'files') return '📁';
  if (type === 'csv') return '📊';
  if (type === 'document') return '📑';
  return '📌';
}
