import { useState, useEffect, useRef, useCallback } from 'react';
import { useTagStore } from '../stores/tagStore';
import type { Tag } from '../types';
import { CloseIcon } from '../utils/icons';

const PRESET_COLORS = [
  '#FF6B6B', '#FFB84D', '#FFD93D', '#6BCB77',
  '#4D96FF', '#9B59B6', '#1ABC9C', '#E91E63',
  '#FF5722', '#607D8B', '#795548', '#0078D4',
];

export default function TagManager() {
  const tags = useTagStore((s) => s.tags);
  const fetchTags = useTagStore((s) => s.fetchTags);
  const createTag = useTagStore((s) => s.createTag);
  const deleteTag = useTagStore((s) => s.deleteTag);
  const updateTag = useTagStore((s) => s.updateTag);
  const mergeTags = useTagStore((s) => s.mergeTags);

  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState(PRESET_COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [colorPickerFor, setColorPickerFor] = useState<string | null>(null);
  const [customColor, setCustomColor] = useState('#000000');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [mergeSource, setMergeSource] = useState<string | null>(null);
  const [mergeTarget, setMergeTarget] = useState<string | null>(null);

  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchTags();
  }, [fetchTags]);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const handleCreate = useCallback(async () => {
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    if (trimmed.length > 20) return;
    const result = await createTag(trimmed, newTagColor);
    if (result) {
      setNewTagName('');
    }
  }, [newTagName, newTagColor, createTag]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') handleCreate();
    },
    [handleCreate],
  );

  const handleStartEdit = useCallback((tag: Tag) => {
    setEditingId(tag.id);
    setEditName(tag.name);
  }, []);

  const handleFinishEdit = useCallback(async () => {
    if (editingId && editName.trim()) {
      await updateTag(editingId, editName.trim());
    }
    setEditingId(null);
    setEditName('');
  }, [editingId, editName, updateTag]);

  const handleColorSelect = useCallback(
    async (color: string) => {
      if (colorPickerFor) {
        await updateTag(colorPickerFor, undefined, color);
        setColorPickerFor(null);
      }
    },
    [colorPickerFor, updateTag],
  );

  const handleCustomColorConfirm = useCallback(async () => {
    if (colorPickerFor && customColor) {
      await updateTag(colorPickerFor, undefined, customColor);
      setColorPickerFor(null);
    }
  }, [colorPickerFor, customColor, updateTag]);

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteTag(id);
      setDeleteConfirmId(null);
    },
    [deleteTag],
  );

  const handleMerge = useCallback(async () => {
    if (mergeSource && mergeTarget && mergeSource !== mergeTarget) {
      await mergeTags(mergeSource, mergeTarget);
      setMergeSource(null);
      setMergeTarget(null);
    }
  }, [mergeSource, mergeTarget, mergeTags]);

  return (
    <div className="flex flex-col h-full">
      {/* 标题 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-black/5 dark:border-white/5">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200">标签管理</h2>
      </div>

      {/* 新建标签 */}
      <div className="px-4 py-3 border-b border-black/5 dark:border-white/5">
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              className="w-7 h-7 rounded-full border-2 border-white shadow-sm shrink-0"
              style={{ backgroundColor: newTagColor }}
              title="选择颜色"
            />
          </div>
          <input
            type="text"
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value.slice(0, 20))}
            onKeyDown={handleKeyDown}
            placeholder="新标签名称..."
            className="flex-1 px-2.5 py-1.5 text-xs bg-gray-100 dark:bg-gray-800 rounded-md
                       outline-none focus:ring-1 focus:ring-blue-400 text-gray-800 dark:text-gray-200
                       placeholder-gray-400"
          />
          <button
            onClick={handleCreate}
            disabled={!newTagName.trim()}
            className="px-3 py-1.5 text-xs font-medium text-white bg-blue-500 rounded-md
                       hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed
                       transition-colors shrink-0"
          >
            创建
          </button>
        </div>
        {/* 颜色选择 */}
        <div className="flex flex-wrap gap-1.5 mt-2">
          {PRESET_COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setNewTagColor(c)}
              className={`w-5 h-5 rounded-full border-2 transition-all ${
                newTagColor === c ? 'border-gray-800 dark:border-gray-200 scale-110' : 'border-transparent hover:scale-110'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      {/* 标签列表 */}
      <div className="flex-1 overflow-y-auto">
        {tags.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-xs text-gray-400">
            暂无标签
          </div>
        ) : (
          <div className="py-1">
            {tags.map((tag) => (
              <div
                key={tag.id}
                className="flex items-center gap-2 px-4 py-2 hover:bg-black/3 dark:hover:bg-white/3 group"
              >
                {/* 颜色圆点 - 点击改色 */}
                <button
                  onClick={() => setColorPickerFor(colorPickerFor === tag.id ? null : tag.id)}
                  className="w-4 h-4 rounded-full shrink-0 ring-1 ring-black/10 hover:scale-125 transition-transform"
                  style={{ backgroundColor: tag.color }}
                  title="更改颜色"
                />

                {/* 名称 - 双击重命名 */}
                {editingId === tag.id ? (
                  <input
                    ref={editInputRef}
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value.slice(0, 20))}
                    onBlur={handleFinishEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleFinishEdit();
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    className="flex-1 px-1.5 py-0.5 text-xs bg-white dark:bg-gray-700 rounded
                               outline-none focus:ring-1 focus:ring-blue-400 text-gray-800 dark:text-gray-200"
                  />
                ) : (
                  <span
                    onDoubleClick={() => handleStartEdit(tag)}
                    className="flex-1 text-xs text-gray-700 dark:text-gray-300 cursor-default truncate"
                    title="双击重命名"
                  >
                    {tag.name}
                  </span>
                )}

                {/* 关联条目数 */}
                <span className="text-[10px] text-gray-400 shrink-0 tabular-nums">
                  {tag.item_count}
                </span>

                {/* 合并选择 */}
                {mergeSource && mergeSource !== tag.id && (
                  <button
                    onClick={() => setMergeTarget(tag.id)}
                    className={`text-[10px] px-1.5 py-0.5 rounded transition-colors shrink-0 ${
                      mergeTarget === tag.id
                        ? 'bg-green-500 text-white'
                        : 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50'
                    }`}
                    title="选为目标"
                  >
                    目标
                  </button>
                )}

                {/* 删除按钮 */}
                {deleteConfirmId === tag.id ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleDelete(tag.id)}
                      className="text-[10px] px-1.5 py-0.5 bg-red-500 text-white rounded hover:bg-red-600 transition-colors"
                    >
                      确认
                    </button>
                    <button
                      onClick={() => setDeleteConfirmId(null)}
                      className="text-[10px] px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      onClick={() => {
                        setMergeSource(mergeSource === tag.id ? null : tag.id);
                        setMergeTarget(null);
                      }}
                      className="text-[10px] px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 rounded hover:bg-amber-200 dark:hover:bg-amber-900/50 transition-colors"
                      title="合并标签"
                    >
                      合并
                    </button>
                    <button
                      onClick={() => setDeleteConfirmId(tag.id)}
                      className="text-[10px] px-1.5 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
                      title="删除标签"
                    >
                      删除
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 合并操作栏 */}
      {mergeSource && (
        <div className="px-4 py-2 border-t border-black/5 dark:border-white/5 bg-amber-50 dark:bg-amber-900/20">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-amber-700 dark:text-amber-400">
              {mergeTarget
                ? `将 "${tags.find((t) => t.id === mergeSource)?.name}" 合并到 "${tags.find((t) => t.id === mergeTarget)?.name}"`
                : '请选择目标标签'}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={handleMerge}
                disabled={!mergeTarget}
                className="text-[10px] px-2 py-1 bg-amber-500 text-white rounded hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                执行合并
              </button>
              <button
                onClick={() => {
                  setMergeSource(null);
                  setMergeTarget(null);
                }}
                className="text-[10px] px-2 py-1 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 颜色选择器弹出 */}
      {colorPickerFor && (
        <div className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-black/10 dark:border-white/10 shadow-lg p-3 z-50">
          <div className="text-[10px] text-gray-500 mb-2">选择颜色</div>
          <div className="flex flex-wrap gap-2 mb-2">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => handleColorSelect(c)}
                className="w-6 h-6 rounded-full border-2 border-transparent hover:border-gray-400 transition-all hover:scale-110"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={customColor}
              onChange={(e) => setCustomColor(e.target.value)}
              className="w-6 h-6 cursor-pointer"
            />
            <span className="text-[10px] text-gray-500">自定义</span>
            <button
              onClick={handleCustomColorConfirm}
              className="text-[10px] px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
            >
              应用
            </button>
          </div>
          <button
            onClick={() => setColorPickerFor(null)}
            className="absolute top-2 right-2 text-gray-400 hover:text-gray-600"
          >
            <CloseIcon className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
