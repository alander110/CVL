import { useEffect, useRef, useState } from 'react';

export interface CodePreviewProps {
  code: string;
  language?: string;
  maxLines?: number;
  showLineNumbers?: boolean;
  className?: string;
}

// highlight.js 语言映射表（内部标识 -> hljs 语言注册名）
const LANGUAGE_MAP: Record<string, string> = {
  rust: 'rust',
  go: 'go',
  python: 'python',
  javascript: 'javascript',
  typescript: 'typescript',
  java: 'java',
  kotlin: 'kotlin',
  c: 'c',
  cpp: 'cpp',
  csharp: 'csharp',
  ruby: 'ruby',
  php: 'php',
  shell: 'bash',
  bash: 'bash',
  css: 'css',
  scss: 'scss',
  sql: 'sql',
  json: 'json',
  xml: 'xml',
  yaml: 'yaml',
  markdown: 'markdown',
  html: 'xml',
};

// 语言显示名称
const LANG_DISPLAY: Record<string, string> = {
  rust: 'Rust',
  go: 'Go',
  python: 'Python',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  java: 'Java',
  kotlin: 'Kotlin',
  c: 'C',
  cpp: 'C++',
  csharp: 'C#',
  ruby: 'Ruby',
  php: 'PHP',
  shell: 'Shell',
  bash: 'Bash',
  css: 'CSS',
  scss: 'SCSS',
  sql: 'SQL',
  json: 'JSON',
  xml: 'XML',
  yaml: 'YAML',
  markdown: 'Markdown',
  html: 'HTML',
  unknown: '未知',
};

// 按需加载 highlight.js 语言模块
async function loadLanguage(langKey: string): Promise<{ default: object } | undefined> {
  type LangLoader = () => Promise<{ default: object }>;
  const loaders: Record<string, LangLoader> = {
    rust: () => import('highlight.js/lib/languages/rust'),
    go: () => import('highlight.js/lib/languages/go'),
    python: () => import('highlight.js/lib/languages/python'),
    javascript: () => import('highlight.js/lib/languages/javascript'),
    typescript: () => import('highlight.js/lib/languages/typescript'),
    java: () => import('highlight.js/lib/languages/java'),
    kotlin: () => import('highlight.js/lib/languages/kotlin'),
    c: () => import('highlight.js/lib/languages/c'),
    cpp: () => import('highlight.js/lib/languages/cpp'),
    csharp: () => import('highlight.js/lib/languages/csharp'),
    ruby: () => import('highlight.js/lib/languages/ruby'),
    php: () => import('highlight.js/lib/languages/php'),
    bash: () => import('highlight.js/lib/languages/bash'),
    css: () => import('highlight.js/lib/languages/css'),
    scss: () => import('highlight.js/lib/languages/scss'),
    sql: () => import('highlight.js/lib/languages/sql'),
    json: () => import('highlight.js/lib/languages/json'),
    xml: () => import('highlight.js/lib/languages/xml'),
    yaml: () => import('highlight.js/lib/languages/yaml'),
    markdown: () => import('highlight.js/lib/languages/markdown'),
  };
  return loaders[langKey]?.();
}

// 全局 hljs 实例缓存
let hljsInstance: typeof import('highlight.js/lib/core').default | null = null;
const loadedLanguages = new Set<string>();
let themeEl: HTMLStyleElement | null = null;

async function getHljs(langKey: string) {
  if (!hljsInstance) {
    const mod = await import('highlight.js/lib/core');
    hljsInstance = mod.default;
  }
  if (langKey && !loadedLanguages.has(langKey)) {
    const langMod = await loadLanguage(langKey);
    if (langMod && hljsInstance) {
      hljsInstance.registerLanguage(
        langKey,
        langMod.default as Parameters<typeof hljsInstance.registerLanguage>[1]
      );
      loadedLanguages.add(langKey);
    }
  }
  return hljsInstance;
}

async function injectTheme(dark: boolean) {
  if (themeEl) {
    themeEl.remove();
    themeEl = null;
  }
  themeEl = document.createElement('style');
  try {
    if (dark) {
      // @ts-ignore — Vite inline CSS import
      const css = await import('highlight.js/styles/github-dark.css?inline');
      themeEl.textContent = css.default as string;
    } else {
      // @ts-ignore — Vite inline CSS import
      const css = await import('highlight.js/styles/github.css?inline');
      themeEl.textContent = css.default as string;
    }
  } catch {
    // fallback: 不注入主题样式
  }
  document.head.appendChild(themeEl);
}

