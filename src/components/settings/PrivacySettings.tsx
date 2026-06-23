import { useState } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { ProhibitIcon, CloseIcon } from '../../utils/icons';

export default function PrivacySettings() {
  const getSetting = useSettingsStore((s) => s.getSetting);
  const updateSetting = useSettingsStore((s) => s.updateSetting);

  const rawBlacklist = getSetting('privacy.blacklist', '[]');
  let blacklist: string[] = [];
  try { blacklist = JSON.parse(rawBlacklist); } catch { /* ignore */ }

  const [input, setInput] = useState('');
  const [inputError, setInputError] = useState('');

  const saveBlacklist = (list: string[]) => {
    updateSetting('privacy.blacklist', JSON.stringify(list));
  };

  const addEntry = () => {
    const val = input.trim();
    if (!val) return;
    if (blacklist.includes(val)) {
      setInputError('该进程名已在黑名单中');
      return;
    }
    saveBlacklist([...blacklist, val]);
    setInput('');
    setInputError('');
  };

  const removeEntry = (entry: string) => {
    saveBlacklist(blacklist.filter((e) => e !== entry));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); addEntry(); }
    else setInputError('');
  };

  return (
    <div>
      <div className="mb-4">
        <h2 className="text-gray-400 dark:text-white/50 text-xs font-semibold uppercase tracking-wider mb-2">
          应用黑名单
        </h2>
        <p className="text-gray-400 dark:text-white/40 text-xs leading-relaxed">
          来自以下进程的内容不会被捕获。支持通配符，例如：
          <span className="font-mono text-gray-500 dark:text-white/60 ml-1">KeePass*.exe</span>、
          <span className="font-mono text-gray-500 dark:text-white/60 ml-1">*password*</span>
        </p>
      </div>

      {/* 添加输入框 */}
      <div className="mb-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入进程名，如 KeePass.exe"
            className={`flex-1 bg-black/[0.06] dark:bg-white/10 text-gray-700 dark:text-white/90 text-sm rounded-lg px-3 py-2
                       border focus:outline-none transition-colors placeholder:text-gray-300 dark:placeholder:text-white/30
                       ${inputError ? 'border-red-400/60' : 'border-black/15 dark:border-white/15 focus:border-blue-400/60'}`}
          />
          <button
            onClick={addEntry}
            disabled={!input.trim()}
            className="px-4 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-black/[0.06] dark:disabled:bg-white/10
                       disabled:text-gray-300 dark:disabled:text-white/30 text-white text-sm rounded-lg transition-colors"
          >
            添加
          </button>
        </div>
        {inputError && (
          <p className="text-red-400 text-xs mt-1">{inputError}</p>
        )}
      </div>

      {/* 黑名单列表 */}
      {blacklist.length === 0 ? (
        <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl p-6 text-center text-gray-400 dark:text-white/30 text-sm">
          黑名单为空，所有应用的剪贴板内容都会被捕获
        </div>
      ) : (
        <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl overflow-hidden">
          {blacklist.map((entry) => (
            <div
              key={entry}
              className="flex items-center justify-between px-4 py-3
                         border-b border-black/8 dark:border-white/8 last:border-0"
            >
              <div className="flex items-center gap-2">
                <ProhibitIcon className="size-4 text-gray-400 dark:text-white/40" />
                <span className="font-mono text-gray-700 dark:text-white/80 text-sm">{entry}</span>
              </div>
              <button
                onClick={() => removeEntry(entry)}
                className="w-6 h-6 flex items-center justify-center rounded
                           text-gray-300 dark:text-white/30 hover:text-red-400 hover:bg-red-500/10
                           transition-colors"
                title="删除"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {blacklist.length > 0 && (
        <p className="text-gray-400 dark:text-white/30 text-xs mt-3 text-right">
          共 {blacklist.length} 条规则
        </p>
      )}
    </div>
  );
}
