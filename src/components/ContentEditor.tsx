import { useState, useEffect, useRef, useCallback } from 'react';
import { useClipboardStore } from '../stores/clipboardStore';
import { editItemContent } from '../hooks/useTauriCommand';

interface ContentEditorProps {
  itemId: string;
  initialContent: string;
}

export default function ContentEditor({ itemId, initialContent }: ContentEditorProps) {
  const [content, setContent] = useState(initialContent);
  const [isSaving, setIsSaving] = useState(false);
  const setEditingItemId = useClipboardStore((s) => s.setEditingItemId);
  const refreshList = useClipboardStore((s) => s.refreshList);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 自动聚焦
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, []);

  // 键盘事件
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setEditingItemId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [setEditingItemId]);

  const handleSave = useCallback(async () => {
    if (isSaving) return;
    const trimmed = content.trim();
    if (!trimmed) return;
    setIsSaving(true);
    try {
      await editItemContent(itemId, trimmed);
      setEditingItemId(null);
      await refreshList();
    } catch (err) {
      console.error('editItemContent error:', err);
    }
    setIsSaving(false);
  }, [itemId, content, isSaving, setEditingItemId, refreshList]);

  const handleCancel = useCallback(() => {
    setEditingItemId(null);
  }, [setEditingItemId]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setEditingItemId(null);
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSave();
    }
  }, [handleSave, setEditingItemId]);

  return (
    <div className="flex flex-col gap-1" onClick={(e) => e.stopPropagation()}>
      <textarea
        ref={textareaRef}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={handleKeyDown}
        className="w-full min-h-[60px] max-h-[200px] px-2 py-1.5 text-xs
                   bg-white dark:bg-gray-800 rounded-md border border-blue-400
                   outline-none focus:ring-1 focus:ring-blue-400
                   text-gray-800 dark:text-gray-200 resize-y
                   font-mono leading-relaxed"
        spellCheck={false}
      />
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-gray-400">Ctrl+Enter 保存 · Esc 取消</span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCancel}
            className="px-2.5 py-0.5 text-[10px] rounded
                       bg-black/5 dark:bg-white/8 text-gray-500
                       hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || !content.trim()}
            className="px-2.5 py-0.5 text-[10px] rounded
                       bg-blue-500 text-white hover:bg-blue-600
                       disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isSaving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </div>
  );
}
