mod migrations;

use crate::models::*;
use rusqlite::{params, Connection, Row};
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use std::sync::Mutex;

/// 将 SQLite 行映射为 ClipItem（bool 字段以 INTEGER 0/1 存储）
fn row_to_clip_item(row: &Row) -> rusqlite::Result<ClipItem> {
    Ok(ClipItem {
        id:              row.get("id")?,
        item_type:       row.get("type")?,
        subtype:         row.get("subtype")?,
        content:         row.get("content")?,
        content_plain:   row.get("content_plain")?,
        content_formats: row.get("content_formats")?,
        preview:         row.get("preview")?,
        hash:            row.get("hash")?,
        size:            row.get("size")?,
        source_app:      row.get("source_app")?,
        source_window:   row.get("source_window")?,
        source_app_path: row.get("source_app_path")?,
        language:        row.get("language")?,
        is_favorite:     row.get::<_, i32>("is_favorite")? != 0,
        is_pinned:       row.get::<_, i32>("is_pinned")? != 0,
        is_deleted:      row.get::<_, i32>("is_deleted")? != 0,
        deleted_at:      row.get("deleted_at")?,
        copy_count:      row.get("copy_count")?,
        created_at:      row.get("created_at")?,
        last_used_at:    row.get("last_used_at")?,
        pinned_order:    row.get("pinned_order")?,
        metadata:        row.get("metadata")?,
    })
}

pub struct Database {
    conn: Mutex<Connection>,
}

impl Database {
    // ── 初始化 ───────────────────────────────────────────────────────────────

    /// 初始化数据库：创建目录、打开连接、设置 PRAGMA、运行迁移
    pub fn new() -> Result<Self, Box<dyn std::error::Error>> {
        let path = Self::db_path();

        // 确保目录存在
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        // 确保 images 目录存在
        std::fs::create_dir_all(Self::images_dir())?;

        let conn = Connection::open(&path)?;

        // PRAGMA 配置
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous  = NORMAL;
             PRAGMA cache_size   = -4000;
             PRAGMA foreign_keys = ON;
             PRAGMA temp_store   = MEMORY;",
        )?;

        migrations::run_migrations(&conn)?;