export default function CodePreview({
  code,
  language,
  maxLines,
  showLineNumbers = true,
  className = '',
}: CodePreviewProps) {
  const [highlighted, setHighlighted] = useState<string[]>([]);
  const [detectedLang, setDetectedLang] = useState<string>(language ?? '');
  const [isDark, setIsDark] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // 检测深色主题
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setIsDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // 注入主题样式
  useEffect(() => {
    injectTheme(isDark);
  }, [isDark]);

  // 语法高亮
  useEffect(() => {
    let cancelled = false;

    async function doHighlight() {
      const hljsLangKey = language ? (LANGUAGE_MAP[language] ?? language) : '';

      try {
        const hljs = await getHljs(hljsLangKey);
        if (cancelled || !hljs) return;

        let result: { value: string; language?: string };

        if (hljsLangKey && loadedLanguages.has(hljsLangKey)) {
          try {
            result = hljs.highlight(code, { language: hljsLangKey });
          } catch {
            result = hljs.highlightAuto(code);
          }
        } else {
          result = hljs.highlightAuto(code);
        }

        if (cancelled) return;

        // 分割成行，移除末尾空行
        const lines = result.value.split('\n');
        while (lines.length > 0 && lines[lines.length - 1] === '') {
          lines.pop();
        }

        setHighlighted(lines);
        setDetectedLang(result.language ?? language ?? '');
      } catch {
        // fallback 纯文本
        const lines = code.split('\n');
        while (lines.length > 0 && lines[lines.length - 1] === '') {
          lines.pop();
        }
        setHighlighted(lines.map(escapeHtml));
        setDetectedLang(language ?? '');
      }
    }

    doHighlight();
    return () => {
      cancelled = true;
    };
  }, [code, language]);

  const displayLines = maxLines ? highlighted.slice(0, maxLines) : highlighted;
  const totalLines = highlighted.length;
  const isTruncated = maxLines !== undefined && totalLines > maxLines;
  const displayName = LANG_DISPLAY[detectedLang] ?? detectedLang;

  return (
    <div
      ref={containerRef}
      className={`relative rounded-md overflow-hidden border border-gray-200 dark:border-gray-700 bg-[#f6f8fa] dark:bg-[#0d1117] ${className}`}
    >
      {/* 语言标签 */}
      {displayName && (
        <div className="absolute top-1.5 right-2 z-10 text-[10px] font-medium px-1.5 py-0.5 rounded bg-gray-200/80 dark:bg-gray-700/80 text-gray-500 dark:text-gray-400 select-none pointer-events-none">
          {displayName}
        </div>
      )}

      {/* 代码内容 */}
      <div className="overflow-auto max-h-[80vh]">
        <table className="w-full border-collapse">
          <tbody>
            {displayLines.map((lineHtml, i) => (
              <tr key={i} className="leading-5 hover:bg-black/5 dark:hover:bg-white/5">
                {showLineNumbers && (
                  <td
                    className="select-none text-right pr-3 pl-3 text-xs text-gray-400 dark:text-gray-600 w-[1%] whitespace-nowrap border-r border-gray-200 dark:border-gray-700 align-top pt-[1px]"
                    style={{
                      fontFamily: "'Cascadia Code', 'Fira Code', monospace",
                      minWidth: '2.5rem',
                    }}
                  >
                    {i + 1}
                  </td>
                )}
                <td
                  className="pl-3 pr-4 text-xs align-top pt-[1px] whitespace-pre"
                  style={{
                    fontFamily:
                      "'Cascadia Code', 'Fira Code', 'Cascadia Mono', Consolas, monospace",
                  }}
                  dangerouslySetInnerHTML={{ __html: lineHtml }}
                />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 截断提示 */}
      {isTruncated && (
        <div className="text-center text-[10px] text-gray-400 dark:text-gray-500 py-1 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 select-none">
          还有 {totalLines - maxLines!} 行未显示
        </div>
      )}
    </div>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
