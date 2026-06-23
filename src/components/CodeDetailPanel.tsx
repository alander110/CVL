import { useEffect, useRef, useState, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useHotkeys } from 'react-hotkeys-hook';
import CodePreview from './CodePreview';
import type { ClipItem } from '../types';

interface CodeDetailPanelProps {
  item: ClipItem;
  onClose: () => void;
}

// 支持手动选择的语言列表
const SUPPORTED_LANGUAGES = [
  { value: '', label: '自动检测' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'rust', label: 'Rust' },
  { value: 'go', label: 'Go' },
  { value: 'java', label: 'Java' },
  { value: 'kotlin', label: 'Kotlin' },
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'csharp', label: 'C#' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'php', label: 'PHP' },
  { value: 'shell', label: 'Shell/Bash' },
  { value: 'css', label: 'CSS' },
  { value: 'scss', label: 'SCSS' },
  { value: 'sql', label: 'SQL' },
  { value: 'json', label: 'JSON' },
  { value: 'xml', label: 'XML' },
  { value: 'yaml', label: 'YAML' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'html', label: 'HTML' },
];

const FORMATTABLE = ['json', 'xml', 'sql'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export default function CodeDetailPanel({ item, onClose }: CodeDetailPanelProps) {
  const [code, setCode] = useState(item.content || item.content_plain);
  const [selectedLang, setSelectedLang] = useState<string>(item.language ?? '');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const [copyLnState, setCopyLnState] = useState<'idle' | 'copied'>('idle');
  const [formatState, setFormatState] = useState<'idle' | 'formatting' | 'success' | 'error'>('idle');
  const [formatError, setFormatError] = useState<string>('');
  const overlayRef = useRef<HTMLDivElement>(null);

  // 计算行数
  const lineCount = code.split('\n').length;
  const sizeDisplay = formatBytes(new TextEncoder().encode(code).length);

  // 有效语言：优先用户选择，其次 item 语言，其次从 subtype 推断
  const effectiveLang = selectedLang || item.language || inferLangFromSubtype(item.subtype);

  // ESC 关闭
  useHotkeys('escape', onClose, { enableOnFormTags: false });

  // 点击遮罩关闭
  const handleOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === overlayRef.current) onClose();
    },
    [onClose]
  );

  // 复制代码
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 1500);
    } catch {
      setCopyState('error');
      setTimeout(() => setCopyState('idle'), 1500);
    }
  };

  // 复制含行号
  const handleCopyWithLineNumbers = async () => {
    const lines = code.split('\n');
    const maxWidth = String(lines.length).length;
    const withNums = lines
      .map((l, i) => `${String(i + 1).padStart(maxWidth, ' ')}  ${l}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(withNums);
      setCopyLnState('copied');
      setTimeout(() => setCopyLnState('idle'), 1500);
    } catch {
      // ignore
    }
  };

  // 格式化代码
  const handleFormat = async () => {
    const lang = effectiveLang;
    if (!lang || !FORMATTABLE.includes(lang)) return;
    setFormatState('formatting');
    setFormatError('');
    try {
      const result = await invoke<{ formatted: string; success: boolean; error: string | null }>(
        'format_code',
        { content: code, language: lang }
      );
      if (result.success) {
        setCode(result.formatted);
        setFormatState('success');
        setTimeout(() => setFormatState('idle'), 1500);
      } else {
        setFormatError(result.error ?? '格式化失败');
        setFormatState('error');
        setTimeout(() => setFormatState('idle'), 2000);
      }
    } catch (e) {
      setFormatError(String(e));
      setFormatState('error');
      setTimeout(() => setFormatState('idle'), 2000);
    }
  };

  const canFormat = FORMATTABLE.includes(effectiveLang);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={handleOverlayClick}
    >
      <div
        className="relative flex flex-col w-[90vw] max-w-4xl h-[85vh] rounded-xl shadow-2xl overflow-hidden
          bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
        onClick={e => e.stopPropagation()}
      >
        {/* ── 顶部工具栏 ── */}
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/60 shrink-0">
          {/* 统计信息 */}
          <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 mr-auto">
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {lineCount} 行
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7h16M4 12h16M4 17h7" />
              </svg>
              {sizeDisplay}
            </span>
          </div>

          {/* 语言选择 */}
          <select
            value={selectedLang}
            onChange={e => setSelectedLang(e.target.value)}
            className="text-xs rounded-md px-2 py-1 border border-gray-200 dark:border-gray-600
              bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200
              focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {SUPPORTED_LANGUAGES.map(l => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>

          {/* 格式化按钮 */}
          <button
            onClick={handleFormat}
            disabled={!canFormat || formatState === 'formatting'}
            title={canFormat ? '一键格式化' : '该语言不支持格式化（仅支持 JSON / XML / SQL）'}
            className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-md transition-colors
              ${canFormat
                ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 hover:bg-purple-200 dark:hover:bg-purple-900/70'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed'}
              ${formatState === 'success' ? '!bg-green-100 dark:!bg-green-900/40 !text-green-700 dark:!text-green-300' : ''}
              ${formatState === 'error' ? '!bg-red-100 dark:!bg-red-900/40 !text-red-700 dark:!text-red-300' : ''}
            `}
          >
            {formatState === 'formatting' ? (
              <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
            ) : formatState === 'success' ? (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h8m-8 6h16" />
              </svg>
            )}
            {formatState === 'success' ? '已格式化' : formatState === 'error' ? '格式化失败' : '格式化'}
          </button>

          {/* 复制含行号 */}
          <button
            onClick={handleCopyWithLineNumbers}
            title="复制（含行号）"
            className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-md
              bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300
              hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            {copyLnState === 'copied' ? '已复制' : '含行号复制'}
          </button>

          {/* 复制代码 */}
          <button
            onClick={handleCopy}
            title="复制代码"
            className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-md transition-colors
              ${copyState === 'copied'
                ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300'
                : copyState === 'error'
                ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-900/70'
              }`}
          >
            {copyState === 'copied' ? (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
              </svg>
            )}
            {copyState === 'copied' ? '已复制' : copyState === 'error' ? '复制失败' : '复制代码'}
          </button>

          {/* 关闭按钮 */}
          <button
            onClick={onClose}
            title="关闭 (Esc)"
            className="ml-1 p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-gray-200
              hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 格式化错误提示 */}
        {formatState === 'error' && formatError && (
          <div className="px-4 py-2 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-b border-red-200 dark:border-red-800 shrink-0">
            格式化错误：{formatError}
          </div>
        )}

        {/* ── 代码内容区 ── */}
        <div className="flex-1 overflow-hidden">
          <CodePreview
            code={code}
            language={effectiveLang || undefined}
            showLineNumbers={true}
            className="h-full rounded-none border-0"
          />
        </div>
      </div>
    </div>
  );
}

function inferLangFromSubtype(subtype: string): string {
  const map: Record<string, string> = {
    json: 'json',
    xml: 'xml',
    sql: 'sql',
    markdown: 'markdown',
    code: '',
  };
  return map[subtype] ?? '';
}