        Ok(Database {
            conn: Mutex::new(conn),
        })
    }

    /// 数据库路径：%APPDATA%/CVL/clipboard.db
    fn db_path() -> PathBuf {
        let appdata = std::env::var("APPDATA")
            .or_else(|_| std::env::var("XDG_DATA_HOME"))
            .unwrap_or_else(|_| ".".to_string());
        PathBuf::from(appdata).join("CVL").join("clipboard.db")
    }

    /// 图片存储路径：%APPDATA%/CVL/images/
    pub fn images_dir() -> PathBuf {
        let appdata = std::env::var("APPDATA")
            .or_else(|_| std::env::var("XDG_DATA_HOME"))
            .unwrap_or_else(|_| ".".to_string());
        PathBuf::from(appdata).join("CVL").join("images")
    }

    // ── CRUD ─────────────────────────────────────────────────────────────────

    /// 插入剪贴板条目
    pub fn insert_item(&self, item: &ClipItem) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO items (
                id, type, subtype, content, content_plain, content_formats, preview,
                hash, size, source_app, source_window, source_app_path, language,
                is_favorite, is_pinned, is_deleted, deleted_at,
                copy_count, created_at, last_used_at, pinned_order, metadata
            ) VALUES (
                ?1,  ?2,  ?3,  ?4,  ?5,  ?6,  ?7,
                ?8,  ?9,  ?10, ?11, ?12, ?13,
                ?14, ?15, ?16, ?17,
                ?18, ?19, ?20, ?21, ?22
            )",
            params![
                item.id,
                item.item_type,
                item.subtype,
                item.content,
                item.content_plain,
                item.content_formats,
                item.preview,
                item.hash,
                item.size,
                item.source_app,
                item.source_window,
                item.source_app_path,
                item.language,
                item.is_favorite as i32,
                item.is_pinned as i32,
                item.is_deleted as i32,
                item.deleted_at,
                item.copy_count,
                item.created_at,
                item.last_used_at,
                item.pinned_order,
                item.metadata,
            ],
        )?;
        Ok(())
    }

    /// 分页查询（支持筛选、搜索、收藏、回收站）
    pub fn get_items(&self, params: &GetItemsParams) -> Result<GetItemsResult, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();

        // 动态构建 WHERE 子句
        let mut conditions: Vec<String> = Vec::new();
        let mut bind_values: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();

        if !params.include_deleted {
            conditions.push("is_deleted = 0".to_string());
        }
        if let Some(ref t) = params.type_filter {
            if t == "code" {
                bind_values.push(Box::new(t.clone()));
                conditions.push(format!("subtype = ?{}", bind_values.len()));
            } else {
                bind_values.push(Box::new(t.clone()));
                conditions.push(format!("type = ?{}", bind_values.len()));
            }
        }
        if params.favorites_only {
            conditions.push("is_favorite = 1".to_string());
        }

        let use_fts = params
            .search_query
            .as_ref()
            .map(|q| !q.is_empty())
            .unwrap_or(false);

        if use_fts {
            if let Some(ref q) = params.search_query {
                bind_values.push(Box::new(q.clone()));
                conditions.push(format!(
                    "id IN (SELECT items.id FROM items \
                     JOIN items_fts ON items.rowid = items_fts.rowid \
                     WHERE items_fts MATCH ?{})",
                    bind_values.len()
                ));
            }
        }

        let where_clause = if conditions.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", conditions.join(" AND "))
        };

        // 总数
        let count_sql = format!("SELECT COUNT(*) FROM items {}", where_clause);
        let total: i64 = {
            let mut stmt = conn.prepare(&count_sql)?;
            let params_refs: Vec<&dyn rusqlite::types::ToSql> =
                bind_values.iter().map(|v| v.as_ref()).collect();
            stmt.query_row(&*params_refs, |row| row.get(0))?
        };

        // 数据
        let data_sql = format!(
            "SELECT * FROM items {} \
             ORDER BY is_pinned DESC, pinned_order ASC, last_used_at DESC \
             LIMIT ?{} OFFSET ?{}",
            where_clause,
            bind_values.len() + 1,
            bind_values.len() + 2,
        );
        let offset = (params.page.saturating_sub(1)) * params.page_size;
        let limit = params.page_size;

        let items: Vec<ClipItem> = {
            let mut stmt = conn.prepare(&data_sql)?;
            let mut all_params: Vec<&dyn rusqlite::types::ToSql> =
                bind_values.iter().map(|v| v.as_ref()).collect();
            all_params.push(&limit);
            all_params.push(&offset);
            let rows = stmt.query_map(&*all_params, row_to_clip_item)?;
            rows.filter_map(|r| r.ok()).collect()
        };

        Ok(GetItemsResult {
            items,
            total,
            page: params.page,
            page_size: params.page_size,
        })
    }

    /// 按 ID 查询单条
    pub fn get_item_by_id(&self, id: &str) -> Result<Option<ClipItem>, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT * FROM items WHERE id = ?1")?;
        let mut rows = stmt.query_map(params![id], row_to_clip_item)?;
        match rows.next() {
            Some(Ok(item)) => Ok(Some(item)),
            Some(Err(e)) => Err(e),
            None => Ok(None),
        }
    }

    /// 按哈希查询（去重用）
    pub fn get_item_by_hash(&self, hash: &str) -> Result<Option<ClipItem>, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT * FROM items WHERE hash = ?1 LIMIT 1")?;
        let mut rows = stmt.query_map(params![hash], row_to_clip_item)?;
        match rows.next() {
            Some(Ok(item)) => Ok(Some(item)),
            Some(Err(e)) => Err(e),
            None => Ok(None),
        }
    }

    /// 增加复制计数并更新最后使用时间
    pub fn update_item_copy_count(&self, id: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "UPDATE items SET copy_count = copy_count + 1, last_used_at = ?2 WHERE id = ?1",
            params![id, now],
        )?;
        Ok(())
    }

    /// 软删除（移入回收站）
    pub fn soft_delete_item(&self, id: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "UPDATE items SET is_deleted = 1, deleted_at = ?2 WHERE id = ?1",
            params![id, now],
        )?;
        Ok(())
    }

    /// 永久删除
    pub fn permanent_delete_item(&self, id: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM items WHERE id = ?1", params![id])?;
        Ok(())
    }

    /// 切换收藏状态，返回新状态
    pub fn toggle_favorite(&self, id: &str) -> Result<bool, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE items SET is_favorite = CASE WHEN is_favorite = 0 THEN 1 ELSE 0 END \
             WHERE id = ?1",
            params![id],
        )?;
        let new_val: bool = conn.query_row(
            "SELECT is_favorite FROM items WHERE id = ?1",
            params![id],
            |row| row.get::<_, i32>(0).map(|v| v != 0),
        )?;
        Ok(new_val)
    }

    /// 切换置顶状态，返回新状态
    pub fn toggle_pin(&self, id: &str) -> Result<bool, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE items SET is_pinned = CASE WHEN is_pinned = 0 THEN 1 ELSE 0 END \
             WHERE id = ?1",
            params![id],
        )?;
        let new_val: bool = conn.query_row(
            "SELECT is_pinned FROM items WHERE id = ?1",
            params![id],
            |row| row.get::<_, i32>(0).map(|v| v != 0),
        )?;
        Ok(new_val)
    }

    /// FTS5 全文搜索
    pub fn search_items(&self, query: &str, limit: u32) -> Result<Vec<ClipItem>, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT items.* FROM items \
             JOIN items_fts ON items.rowid = items_fts.rowid \
             WHERE items_fts MATCH ?1 AND items.is_deleted = 0 \
             ORDER BY rank \
             LIMIT ?2",
        )?;
        let rows = stmt.query_map(params![query, limit as i64], row_to_clip_item)?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// 清空历史（保留收藏和置顶），返回删除条数
    pub fn clear_history(&self) -> Result<u64, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let deleted = conn.execute(
            "DELETE FROM items WHERE is_favorite = 0 AND is_pinned = 0",
            [],
        )?;
        Ok(deleted as u64)
    }

    /// 公开 db_path（供 settings 命令使用）
    pub fn db_path_pub() -> std::path::PathBuf {
        Self::db_path()
    }

    /// 计算所有条目数（含已删除）
    pub fn count_all_items(&self) -> Result<i64, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.query_row("SELECT COUNT(*) FROM items", [], |row| row.get(0))
    }

    /// 导出所有条目（不含已删除）
    pub fn get_all_items_for_export(&self) -> Result<Vec<crate::models::ClipItem>, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT * FROM items WHERE is_deleted = 0 ORDER BY created_at DESC")?;
        let rows = stmt.query_map([], row_to_clip_item)?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// 按 ID 列表批量获取条目
    pub fn get_items_by_ids(&self, ids: &[String]) -> Result<Vec<crate::models::ClipItem>, rusqlite::Error> {
        if ids.is_empty() {
            return Ok(Vec::new());
        }
        let conn = self.conn.lock().unwrap();
        let mut all = Vec::new();
        for chunk in ids.chunks(900) {
            let placeholders: Vec<String> = (1..=chunk.len()).map(|i| format!("?{}", i)).collect();
            let sql = format!("SELECT * FROM items WHERE id IN ({}) ORDER BY created_at DESC", placeholders.join(", "));
            let params_refs: Vec<Box<dyn rusqlite::types::ToSql>> =
                chunk.iter().map(|id| Box::new(id.clone()) as Box<dyn rusqlite::types::ToSql>).collect();
            let refs: Vec<&dyn rusqlite::types::ToSql> = params_refs.iter().map(|v| v.as_ref()).collect();
            let mut stmt = conn.prepare(&sql)?;
            let rows = stmt.query_map(&*refs, row_to_clip_item)?;
            all.extend(rows.filter_map(|r| r.ok()));
        }
        Ok(all)
    }

    /// 执行 VACUUM 优化数据库
    pub fn vacuum(&self) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute_batch("VACUUM;")?;
        Ok(())
    }

    /// 重置所有数据（清空所有表，重置设置为默认值）
    pub fn reset_all_data(&self) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute_batch(
            "DELETE FROM item_tags;
             DELETE FROM items;
             DELETE FROM tags;
             DELETE FROM diff_history;
             DELETE FROM settings;",
        )?;
        Ok(())
    }


    /// 数据库统计
    pub fn get_stats(&self) -> Result<DbStats, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let total_items: i64 =
            conn.query_row("SELECT COUNT(*) FROM items WHERE is_deleted = 0", [], |row| {
                row.get(0)
            })?;
        let db_size_bytes = std::fs::metadata(Self::db_path())
            .map(|m| m.len() as i64)
            .unwrap_or(0);
        Ok(DbStats {
            total_items,
            db_size_bytes,
        })
    }

    // ── 设置 ─────────────────────────────────────────────────────────────────

    /// 获取单个设置值
    pub fn get_setting(&self, key: &str) -> Result<Option<String>, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT value FROM settings WHERE key = ?1")?;
        let mut rows = stmt.query_map(params![key], |row| row.get::<_, String>(0))?;
        match rows.next() {
            Some(Ok(v)) => Ok(Some(v)),
            Some(Err(e)) => Err(e),
            None => Ok(None),
        }
    }

    /// 写入设置（UPSERT）
    pub fn set_setting(&self, key: &str, value: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "INSERT INTO settings (key, value, updated_at) VALUES (?1, ?2, ?3) \
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
            params![key, value, now],
        )?;
        Ok(())
    }

    /// 获取所有设置
    pub fn get_all_settings(&self) -> Result<Vec<(String, String)>, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT key, value FROM settings ORDER BY key")?;
        let rows = stmt.query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    // ── 对比历史 ─────────────────────────────────────────────────────────────

    /// 保存对比历史
    pub fn save_diff_history(&self, item_id_1: &str, item_id_2: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "INSERT INTO diff_history (item_id_1, item_id_2, created_at) VALUES (?1, ?2, ?3)",
            params![item_id_1, item_id_2, now],
        )?;
        Ok(())
    }

    /// 获取对比历史
    pub fn get_diff_history(&self, limit: u32) -> Result<Vec<DiffHistory>, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, item_id_1, item_id_2, created_at FROM diff_history ORDER BY created_at DESC LIMIT ?1",
        )?;
        let rows = stmt.query_map(params![limit as i64], |row| {
            Ok(DiffHistory {
                id: row.get("id")?,
                item_id_1: row.get("item_id_1")?,
                item_id_2: row.get("item_id_2")?,
                created_at: row.get("created_at")?,
            })
        })?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// 清空对比历史
    pub fn clear_diff_history(&self) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM diff_history", [])?;
        Ok(())
    }

    // ── 标签 CRUD ──────────────────────────────────────────────────────────────

    /// 创建标签
    pub fn create_tag(
        &self,
        name: &str,
        color: &str,
        parent_id: Option<&str>,
    ) -> Result<Tag, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let id = uuid::Uuid::now_v7().to_string();
        let now = chrono::Utc::now().timestamp_millis();

        let max_order: i64 = conn.query_row(
            "SELECT COALESCE(MAX(sort_order), 0) + 1 FROM tags",
            [],
            |row| row.get(0),
        )?;

        conn.execute(
            "INSERT INTO tags (id, name, color, parent_id, sort_order, is_auto, auto_rule, created_at, item_count)
             VALUES (?1, ?2, ?3, ?4, ?5, 0, NULL, ?6, 0)",
            params![id, name, color, parent_id, max_order, now],
        )?;

        Ok(Tag {
            id,
            name: name.to_string(),
            color: color.to_string(),
            parent_id: parent_id.map(|s| s.to_string()),
            sort_order: max_order,
            is_auto: false,
            auto_rule: None,
            created_at: now,
            item_count: 0,
        })
    }

    /// 删除标签（级联删除关联）
    pub fn delete_tag(&self, id: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM item_tags WHERE tag_id = ?1", params![id])?;
        conn.execute("DELETE FROM tags WHERE id = ?1", params![id])?;
        Ok(())
    }

    /// 重命名标签
    pub fn rename_tag(&self, id: &str, new_name: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE tags SET name = ?2 WHERE id = ?1",
            params![id, new_name],
        )?;
        Ok(())
    }

    /// 更新标签颜色
    pub fn update_tag_color(&self, id: &str, color: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE tags SET color = ?2 WHERE id = ?1",
            params![id, color],
        )?;
        Ok(())
    }

    /// 获取所有标签
    pub fn get_all_tags(&self) -> Result<Vec<Tag>, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, name, color, parent_id, sort_order, is_auto, auto_rule, created_at, item_count
             FROM tags ORDER BY sort_order ASC, created_at ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(Tag {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
                parent_id: row.get(3)?,
                sort_order: row.get(4)?,
                is_auto: row.get::<_, i32>(5)? != 0,
                auto_rule: row.get(6)?,
                created_at: row.get(7)?,
                item_count: row.get(8)?,
            })
        })?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    /// 合并标签：将 source 的所有关联转移到 target，然后删除 source
    pub fn merge_tags(&self, source_id: &str, target_id: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        // 将 source 的关联转移到 target（排除已存在的重复）
        conn.execute(
            "UPDATE item_tags SET tag_id = ?2 WHERE tag_id = ?1
             AND item_id NOT IN (SELECT item_id FROM item_tags WHERE tag_id = ?2)",
            params![source_id, target_id],
        )?;
        // 删除 source 的剩余关联（已存在于 target 的重复项）
        conn.execute(
            "DELETE FROM item_tags WHERE tag_id = ?1",
            params![source_id],
        )?;
        // 删除 source 标签
        conn.execute("DELETE FROM tags WHERE id = ?1", params![source_id])?;
        // 重新计算 target 的 item_count
        conn.execute(
            "UPDATE tags SET item_count = (SELECT COUNT(*) FROM item_tags WHERE tag_id = ?1) WHERE id = ?1",
            params![target_id],
        )?;
        Ok(())
    }

    // ── 条目-标签关联 ──────────────────────────────────────────────────────────

    /// 为条目添加标签
    pub fn add_tag_to_item(&self, item_id: &str, tag_id: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        conn.execute(
            "INSERT OR IGNORE INTO item_tags (item_id, tag_id, created_at) VALUES (?1, ?2, ?3)",
            params![item_id, tag_id, now],
        )?;
        Ok(())
    }

    /// 从条目移除标签
    pub fn remove_tag_from_item(&self, item_id: &str, tag_id: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "DELETE FROM item_tags WHERE item_id = ?1 AND tag_id = ?2",
            params![item_id, tag_id],
        )?;
        Ok(())
    }

    /// 获取条目的所有标签
    pub fn get_tags_for_item(&self, item_id: &str) -> Result<Vec<Tag>, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT t.id, t.name, t.color, t.parent_id, t.sort_order, t.is_auto, t.auto_rule, t.created_at, t.item_count
             FROM tags t
             INNER JOIN item_tags it ON t.id = it.tag_id
             WHERE it.item_id = ?1
             ORDER BY t.sort_order ASC",
        )?;
        let rows = stmt.query_map(params![item_id], |row| {
            Ok(Tag {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
                parent_id: row.get(3)?,
                sort_order: row.get(4)?,
                is_auto: row.get::<_, i32>(5)? != 0,
                auto_rule: row.get(6)?,
                created_at: row.get(7)?,
                item_count: row.get(8)?,
            })
        })?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    // ── 批量操作 ──────────────────────────────────────────────────────────────

    /// 批量软删除（移入回收站），返回受影响行数
    pub fn batch_delete(&self, ids: &[String]) -> Result<u64, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();
        let mut total = 0u64;
        // SQLite 单次 IN 子句参数上限 999，分批处理
        for chunk in ids.chunks(900) {
            let placeholders: Vec<String> = (1..=chunk.len()).map(|i| format!("?{}", i)).collect();
            let sql = format!(
                "UPDATE items SET is_deleted = 1, deleted_at = ?{} WHERE id IN ({}) AND is_deleted = 0",
                chunk.len() + 1,
                placeholders.join(", ")
            );
            let mut params_refs: Vec<Box<dyn rusqlite::types::ToSql>> =
                chunk.iter().map(|id| Box::new(id.clone()) as Box<dyn rusqlite::types::ToSql>).collect();
            params_refs.push(Box::new(now));
            let refs: Vec<&dyn rusqlite::types::ToSql> = params_refs.iter().map(|v| v.as_ref()).collect();
            total += conn.execute(&sql, &*refs)? as u64;
        }
        Ok(total)
    }

    /// 批量永久删除，返回受影响行数
    pub fn batch_permanent_delete(&self, ids: &[String]) -> Result<u64, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut total = 0u64;
        for chunk in ids.chunks(900) {
            let placeholders: Vec<String> = (1..=chunk.len()).map(|i| format!("?{}", i)).collect();
            let sql = format!("DELETE FROM items WHERE id IN ({})", placeholders.join(", "));
            let params_refs: Vec<Box<dyn rusqlite::types::ToSql>> =
                chunk.iter().map(|id| Box::new(id.clone()) as Box<dyn rusqlite::types::ToSql>).collect();
            let refs: Vec<&dyn rusqlite::types::ToSql> = params_refs.iter().map(|v| v.as_ref()).collect();
            total += conn.execute(&sql, &*refs)? as u64;
        }
        Ok(total)
    }

    /// 批量设置收藏状态
    pub fn batch_favorite(&self, ids: &[String], favorite: bool) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let fav_val = if favorite { 1 } else { 0 };
        for chunk in ids.chunks(900) {
            let placeholders: Vec<String> = (1..=chunk.len()).map(|i| format!("?{}", i)).collect();
            let sql = format!(
                "UPDATE items SET is_favorite = ?{} WHERE id IN ({})",
                chunk.len() + 1,
                placeholders.join(", ")
            );
            let mut params_refs: Vec<Box<dyn rusqlite::types::ToSql>> =
                chunk.iter().map(|id| Box::new(id.clone()) as Box<dyn rusqlite::types::ToSql>).collect();
            params_refs.push(Box::new(fav_val));
            let refs: Vec<&dyn rusqlite::types::ToSql> = params_refs.iter().map(|v| v.as_ref()).collect();
            conn.execute(&sql, &*refs)?;
        }
        Ok(())
    }

    /// 批量为条目添加标签
    pub fn batch_add_tag(&self, item_ids: &[String], tag_id: &str) -> Result<(), rusqlite::Error> {
        for item_id in item_ids {
            self.add_tag_to_item(item_id, tag_id)?;
        }
        Ok(())
    }

    // ── 回收站 ──────────────────────────────────────────────────────────────────

    /// 获取回收站条目（is_deleted = 1，按 deleted_at DESC）
    pub fn get_deleted_items(&self, page: u32, page_size: u32) -> Result<GetItemsResult, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let offset = (page.saturating_sub(1)) * page_size;
        let limit = page_size as i64;

        let total: i64 = conn.query_row(
            "SELECT COUNT(*) FROM items WHERE is_deleted = 1",
            [],
            |row| row.get(0),
        )?;

        let mut stmt = conn.prepare(
            "SELECT * FROM items WHERE is_deleted = 1 ORDER BY deleted_at DESC LIMIT ?1 OFFSET ?2",
        )?;
        let items: Vec<ClipItem> = stmt
            .query_map(params![limit, offset as i64], row_to_clip_item)?
            .filter_map(|r| r.ok())
            .collect();

        Ok(GetItemsResult {
            items,
            total,
            page,
            page_size,
        })
    }

    /// 恢复单条条目
    pub fn restore_item(&self, id: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE items SET is_deleted = 0, deleted_at = NULL WHERE id = ?1",
            params![id],
        )?;
        Ok(())
    }

    /// 批量恢复条目，返回受影响行数
    pub fn restore_items(&self, ids: &[String]) -> Result<u64, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let mut total = 0u64;
        for chunk in ids.chunks(900) {
            let placeholders: Vec<String> = (1..=chunk.len()).map(|i| format!("?{}", i)).collect();
            let sql = format!(
                "UPDATE items SET is_deleted = 0, deleted_at = NULL WHERE id IN ({}) AND is_deleted = 1",
                placeholders.join(", ")
            );
            let params_refs: Vec<Box<dyn rusqlite::types::ToSql>> =
                chunk.iter().map(|id| Box::new(id.clone()) as Box<dyn rusqlite::types::ToSql>).collect();
            let refs: Vec<&dyn rusqlite::types::ToSql> = params_refs.iter().map(|v| v.as_ref()).collect();
            total += conn.execute(&sql, &*refs)? as u64;
        }
        Ok(total)
    }

    /// 清空回收站（永久删除所有 is_deleted = 1 的条目）
    pub fn empty_recycle_bin(&self) -> Result<u64, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let deleted = conn.execute("DELETE FROM items WHERE is_deleted = 1", [])?;
        Ok(deleted as u64)
    }

    // ── 内容编辑 ────────────────────────────────────────────────────────────────

    /// 更新条目内容（重新计算 hash、preview、size 等）
    pub fn update_item_content(&self, id: &str, new_content: &str) -> Result<(), rusqlite::Error> {
        let conn = self.conn.lock().unwrap();
        let now = chrono::Utc::now().timestamp_millis();

        // 重新计算 SHA-256 hash
        let mut hasher = Sha256::new();
        hasher.update(new_content.as_bytes());
        let hash = format!("{:x}", hasher.finalize());

        // 计算 preview（前300字符）
        let preview: String = new_content.chars().take(300).collect();

        // 计算 size
        let size = new_content.len() as i64;

        conn.execute(
            "UPDATE items SET content = ?2, content_plain = ?2, preview = ?3, hash = ?4, size = ?5, last_used_at = ?6 WHERE id = ?1",
            params![id, new_content, preview, hash, size, now],
        )?;

        Ok(())
    }

    /// 按标签筛选条目
    pub fn get_items_by_tags(
        &self,
        tag_ids: &[String],
        use_and: bool,
        page: u32,
        page_size: u32,
    ) -> Result<GetItemsResult, rusqlite::Error> {
        let conn = self.conn.lock().unwrap();

        if tag_ids.is_empty() {
            return Ok(GetItemsResult {
                items: Vec::new(),
                total: 0,
                page,
                page_size,
            });
        }

        let offset = (page.saturating_sub(1)) * page_size;
        let limit = page_size as i64;

        let (count_sql, data_sql) = if use_and {
            let ph: Vec<String> = (1..=tag_ids.len()).map(|i| format!("?{}", i)).collect();
            let in_clause = ph.join(", ");
            let n = tag_ids.len();
            let count = format!(
                "SELECT COUNT(*) FROM items WHERE is_deleted = 0 AND id IN (
                    SELECT item_id FROM item_tags WHERE tag_id IN ({})
                    GROUP BY item_id HAVING COUNT(DISTINCT tag_id) = {}
                )",
                in_clause, n
            );
            let data = format!(
                "SELECT * FROM items WHERE is_deleted = 0 AND id IN (
                    SELECT item_id FROM item_tags WHERE tag_id IN ({})
                    GROUP BY item_id HAVING COUNT(DISTINCT tag_id) = {}
                ) ORDER BY is_pinned DESC, pinned_order ASC, last_used_at DESC
                LIMIT ?{} OFFSET ?{}",
                in_clause, n, n + 1, n + 2
            );
            (count, data)
        } else {
            let ph: Vec<String> = (1..=tag_ids.len()).map(|i| format!("?{}", i)).collect();
            let in_clause = ph.join(", ");
            let n = tag_ids.len();
            let count = format!(
                "SELECT COUNT(*) FROM items WHERE is_deleted = 0 AND id IN (
                    SELECT item_id FROM item_tags WHERE tag_id IN ({})
                )",
                in_clause
            );
            let data = format!(
                "SELECT * FROM items WHERE is_deleted = 0 AND id IN (
                    SELECT item_id FROM item_tags WHERE tag_id IN ({})
                ) ORDER BY is_pinned DESC, pinned_order ASC, last_used_at DESC
                LIMIT ?{} OFFSET ?{}",
                in_clause, n + 1, n + 2
            );
            (count, data)
        };

        let tag_refs: Vec<Box<dyn rusqlite::types::ToSql>> = tag_ids
            .iter()
            .map(|id| Box::new(id.clone()) as Box<dyn rusqlite::types::ToSql>)
            .collect();

        let total: i64 = {
            let mut stmt = conn.prepare(&count_sql)?;
            let params_refs: Vec<&dyn rusqlite::types::ToSql> =
                tag_refs.iter().map(|v| v.as_ref()).collect();
            stmt.query_row(&*params_refs, |row| row.get(0))?
        };

        let items: Vec<ClipItem> = {
            let mut stmt = conn.prepare(&data_sql)?;
            let mut all_params: Vec<&dyn rusqlite::types::ToSql> =
                tag_refs.iter().map(|v| v.as_ref()).collect();
            all_params.push(&limit);
            all_params.push(&offset);
            let rows = stmt.query_map(&*all_params, row_to_clip_item)?;
            rows.filter_map(|r| r.ok()).collect()
        };

        Ok(GetItemsResult {
            items,
            total,
            page,
            page_size,
        })
    }
}
