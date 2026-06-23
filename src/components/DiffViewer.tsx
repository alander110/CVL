import { useEffect, useMemo, useCallback } from 'react';
import { useDiffStore } from '../stores/diffStore';
import { copyToClipboard } from '../hooks/useTauriCommand';
import type { DiffLine } from '../types';

/** 格式化时间 */
function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 行级对比渲染 */
function DiffLineRow({ line, mode }: { line: DiffLine; mode: 'line' | 'word' }) {
  const isDel = line.line_type === 'delete';
  const isIns = line.line_type === 'insert';

  const bgClass = isDel
    ? 'bg-red-50 dark:bg-red-900/20'
    : isIns
      ? 'bg-green-50 dark:bg-green-900/20'
      : '';

  const textClass = isDel
    ? 'text-red-700 dark:text-red-300'
    : isIns
      ? 'text-green-700 dark:text-green-300'
      : 'text-gray-700 dark:text-gray-300';

  const markerClass = isDel
    ? 'text-red-500 dark:text-red-400'
    : isIns
      ? 'text-green-500 dark:text-green-400'
      : 'text-gray-400 dark:text-gray-500';

  const marker = isDel ? '-' : isIns ? '+' : ' ';

  // 词级高亮：在 insert/delete 行中进一步标记变化的词
  const content = mode === 'word' && (isDel || isIns)
    ? <span className="font-mono text-xs whitespace-pre">{line.content}</span>
    : <span className="font-mono text-xs whitespace-pre">{line.content}</span>;

  return (
    <div className={`flex items-stretch min-h-[20px] ${bgClass} border-b border-black/3 dark:border-white/3`}>
      {/* 旧文件行号 */}
      <div className="w-10 shrink-0 text-right pr-2 text-[10px] leading-5 text-gray-400 dark:text-gray-500 select-none border-r border-black/5 dark:border-white/5">
        {line.old_line ?? ''}
      </div>
      {/* 新文件行号 */}
      <div className="w-10 shrink-0 text-right pr-2 text-[10px] leading-5 text-gray-400 dark:text-gray-500 select-none border-r border-black/5 dark:border-white/5">
        {line.new_line ?? ''}
      </div>
      {/* 变更标记 */}
      <div className={`w-5 shrink-0 text-center text-xs leading-5 select-none ${markerClass} font-bold`}>
        {marker}
      </div>
      {/* 内容 */}
      <div className={`flex-1 pl-2 leading-5 ${textClass} overflow-x-auto`}>
        {content}
      </div>
    </div>
  );
}

/** 差异统计栏 */
function StatsBar() {
  const stats = useDiffStore((s) => s.diffResult?.stats);

  if (!stats) return null;

  const similarityPct = Math.round(stats.similarity * 100);

  return (
    <div className="flex items-center gap-4 px-4 py-2 text-xs border-t border-b border-black/5 dark:border-white/5 bg-gray-50/50 dark:bg-gray-800/30">
      <span className="text-gray-500 dark:text-gray-400">总行数: <strong className="text-gray-700 dark:text-gray-200">{stats.total_lines}</strong></span>
      <span className="text-green-600 dark:text-green-400">+{stats.added} 新增</span>
      <span className="text-red-600 dark:text-red-400">-{stats.removed} 删除</span>
      <span className="text-blue-600 dark:text-blue-400">~{stats.modified} 修改</span>
      <span className="ml-auto text-gray-500 dark:text-gray-400">
        相似度: <strong className={similarityPct > 80 ? 'text-green-600 dark:text-green-400' : similarityPct > 50 ? 'text-yellow-600 dark:text-yellow-400' : 'text-red-600 dark:text-red-400'}>
          {similarityPct}%
        </strong>
      </span>
    </div>
  );
}

