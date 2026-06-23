import { useEffect, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { useUIStore } from '../../stores/uiStore';
import { useSettingsStore } from '../../stores/settingsStore';
import GeneralSettings from './GeneralSettings';
import AppearanceSettings from './AppearanceSettings';
import ShortcutSettings from './ShortcutSettings';
import PrivacySettings from './PrivacySettings';
import DataSettings from './DataSettings';
import AboutSection from './AboutSection';

// ── 导航项定义 ────────────────────────────────────────────────────────────────

type NavKey = 'general' | 'appearance' | 'shortcuts' | 'privacy' | 'data' | 'about';

const NAV_ITEMS: { key: NavKey; label: string; icon: string }[] = [
  { key: 'general',    label: '通用',     icon: '⚙️' },
  { key: 'appearance', label: '外观',     icon: '🎨' },
  { key: 'shortcuts',  label: '快捷键',   icon: '⌨️' },
  { key: 'privacy',    label: '隐私',     icon: '🔒' },
  { key: 'data',       label: '数据管理', icon: '🗄️' },
  { key: 'about',      label: '关于',     icon: 'ℹ️' },
];

// ── 组件 ──────────────────────────────────────────────────────────────────────

export default function SettingsPanel() {
  const isOpen = useUIStore((s) => s.isSettingsOpen);
  const toggleSettings = useUIStore((s) => s.toggleSettings);
  const fetchSettings = useSettingsStore((s) => s.fetchSettings);

  const [activeNav, setActiveNav] = useState<NavKey>('general');
  const [mounted, setMounted] = useState(false);

  // 打开时加载设置
  useEffect(() => {
    if (isOpen) {
      fetchSettings();
      setMounted(true);
    }
  }, [isOpen, fetchSettings]);

  // Escape 关闭
  useHotkeys('escape', () => { if (isOpen) toggleSettings(); }, [isOpen]);
  // Ctrl+, 关闭（App.tsx 负责打开，这里负责关闭）
  useHotkeys('ctrl+comma', () => { if (isOpen) toggleSettings(); }, [isOpen]);

  if (!mounted && !isOpen) return null;

  return (
    <>
      {/* 遮罩 */}
      <div
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-200
          ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={toggleSettings}
      />

      {/* 设置面板 */}
      <div
        className={`fixed inset-0 z-50 flex flex-col
          bg-[#1a1a2e]/95 dark:bg-[#0f0f1a]/95
          backdrop-blur-2xl
          transition-transform duration-200 ease-out
          ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* 顶部标题栏 */}
        <div className="flex items-center justify-between px-6 py-4
                        border-b border-white/10 shrink-0
                        bg-white/5">
          <div className="flex items-center gap-3">
            <span className="text-xl">⚙️</span>
            <h1 className="text-white font-semibold text-lg tracking-wide">设置</h1>
          </div>
          <button
            onClick={toggleSettings}
            className="w-8 h-8 flex items-center justify-center rounded-lg
                       text-white/60 hover:text-white hover:bg-white/10
                       transition-colors text-lg"
            title="关闭 (Esc)"
          >
            ✕
          </button>
        </div>

        {/* 主体：左侧导航 + 右侧内容 */}
        <div className="flex flex-1 min-h-0">
          {/* 左侧导航 */}
          <nav className="w-48 shrink-0 border-r border-white/10
                          bg-white/3 py-3 flex flex-col gap-0.5 px-2 overflow-y-auto">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                onClick={() => setActiveNav(item.key)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
                            transition-colors text-left w-full
                            ${activeNav === item.key
                              ? 'bg-blue-500/20 text-blue-300 font-medium'
                              : 'text-white/60 hover:text-white/90 hover:bg-white/8'
                            }`}
              >
                <span className="text-base leading-none">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          {/* 右侧内容区 */}
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-2xl mx-auto px-8 py-6">
              {activeNav === 'general'    && <GeneralSettings />}
              {activeNav === 'appearance' && <AppearanceSettings />}
              {activeNav === 'shortcuts'  && <ShortcutSettings />}
              {activeNav === 'privacy'    && <PrivacySettings />}
              {activeNav === 'data'       && <DataSettings />}
              {activeNav === 'about'      && <AboutSection />}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
