import { useEffect } from 'react';
import TitleBar from './components/TitleBar';
import SearchBar from './components/SearchBar';
import TypeFilter from './components/TypeFilter';
import ClipItemList from './components/ClipItemList';
import StatusBar from './components/StatusBar';
import { useClipboardStore } from './stores/clipboardStore';
import { useUIStore } from './stores/uiStore';
import { useClipboardEvents } from './hooks/useClipboardEvents';
import { getStats } from './hooks/useTauriCommand';

function App() {
  const fetchItems = useClipboardStore((s) => s.fetchItems);
  const setStats = useClipboardStore((s) => s.setStats);
  const isDarkMode = useUIStore((s) => s.isDarkMode);

  // 监听后端剪贴板事件
  useClipboardEvents();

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
    <div className="flex flex-col h-screen w-screen overflow-hidden
                    bg-white/70 dark:bg-[#1e1e1e]/80
                    backdrop-blur-[40px] saturate-[1.8]">
      <TitleBar />
      <SearchBar />
      <TypeFilter />
      <ClipItemList />
      <StatusBar />
    </div>
  );
}

export default App;
