import { useSettingsStore } from '../../stores/settingsStore';
import { useUIStore } from '../../stores/uiStore';
import { SunIcon, MoonIcon, MonitorIcon } from '../../utils/icons';
import type { Theme, FontSize } from '../../stores/settingsStore';

// ── 工具组件 ──────────────────────────────────────────────────────────────────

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
      className={`relative rounded-full transition-colors duration-200
        ${checked ? 'bg-blue-500' : 'bg-black/15 dark:bg-white/20'}`}
      style={{ width: 40, height: 22 }}
    >
      <span
        className="absolute rounded-full bg-white shadow transition-transform duration-200"
        style={{
          width: 18, height: 18, top: 2, left: 2,
          transform: checked ? 'translateX(18px)' : 'translateX(0)',
        }}
      />
    </button>
  );
}

// ── 强调色预设 ────────────────────────────────────────────────────────────────

const ACCENT_COLORS = [
  '#3b82f6', // 蓝
  '#8b5cf6', // 紫
  '#ec4899', // 粉
  '#ef4444', // 红
  '#f97316', // 橙
  '#eab308', // 黄
  '#22c55e', // 绿
  '#06b6d4', // 青
];

// ── 外观设置 ──────────────────────────────────────────────────────────────────

export default function AppearanceSettings() {
  const getSetting = useSettingsStore((s) => s.getSetting);
  const updateSetting = useSettingsStore((s) => s.updateSetting);
  const setDarkMode = useUIStore((s) => s.setDarkMode);

  const theme = getSetting<Theme>('appearance.theme', 'system');
  const accentColor = getSetting('appearance.accentColor', '#3b82f6');
  const fontSize = getSetting<FontSize>('appearance.fontSize', 'medium');
  const fontFamily = getSetting('appearance.fontFamily', 'system');
  const monoFont = getSetting('appearance.monoFont', 'Cascadia Code');
  const opacity = getSetting('appearance.opacity', 85);
  const compactMode = getSetting('appearance.compactMode', false);
  const acrylicEffect = getSetting('appearance.acrylicEffect', true);
  const showThumbnails = getSetting('appearance.showThumbnails', true);

  const save = (key: string, val: unknown) => {
    updateSetting(key, JSON.stringify(val));
  };

  const handleThemeChange = (t: Theme) => {
    save('appearance.theme', t);
    if (t === 'light') setDarkMode(false);
    else if (t === 'dark') setDarkMode(true);
    else setDarkMode(window.matchMedia('(prefers-color-scheme: dark)').matches);
  };

  const THEME_OPTIONS: { key: Theme; label: string; icon: React.ReactNode }[] = [
    { key: 'light',  label: '浅色', icon: <SunIcon className="size-4" /> },
    { key: 'dark',   label: '深色', icon: <MoonIcon className="size-4" /> },
    { key: 'system', label: '跟随系统', icon: <MonitorIcon className="size-4" /> },
  ];

  const FONT_SIZES: { key: FontSize; label: string }[] = [
    { key: 'small',  label: '小' },
    { key: 'medium', label: '中' },
    { key: 'large',  label: '大' },
    { key: 'xlarge', label: '特大' },
  ];

  return (
    <div>
      <SectionTitle>主题</SectionTitle>
      <div className="grid grid-cols-3 gap-2 mb-6">
        {THEME_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            onClick={() => handleThemeChange(opt.key)}
            className={`flex flex-col items-center gap-2 py-4 rounded-xl border transition-all
              ${theme === opt.key
                ? 'border-blue-400/70 bg-blue-500/15 text-blue-300'
                : 'border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/5 text-gray-500 dark:text-white/60 hover:border-black/20 dark:hover:border-white/20 hover:text-gray-700 dark:hover:text-white/80'}`}
          >
            <span className="flex items-center text-2xl">{opt.icon}</span>
            <span className="text-xs font-medium">{opt.label}</span>
          </button>
        ))}
      </div>

      <SectionTitle>强调色</SectionTitle>
      <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl p-4 mb-6">
        <div className="flex gap-3 flex-wrap">
          {ACCENT_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => save('appearance.accentColor', color)}
              className="w-8 h-8 rounded-full border-2 transition-all"
              style={{
                backgroundColor: color,
                borderColor: accentColor === color ? 'white' : 'transparent',
                transform: accentColor === color ? 'scale(1.15)' : 'scale(1)',
              }}
            />
          ))}
        </div>
      </div>

      <SectionTitle>字体</SectionTitle>
      <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl px-4">
        <SettingRow label="界面字号">
          <div className="flex gap-1.5">
            {FONT_SIZES.map((fs) => (
              <button
                key={fs.key}
                onClick={() => save('appearance.fontSize', fs.key)}
                className={`px-2.5 py-1 rounded-md text-xs transition-colors
                  ${fontSize === fs.key
                    ? 'bg-blue-500 text-white'
                    : 'bg-black/[0.06] dark:bg-white/10 text-gray-500 dark:text-white/60 hover:text-gray-700 dark:hover:text-white/90'}`}
              >
                {fs.label}
              </button>
            ))}
          </div>
        </SettingRow>

        <SettingRow label="界面字体">
          <select
            value={fontFamily}
            onChange={(e) => save('appearance.fontFamily', e.target.value)}
            className="bg-black/[0.06] dark:bg-white/10 text-gray-700 dark:text-white/90 text-sm rounded-lg px-3 py-1.5 border border-black/15 dark:border-white/15
                       focus:outline-none focus:border-blue-400/60 appearance-none cursor-pointer"
          >
            <option value="system" className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">系统默认</option>
            <option value="Microsoft YaHei" className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">微软雅黑</option>
            <option value="更纱黑体" className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">更纱黑体</option>
          </select>
        </SettingRow>

        <SettingRow label="等宽字体" desc="用于代码内容显示">
          <select
            value={monoFont}
            onChange={(e) => save('appearance.monoFont', e.target.value)}
            className="bg-black/[0.06] dark:bg-white/10 text-gray-700 dark:text-white/90 text-sm rounded-lg px-3 py-1.5 border border-black/15 dark:border-white/15
                       focus:outline-none focus:border-blue-400/60 appearance-none cursor-pointer"
          >
            <option value="Cascadia Code" className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">Cascadia Code</option>
            <option value="Fira Code" className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">Fira Code</option>
            <option value="JetBrains Mono" className="bg-white dark:bg-[#1e1e1e] text-gray-800 dark:text-white">JetBrains Mono</option>
          </select>
        </SettingRow>
      </div>

      <SectionTitle>窗口</SectionTitle>
      <div className="bg-black/[0.03] dark:bg-white/5 rounded-xl px-4">
        <SettingRow label="窗口不透明度" desc={`${opacity}%`}>
          <div className="flex items-center gap-3">
            <span className="text-gray-400 dark:text-white/40 text-xs">50%</span>
            <input
              type="range"
              min={50}
              max={100}
              value={opacity}
              onChange={(e) => save('appearance.opacity', Number(e.target.value))}
              className="w-28 accent-blue-400"
            />
            <span className="text-gray-400 dark:text-white/40 text-xs">100%</span>
          </div>
        </SettingRow>

        <SettingRow label="紧凑模式" desc="减小条目间距，显示更多内容">
          <Toggle checked={compactMode} onChange={(v) => save('appearance.compactMode', v)} />
        </SettingRow>

        <SettingRow label="亚克力效果 (Win11)" desc="启用窗口背景模糊效果">
          <Toggle checked={acrylicEffect} onChange={(v) => save('appearance.acrylicEffect', v)} />
        </SettingRow>

        <SettingRow label="显示缩略图" desc="在条目中显示图片缩略图">
          <Toggle checked={showThumbnails} onChange={(v) => save('appearance.showThumbnails', v)} />
        </SettingRow>
      </div>
    </div>
  );
}
