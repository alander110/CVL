mod migrations;

use crate::models::*;
use rusqlite::{params, Connection, Row};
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
}
