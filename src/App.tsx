import { useEffect } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import TitleBar from './components/TitleBar';
import SearchBar from './components/SearchBar';
import TypeFilter from './components/TypeFilter';
import TagFilter from './components/TagFilter';
import ClipItemList from './components/ClipItemList';
import BatchActionBar from './components/BatchActionBar';
import DiffSlotIndicator from './components/DiffSlotIndicator';
import DiffViewer from './components/DiffViewer';
import RecycleBin from './components/RecycleBin';
import StatusBar from './components/StatusBar';
import SettingsPanel from './components/settings/SettingsPanel';
import { useClipboardStore } from './stores/clipboardStore';
import { useUIStore } from './stores/uiStore';
import { useClipboardEvents } from './hooks/useClipboardEvents';
import { getStats } from './hooks/useTauriCommand';

function App() {
  const fetchItems = useClipboardStore((s) => s.fetchItems);
  const setStats = useClipboardStore((s) => s.setStats);
  const isDarkMode = useUIStore((s) => s.isDarkMode);
  const toggleSettings = useUIStore((s) => s.toggleSettings);

  // 监听后端剪贴板事件
  useClipboardEvents();

  // Ctrl+, 打开设置
  useHotkeys('ctrl+comma', () => toggleSettings(), { preventDefault: true });

  // 初始化
  useEffect(() => {
    // 应用深色模式
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    // 获取列表和统计
    fetchItems();
    getStats()
      .then(setStats)
      .catch(console.error);
  }, []);

  return (
    <div className="relative flex flex-col h-screen w-screen overflow-hidden
                    bg-white/70 dark:bg-[#1e1e1e]/80
                    backdrop-blur-[40px] saturate-[1.8]">
      <TitleBar />
      <SearchBar />
      <DiffSlotIndicator />
      <TypeFilter />
      <TagFilter />
      <ClipItemList />
      <BatchActionBar />
      <StatusBar />

      {/* 回收站面板（覆盖主列表） */}
      <RecycleBin />

      {/* 设置面板 */}
      <SettingsPanel />

      {/* 对比视图（全屏覆盖） */}
      <DiffViewer />
    </div>
  );
}

export default App;
