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
import { GearIcon, PaletteIcon, LockIcon, DrawerIcon, InfoIcon, CloseIcon } from '../../utils/icons';

// ── 导航项定义 ────────────────────────────────────────────────────────────────

type NavKey = 'general' | 'appearance' | 'shortcuts' | 'privacy' | 'data' | 'about';

const NAV_ITEMS: { key: NavKey; label: string; icon: React.ReactNode }[] = [
  { key: 'general',    label: '通用',     icon: <GearIcon className="size-3.5" /> },
  { key: 'appearance', label: '外观',     icon: <PaletteIcon className="size-3.5" /> },
  { key: 'shortcuts',  label: '快捷键',   icon: <span className="text-xs">⌨</span> },
  { key: 'privacy',    label: '隐私',     icon: <LockIcon className="size-3.5" /> },
  { key: 'data',       label: '数据',     icon: <DrawerIcon className="size-3.5" /> },
  { key: 'about',      label: '关于',     icon: <InfoIcon className="size-3.5" /> },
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
          bg-white/90 dark:bg-[#1e1e1e]/90
          backdrop-blur-[40px] saturate-[1.8]
          transition-transform duration-200 ease-out
          ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* 顶部标题栏 */}
        <div className="flex items-center justify-between px-4 py-3 shrink-0
                        border-b border-black/8 dark:border-white/10">
          <h1 className="text-gray-800 dark:text-white font-semibold text-base tracking-wide">
            设置
          </h1>
          <button
            onClick={toggleSettings}
            className="w-7 h-7 flex items-center justify-center rounded-lg
                       text-gray-400 dark:text-white/50 hover:text-gray-700 dark:hover:text-white
                       hover:bg-black/8 dark:hover:bg-white/10 transition-colors"
            title="关闭 (Esc)"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>

        {/* 顶部标签导航 */}
        <div className="shrink-0 border-b border-black/8 dark:border-white/10 px-2">
          <div className="flex gap-1 overflow-x-auto py-1.5 scrollbar-none">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                onClick={() => setActiveNav(item.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                            transition-colors whitespace-nowrap shrink-0
                            ${activeNav === item.key
                              ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                              : 'text-gray-500 dark:text-white/50 hover:text-gray-700 dark:hover:text-white/80 hover:bg-black/5 dark:hover:bg-white/8'
                            }`}
              >
                <span className="flex items-center">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 内容区 */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-5 py-4">
            {activeNav === 'general'    && <GeneralSettings />}
            {activeNav === 'appearance' && <AppearanceSettings />}
            {activeNav === 'shortcuts'  && <ShortcutSettings />}
            {activeNav === 'privacy'    && <PrivacySettings />}
            {activeNav === 'data'       && <DataSettings />}
            {activeNav === 'about'      && <AboutSection />}
          </div>
        </div>
      </div>
    </>
  );
}