/** 对比视图主组件 */
export default function DiffViewer() {
  const diffResult = useDiffStore((s) => s.diffResult);
  const isComparing = useDiffStore((s) => s.isComparing);
  const viewMode = useDiffStore((s) => s.viewMode);
  const close = useDiffStore((s) => s.close);
  const setViewMode = useDiffStore((s) => s.setViewMode);

  // Escape 关闭
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [close]);

  // 复制内容
  const handleCopyLeft = useCallback(() => {
    if (diffResult?.left_item) {
      copyToClipboard(diffResult.left_item.id).catch(console.error);
    }
  }, [diffResult]);

  const handleCopyRight = useCallback(() => {
    if (diffResult?.right_item) {
      copyToClipboard(diffResult.right_item.id).catch(console.error);
    }
  }, [diffResult]);

  // 左右栏分别过滤行
  const leftLines = useMemo(() =>
    diffResult?.lines.filter((l) => l.line_type === 'equal' || l.line_type === 'delete') ?? [],
    [diffResult]
  );
  const rightLines = useMemo(() =>
    diffResult?.lines.filter((l) => l.line_type === 'equal' || l.line_type === 'insert') ?? [],
    [diffResult]
  );

  if (!diffResult && !isComparing) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col animate-fade-in
                    bg-white/90 dark:bg-[#1e1e1e]/95 backdrop-blur-xl">
      {/* ── 顶部栏 ── */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-black/5 dark:border-white/5">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">内容对比</h2>

        {/* 视图切换 */}
        <div className="flex items-center ml-auto gap-1 bg-gray-100 dark:bg-gray-700/50 rounded-lg p-0.5">
          <button
            onClick={() => setViewMode('line')}
            className={`px-2.5 py-1 text-[11px] rounded-md transition-colors ${
              viewMode === 'line'
                ? 'bg-white dark:bg-gray-600 text-gray-800 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            行级
          </button>
          <button
            onClick={() => setViewMode('word')}
            className={`px-2.5 py-1 text-[11px] rounded-md transition-colors ${
              viewMode === 'word'
                ? 'bg-white dark:bg-gray-600 text-gray-800 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            词级
          </button>
        </div>

        {/* 关闭按钮 */}
        <button
          onClick={close}
          className="w-7 h-7 flex items-center justify-center rounded-md
                     text-gray-400 hover:text-gray-600 dark:hover:text-gray-200
                     hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* ── 差异统计 ── */}
      <StatsBar />

      {/* ── 对比区域 ── */}
      {isComparing ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2 text-gray-400">
            <svg className="w-6 h-6 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="text-xs">对比中...</span>
          </div>
        </div>
      ) : diffResult ? (
        <div className="flex-1 flex overflow-hidden">
          {/* ── 左栏 ── */}
          <div className="flex-1 flex flex-col min-w-0 border-r border-black/5 dark:border-white/5">
            {/* 条目信息 */}
            <div className="px-3 py-1.5 border-b border-black/5 dark:border-white/5 bg-gray-50/30 dark:bg-gray-800/20">
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 font-medium">左侧</span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                  {formatTime(diffResult.left_item.created_at)}
                </span>
                {diffResult.left_item.source_app && (
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 truncate">
                    {diffResult.left_item.source_app}
                  </span>
                )}
              </div>
            </div>
            {/* 内容 */}
            <div className="flex-1 overflow-auto">
              {viewMode === 'line' ? (
                diffResult.lines.map((line, i) => (
                  line.line_type !== 'insert' && <DiffLineRow key={i} line={line} mode={viewMode} />
                ))
              ) : (
                leftLines.map((line, i) => (
                  <DiffLineRow key={i} line={line} mode={viewMode} />
                ))
              )}
            </div>
          </div>

          {/* ── 右栏 ── */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* 条目信息 */}
            <div className="px-3 py-1.5 border-b border-black/5 dark:border-white/5 bg-gray-50/30 dark:bg-gray-800/20">
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 font-medium">右侧</span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                  {formatTime(diffResult.right_item.created_at)}
                </span>
                {diffResult.right_item.source_app && (
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 truncate">
                    {diffResult.right_item.source_app}
                  </span>
                )}
              </div>
            </div>
            {/* 内容 */}
            <div className="flex-1 overflow-auto">
              {viewMode === 'line' ? (
                diffResult.lines.map((line, i) => (
                  line.line_type !== 'delete' && <DiffLineRow key={i} line={line} mode={viewMode} />
                ))
              ) : (
                rightLines.map((line, i) => (
                  <DiffLineRow key={i} line={line} mode={viewMode} />
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* ── 底部操作栏 ── */}
      {diffResult && (
        <div className="flex items-center gap-2 px-4 py-2 border-t border-black/5 dark:border-white/5">
          <button
            onClick={handleCopyLeft}
            className="px-3 py-1.5 text-xs rounded-md
                       bg-gray-100 dark:bg-gray-700/50 text-gray-700 dark:text-gray-200
                       hover:bg-gray-200 dark:hover:bg-gray-600/50 transition-colors"
          >
            复制左侧
          </button>
          <button
            onClick={handleCopyRight}
            className="px-3 py-1.5 text-xs rounded-md
                       bg-gray-100 dark:bg-gray-700/50 text-gray-700 dark:text-gray-200
                       hover:bg-gray-200 dark:hover:bg-gray-600/50 transition-colors"
          >
            复制右侧
          </button>
        </div>
      )}
    </div>
  );
}
