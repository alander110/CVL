import { useState, useEffect } from 'react';
import { getAppInfo, type AppInfo } from '../../hooks/useTauriCommand';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

const SHORTCUTS_CHEATSHEET = [
  { key: 'Ctrl+Shift+V', desc: '唤出/隐藏窗口' },
  { key: 'Ctrl+Shift+P', desc: '暂停/恢复监控' },
  { key: 'Ctrl+,',       desc: '打开设置' },
  { key: 'Escape',       desc: '关闭设置面板' },
  { key: '↑ / ↓',       desc: '列表导航' },
  { key: 'Enter',        desc: '复制选中项' },
  { key: 'Delete',       desc: '删除选中项' },
  { key: 'F',            desc: '切换收藏' },
];

export default function AboutSection() {
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    getAppInfo().then(setInfo).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      {/* 应用标识 */}
      <div className="flex flex-col items-center py-6">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600
                        flex items-center justify-center text-3xl mb-3 shadow-lg shadow-blue-500/20">
          📋
        </div>
        <h1 className="text-white text-xl font-bold tracking-wide">CVL</h1>
        <p className="text-white/50 text-sm mt-1">剪贴板管理器</p>
        <div className="mt-2 px-3 py-1 bg-blue-500/15 border border-blue-500/30 rounded-full">
          <span className="text-blue-300 text-xs font-mono">
            v{info?.version ?? '2.0.0'}
          </span>
        </div>
      </div>

      {/* 技术栈 */}
      <div>
        <h2 className="text-white/50 text-xs font-semibold uppercase tracking-wider mb-2">技术栈</h2>
        <div className="bg-white/5 rounded-xl p-4">
          <div className="flex flex-wrap gap-2">
            {['Tauri 2.x', 'React 19', 'Rust', 'SQLite', 'Tailwind CSS', 'Zustand'].map((tech) => (
              <span
                key={tech}
                className="px-2.5 py-1 bg-white/10 text-white/70 text-xs rounded-lg border border-white/10"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 系统信息 */}
      <div>
        <h2 className="text-white/50 text-xs font-semibold uppercase tracking-wider mb-2">系统信息</h2>
        <div className="bg-white/5 rounded-xl px-4 py-2 space-y-2 text-sm">
          <div className="flex justify-between py-1.5 border-b border-white/8">
            <span className="text-white/50">操作系统</span>
            <span className="text-white/75 text-xs font-mono max-w-[240px] truncate text-right">
              {info?.os_version ?? '加载中...'}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-white/8">
            <span className="text-white/50">数据库大小</span>
            <span className="text-white/75">
              {info ? formatBytes(info.db_size_bytes) : '—'}
            </span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-white/50">总条目数</span>
            <span className="text-white/75">
              {info ? info.total_items.toLocaleString() + ' 条' : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* 快捷键速查表 */}
      <div>
        <h2 className="text-white/50 text-xs font-semibold uppercase tracking-wider mb-2">快捷键速查</h2>
        <div className="bg-white/5 rounded-xl overflow-hidden">
          {SHORTCUTS_CHEATSHEET.map(({ key, desc }, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between px-4 py-2.5
                         border-b border-white/8 last:border-0"
            >
              <span className="text-white/60 text-sm">{desc}</span>
              <kbd className="px-2 py-0.5 bg-white/10 border border-white/20 rounded
                             text-white/70 text-xs font-mono">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </div>

      {/* 链接 */}
      <div>
        <h2 className="text-white/50 text-xs font-semibold uppercase tracking-wider mb-2">链接</h2>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'GitHub 仓库', icon: '🐙', href: 'https://github.com/' },
            { label: '问题反馈',   icon: '🐛', href: 'https://github.com/' },
            { label: '许可证',     icon: '📄', href: 'https://opensource.org/licenses/MIT' },
          ].map(({ label, icon, href }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-3 py-2 bg-white/8 hover:bg-white/12
                         border border-white/10 hover:border-white/20 rounded-lg
                         text-white/60 hover:text-white/80 text-sm transition-colors"
            >
              <span>{icon}</span>
              <span>{label}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
