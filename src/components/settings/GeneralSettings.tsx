import { useSettingsStore } from '../../stores/settingsStore';

// ── 通用工具组件 ───────────────────────────────────────────────────────────────

function SettingRow({ label, desc, children }: {
  label: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between py-3.5 border-b border-black/8 dark:border-white/8 last:border-0">
      <div className="flex-1 pr-4">
        <div className="text-gray-700 dark:text-white/90 text-sm font-medium">{label}</div>
        {desc && <div className="text-gray-400 dark:text-white/40 text-xs mt-0.5">{desc}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-gray-400 dark:text-white/50 text-xs font-semibold uppercase tracking-wider mb-2 mt-6 first:mt-0">
      {children}
    </h2>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-5.5 rounded-full transition-colors duration-200
        ${checked ? 'bg-blue-500' : 'bg-black/15 dark:bg-white/20'}`}
      style={{ width: 40, height: 22 }}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform duration-200
          ${checked ? 'translate-x-[18px]' : 'translate-x-0'}`}
        style={{ width: 18, height: 18, top: 2, left: 2 }}
      />
    </button>
  );
}

// ── 通用设置 ──────────────────────────────────────────────────────────────────

export default function GeneralSettings() {
  const getSetting = useSettingsStore((s) => s.getSetting);
  const updateSetting = useSettingsStore((s) => s.updateSetting);

  const maxItems = getSetting('general.maxHistoryItems', 1000);
  const autoClearDays = getSetting('general.autoClearDays', 0);
  const excludeFavorites = getSetting('general.excludeFavorites', true);
  const excludePinned = getSetting('general.excludePinned', true);
  const excludeTagged = getSetting('general.excludeTagged', false);
  const launchAtStartup = getSetting('general.launchAtStartup', false);
  const startMinimized = getSetting('general.startMinimized', false);
  const pasteFormat = getSetting('general.pasteFormat', 'original');
  const debounce = getSetting('general.internalCopyDebounce', 800);

  const save = (key: string, val: unknown) => {
    updateSetting(key, JSON.stringify(val));
  };

  return (
    <div>
      <SectionTitle>历史记录</SectionTitle>
      <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl px-4">
        <SettingRow label="最大历史条数" desc="超出后自动删除最旧的条目">
          <select
            value={maxItems === -1 ? '-1' : String(maxItems)}
            onChange={(e) => save('general.maxHistoryItems', e.target.value === '-1' ? -1 : Number(e.target.value))}
            className="bg-black/[0.06] dark:bg-white/10 text-gray-700 dark:text-white/90 text-sm rounded-lg px-3 py-1.5 border border-black/15 dark:border-white/15
                       focus:outline-none focus:border-blue-400/60 appearance-none cursor-pointer"
          >
            {[100, 200, 500, 1000, 2000, 5000, 10000].map((n) => (
              <option key={n} value={n} className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">{n} 条</option>
            ))}
            <option value="-1" className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">无限制</option>
          </select>
        </SettingRow>

        <SettingRow label="自动清理周期" desc="定期清理超出时间范围的条目">
          <select
            value={String(autoClearDays)}
            onChange={(e) => save('general.autoClearDays', Number(e.target.value))}
            className="bg-black/[0.06] dark:bg-white/10 text-gray-700 dark:text-white/90 text-sm rounded-lg px-3 py-1.5 border border-black/15 dark:border-white/15
                       focus:outline-none focus:border-blue-400/60 appearance-none cursor-pointer"
          >
            <option value="0" className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">不清理</option>
            {[1, 3, 7, 14, 30, 90, 180, 365].map((n) => (
              <option key={n} value={n} className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">{n} 天</option>
            ))}
          </select>
        </SettingRow>

        {autoClearDays > 0 && (
          <SettingRow label="自动清理排除" desc="以下类型的条目不会被自动清理">
            <div className="flex flex-col gap-1.5 items-end">
              {[
                { key: 'excludeFavorites', label: '排除收藏', val: excludeFavorites },
                { key: 'excludePinned',    label: '排除置顶', val: excludePinned },
                { key: 'excludeTagged',    label: '排除有标签', val: excludeTagged },
              ].map(({ key, label, val }) => (
                <label key={key} className="flex items-center gap-2 text-sm text-gray-600 dark:text-white/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={val}
                    onChange={(e) => save(`general.${key}`, e.target.checked)}
                    className="w-3.5 h-3.5 accent-blue-400 cursor-pointer"
                  />
                  {label}
                </label>
              ))}
            </div>
          </SettingRow>
        )}
      </div>

      <SectionTitle>启动</SectionTitle>
      <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl px-4">
        <SettingRow label="开机自启">
          <Toggle checked={launchAtStartup} onChange={(v) => save('general.launchAtStartup', v)} />
        </SettingRow>
        <SettingRow label="启动时最小化到托盘">
          <Toggle checked={startMinimized} onChange={(v) => save('general.startMinimized', v)} />
        </SettingRow>
      </div>

      <SectionTitle>粘贴行为</SectionTitle>
      <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl px-4">
        <SettingRow label="默认粘贴格式" desc="将条目粘贴回剪贴板时的格式">
          <div className="flex gap-2">
            {(['original', 'plain'] as const).map((fmt) => (
              <button
                key={fmt}
                onClick={() => save('general.pasteFormat', fmt)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors
                  ${pasteFormat === fmt
                    ? 'bg-blue-500 text-white'
                    : 'bg-black/[0.06] dark:bg-white/10 text-gray-500 dark:text-white/60 hover:text-gray-700 dark:hover:text-white/90'}`}
              >
                {fmt === 'original' ? '原格式' : '纯文本'}
              </button>
            ))}
          </div>
        </SettingRow>

        <SettingRow label="内部复制防抖窗口" desc="防止监控器重新捕获已复制的内容（毫秒）">
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={debounce}
              min={100}
              max={5000}
              step={100}
              onChange={(e) => save('general.internalCopyDebounce', Number(e.target.value))}
              className="w-20 bg-black/[0.06] dark:bg-white/10 text-gray-700 dark:text-white/90 text-sm rounded-lg px-2 py-1.5
                         border border-black/15 dark:border-white/15 focus:outline-none focus:border-blue-400/60 text-center"
            />
            <span className="text-gray-400 dark:text-white/40 text-xs">ms</span>
          </div>
        </SettingRow>
      </div>
    </div>
  );
}
