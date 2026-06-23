import { useState, useRef, useEffect } from 'react';
import { WarningIcon } from '../../utils/icons';
import {
  getAppInfo,
  exportItems,
  importItems,
  backupDatabase,
  vacuumDatabase,
  resetAllData,
  type AppInfo,
} from '../../hooks/useTauriCommand';

// ── 辅助函数 ──────────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── ActionButton ──────────────────────────────────────────────────────────────

function ActionButton({
  label,
  onClick,
  loading,
  disabled,
  variant = 'default',
}: {
  label: string;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'default' | 'danger';
}) {
  return (
    <button
      onClick={onClick}
      disabled={loading || disabled}
      className={`px-4 py-2 rounded-lg text-sm transition-colors flex items-center gap-2
        ${loading || disabled ? 'opacity-50 cursor-not-allowed' : ''}
        ${variant === 'danger'
          ? 'bg-red-500/15 border border-red-500/30 text-red-400 hover:bg-red-500/25 hover:border-red-400/50'
          : 'bg-black/[0.06] dark:bg-white/10 border border-black/15 dark:border-white/15 text-gray-700 dark:text-white/80 hover:bg-black/[0.08] dark:hover:bg-white/15 hover:border-black/25 dark:hover:border-white/25'}`}
    >
      {loading && <span className="animate-spin">⟳</span>}
      {label}
    </button>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-gray-400 dark:text-white/50 text-xs font-semibold uppercase tracking-wider mb-2 mt-6 first:mt-0">
      {children}
    </h2>
  );
}

// ── 数据管理 ──────────────────────────────────────────────────────────────────

