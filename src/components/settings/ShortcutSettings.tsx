import { useState, useEffect, useCallback } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { CloseIcon, WarningIcon } from '../../utils/icons';

// ── 快捷键定义 ────────────────────────────────────────────────────────────────

interface ShortcutDef {
  key: string;
  label: string;
  defaultValue: string;
}

const SHORTCUTS: ShortcutDef[] = [
  { key: 'shortcut.toggleWindow',   label: '唤出/隐藏窗口',   defaultValue: 'Ctrl+Shift+V' },
  { key: 'shortcut.togglePause',    label: '暂停/恢复监控',   defaultValue: 'Ctrl+Shift+P' },
  { key: 'shortcut.quickFavorite',  label: '快速收藏当前项',  defaultValue: '' },
  { key: 'shortcut.quickPaste1',    label: '快速粘贴 #1',     defaultValue: '' },
  { key: 'shortcut.quickPaste2',    label: '快速粘贴 #2',     defaultValue: '' },
  { key: 'shortcut.quickPaste3',    label: '快速粘贴 #3',     defaultValue: '' },
  { key: 'shortcut.quickPaste4',    label: '快速粘贴 #4',     defaultValue: '' },
  { key: 'shortcut.quickPaste5',    label: '快速粘贴 #5',     defaultValue: '' },
  { key: 'shortcut.quickPaste6',    label: '快速粘贴 #6',     defaultValue: '' },
  { key: 'shortcut.quickPaste7',    label: '快速粘贴 #7',     defaultValue: '' },
  { key: 'shortcut.quickPaste8',    label: '快速粘贴 #8',     defaultValue: '' },
  { key: 'shortcut.quickPaste9',    label: '快速粘贴 #9',     defaultValue: '' },
];

// ── 格式化按键 ────────────────────────────────────────────────────────────────

function formatKey(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey)  parts.push('Ctrl');
  if (e.altKey)   parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey)  parts.push('Meta');

  const ignored = new Set(['Control', 'Alt', 'Shift', 'Meta']);
  if (!ignored.has(e.key)) {
    parts.push(e.key.length === 1 ? e.key.toUpperCase() : e.key);
  }
  return parts.join('+');
}

// ── 单条快捷键行 ──────────────────────────────────────────────────────────────

function ShortcutRow({
  def,
  value,
  allValues,
  onSave,
}: {
  def: ShortcutDef;
  value: string;
  allValues: Record<string, string>;
  onSave: (key: string, val: string) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [conflict, setConflict] = useState<string | null>(null);

  const startRecord = () => {
    setRecording(true);
    setConflict(null);
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!recording) return;
      e.preventDefault();
      e.stopPropagation();

      // Escape 取消
      if (e.key === 'Escape') {
        setRecording(false);
        return;
      }

      const modifiers = new Set(['Control', 'Alt', 'Shift', 'Meta']);
      if (modifiers.has(e.key)) return; // 等待组合键

      const combo = formatKey(e);
      if (!combo) return;

      // 冲突检测
      const conflictKey = Object.entries(allValues).find(
        ([k, v]) => k !== def.key && v === combo
      );
      if (conflictKey) {
        const conflictDef = SHORTCUTS.find((s) => s.key === conflictKey[0]);
        setConflict(conflictDef?.label ?? conflictKey[0]);
        setRecording(false);
        return;
      }

      onSave(def.key, combo);
      setRecording(false);
    },
    [recording, allValues, def.key, onSave]
  );

  useEffect(() => {
    if (recording) {
      window.addEventListener('keydown', handleKeyDown, true);
    }
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [recording, handleKeyDown]);

  const display = value || '未设置';

  return (
    <div className="flex items-center justify-between py-3 border-b border-black/8 dark:border-white/8 last:border-0">
      <div className="flex-1">
        <div className="text-gray-700 dark:text-white/90 text-sm">{def.label}</div>
        {conflict && (
          <div className="text-red-400 text-xs mt-0.5">
            <WarningIcon className="w-3 h-3 inline-block align-text-bottom" /> 与「{conflict}」冲突
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={startRecord}
          className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all min-w-[110px] text-center
            ${recording
              ? 'bg-blue-500/20 border border-blue-400/60 text-blue-300 animate-pulse'
              : value
                ? 'bg-black/[0.06] dark:bg-white/10 border border-black/15 dark:border-white/20 text-gray-700 dark:text-white/80 hover:border-blue-400/40'
                : 'bg-black/[0.03] dark:bg-white/5 border border-black/10 dark:border-white/10 text-gray-400 dark:text-white/40 hover:border-blue-400/40 hover:text-gray-600 dark:hover:text-white/60'}`}
        >
          {recording ? '按下快捷键...' : display}
        </button>
        {value && !recording && (
          <button
            onClick={() => { onSave(def.key, ''); setConflict(null); }}
            className="w-6 h-6 flex items-center justify-center rounded text-gray-300 dark:text-white/30 hover:text-red-400
                       hover:bg-red-500/10 transition-colors"
            title="清除"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

// ── 快捷键设置主组件 ──────────────────────────────────────────────────────────

export default function ShortcutSettings() {
  const getSetting = useSettingsStore((s) => s.getSetting);
  const updateSetting = useSettingsStore((s) => s.updateSetting);

  const allValues: Record<string, string> = {};
  for (const s of SHORTCUTS) {
    allValues[s.key] = getSetting(s.key, s.defaultValue);
  }

  const handleSave = (key: string, val: string) => {
    updateSetting(key, JSON.stringify(val));
  };

  return (
    <div>
      <p className="text-gray-400 dark:text-white/40 text-xs mb-4">
        点击按钮后按下所需按键组合即可录制，按 Esc 取消
      </p>

      <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl px-4">
        {SHORTCUTS.map((def) => (
          <ShortcutRow
            key={def.key}
            def={def}
            value={allValues[def.key]}
            allValues={allValues}
            onSave={handleSave}
          />
        ))}
      </div>
    </div>
  );
}