export default function DataSettings() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [resetCountdown, setResetCountdown] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const flash = (text: string, type: 'ok' | 'err' = 'ok') => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 4000);
  };

  useEffect(() => {
    setLoadingInfo(true);
    getAppInfo().then(setInfo).catch(() => {}).finally(() => setLoadingInfo(false));
  }, []);

  const refreshInfo = () => {
    getAppInfo().then(setInfo).catch(() => {});
  };

  // 备份
  const handleBackup = async () => {
    setLoading('backup');
    try {
      const path = await backupDatabase();
      flash(`备份成功：${path}`);
      refreshInfo();
    } catch (e) {
      flash(String(e), 'err');
    } finally {
      setLoading(null);
    }
  };

  // VACUUM
  const handleVacuum = async () => {
    const sizeBefore = info?.db_size_bytes ?? 0;
    setLoading('vacuum');
    try {
      await vacuumDatabase();
      const newInfo = await getAppInfo();
      setInfo(newInfo);
      const saved = sizeBefore - (newInfo.db_size_bytes ?? 0);
      flash(`优化完成，释放 ${formatBytes(Math.max(0, saved))}`);
    } catch (e) {
      flash(String(e), 'err');
    } finally {
      setLoading(null);
    }
  };

  // 导出 JSON
  const handleExportJson = async () => {
    setLoading('exportJson');
    try {
      const data = await exportItems([], 'json');
      const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -1);
      downloadBlob(data, `cvl-export-${ts}.json`, 'application/json');
      flash('导出成功');
    } catch (e) {
      flash(String(e), 'err');
    } finally {
      setLoading(null);
    }
  };

  // 导出 CSV
  const handleExportCsv = async () => {
    setLoading('exportCsv');
    try {
      const data = await exportItems([], 'csv');
      const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -1);
      downloadBlob(data, `cvl-export-${ts}.csv`, 'text/csv;charset=utf-8');
      flash('导出成功');
    } catch (e) {
      flash(String(e), 'err');
    } finally {
      setLoading(null);
    }
  };

  // 导入 JSON
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading('import');
    try {
      const text = await file.text();
      const count = await importItems(text);
      flash(`导入成功，共导入 ${count} 条`);
      refreshInfo();
    } catch (err) {
      flash(String(err), 'err');
    } finally {
      setLoading(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // 重置：启动倒计时
  const startReset = () => {
    setResetCountdown(5);
    const t = setInterval(() => {
      setResetCountdown((c) => {
        if (c <= 1) { clearInterval(t); return 0; }
        return c - 1;
      });
    }, 1000);
  };

  const handleReset = async () => {
    setLoading('reset');
    try {
      await resetAllData();
      flash('所有数据已重置');
      const newInfo = await getAppInfo();
      setInfo(newInfo);
    } catch (e) {
      flash(String(e), 'err');
    } finally {
      setLoading(null);
      setResetCountdown(0);
    }
  };

  return (
    <div>
      {/* 消息条 */}
      {msg && (
        <div className={`mb-4 px-4 py-2.5 rounded-lg text-sm
          ${msg.type === 'ok'
            ? 'bg-green-500/15 border border-green-500/30 text-green-300'
            : 'bg-red-500/15 border border-red-500/30 text-red-300'}`}>
          {msg.text}
        </div>
      )}

      <SectionTitle>数据库信息</SectionTitle>
      <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl px-4 py-3 mb-6 text-sm space-y-2">
        {loadingInfo ? (
          <p className="text-gray-400 dark:text-white/40">加载中...</p>
        ) : info ? (
          <>
            <div className="flex justify-between">
              <span className="text-gray-400 dark:text-white/50">数据库路径</span>
              <span className="font-mono text-gray-600 dark:text-white/70 text-xs max-w-[280px] truncate text-right" title={info.db_path}>
                {info.db_path}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400 dark:text-white/50">数据库大小</span>
              <span className="text-gray-700 dark:text-white/80">{formatBytes(info.db_size_bytes)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400 dark:text-white/50">图片目录</span>
              <span className="font-mono text-gray-600 dark:text-white/70 text-xs max-w-[280px] truncate text-right" title={info.images_path}>
                {info.images_path}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400 dark:text-white/50">总条目数</span>
              <span className="text-gray-700 dark:text-white/80">{info.total_items.toLocaleString()} 条</span>
            </div>
          </>
        ) : (
          <p className="text-gray-400 dark:text-white/40">无法获取信息</p>
        )}
      </div>

      <SectionTitle>备份与还原</SectionTitle>
      <div className="flex flex-wrap gap-2 mb-6">
        <ActionButton
          label="备份数据库"
          onClick={handleBackup}
          loading={loading === 'backup'}
        />
      </div>

      <SectionTitle>数据库优化</SectionTitle>
      <div className="flex flex-wrap gap-2 mb-6">
        <ActionButton
          label="执行 VACUUM 优化"
          onClick={handleVacuum}
          loading={loading === 'vacuum'}
        />
      </div>

      <SectionTitle>导出数据</SectionTitle>
      <div className="flex flex-wrap gap-2 mb-6">
        <ActionButton
          label="导出全部为 JSON"
          onClick={handleExportJson}
          loading={loading === 'exportJson'}
        />
        <ActionButton
          label="导出全部为 CSV"
          onClick={handleExportCsv}
          loading={loading === 'exportCsv'}
        />
      </div>

      <SectionTitle>导入数据</SectionTitle>
      <div className="flex flex-wrap gap-2 mb-6">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleImportFile}
          className="hidden"
        />
        <ActionButton
          label="导入 JSON 文件"
          onClick={() => fileInputRef.current?.click()}
          loading={loading === 'import'}
        />
      </div>

      <SectionTitle>危险操作</SectionTitle>
      <div className="bg-red-500/8 border border-red-500/20 rounded-xl p-4">
        <p className="text-red-300/80 text-sm mb-3">
          <WarningIcon className="w-4 h-4 inline-block align-text-bottom mr-1" />重置后所有数据将永久删除，无法恢复。请确保已备份。
        </p>
        {resetCountdown > 0 ? (
          <button
            disabled={loading === 'reset'}
            onClick={resetCountdown === 1 ? handleReset : undefined}
            className={`px-4 py-2 text-sm rounded-lg transition-colors
              ${resetCountdown === 1
                ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer'
                : 'bg-red-600/50 text-white/70 cursor-not-allowed'}
              ${loading === 'reset' ? 'opacity-50' : ''}`}
          >
            {loading === 'reset' ? '重置中...' : (
              resetCountdown === 1
                ? '确认重置（点击执行）'
                : `确认重置（${resetCountdown}秒后可执行）`
            )}
          </button>
        ) : (
          <ActionButton
            label="重置所有数据"
            onClick={startReset}
            variant="danger"
          />
        )}
      </div>
    </div>
  );
}
