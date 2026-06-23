use rusqlite::Connection;

/// 运行所有数据库迁移（建表、索引、FTS、触发器）
pub fn run_migrations(conn: &Connection) -> Result<(), rusqlite::Error> {
    // ── 主表 ─────────────────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS items (
            id              TEXT PRIMARY KEY,
            type            TEXT NOT NULL DEFAULT 'text',
            subtype         TEXT NOT NULL DEFAULT 'text',
            content         TEXT NOT NULL DEFAULT '',
            content_plain   TEXT NOT NULL DEFAULT '',
            content_formats TEXT NOT NULL DEFAULT '[\"plain\"]',
            preview         TEXT NOT NULL DEFAULT '',
            hash            TEXT NOT NULL,
            size            INTEGER NOT NULL DEFAULT 0,
            source_app      TEXT NOT NULL DEFAULT '',
            source_window   TEXT NOT NULL DEFAULT '',
            source_app_path TEXT NOT NULL DEFAULT '',
            language        TEXT,
            is_favorite     INTEGER NOT NULL DEFAULT 0,
            is_pinned       INTEGER NOT NULL DEFAULT 0,
            is_deleted      INTEGER NOT NULL DEFAULT 0,
            deleted_at      INTEGER,
            copy_count      INTEGER NOT NULL DEFAULT 1,
            created_at      INTEGER NOT NULL,
            last_used_at    INTEGER NOT NULL,
            pinned_order    REAL NOT NULL DEFAULT 0.0,
            metadata        TEXT NOT NULL DEFAULT '{}'
        );",
    )?;

    // ── 标签表 ───────────────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS tags (
            id          TEXT PRIMARY KEY,
            name        TEXT NOT NULL UNIQUE,
            color       TEXT NOT NULL DEFAULT '#0078D4',
            parent_id   TEXT,
            sort_order  INTEGER NOT NULL DEFAULT 0,
            is_auto     INTEGER NOT NULL DEFAULT 0,
            auto_rule   TEXT,
            created_at  INTEGER NOT NULL,
            item_count  INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (parent_id) REFERENCES tags(id) ON DELETE SET NULL
        );",
    )?;

    // ── 关联表 ───────────────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS item_tags (
            item_id    TEXT NOT NULL,
            tag_id     TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            PRIMARY KEY (item_id, tag_id),
            FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
            FOREIGN KEY (tag_id)  REFERENCES tags(id)  ON DELETE CASCADE
        );",
    )?;

    // ── 设置表 ───────────────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS settings (
            key        TEXT PRIMARY KEY,
            value      TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        );",
    )?;

    // ── 搜索历史 ─────────────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS search_history (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            query        TEXT NOT NULL,
            filter_type  TEXT,
            result_count INTEGER NOT NULL DEFAULT 0,
            created_at   INTEGER NOT NULL
        );",
    )?;

    // ── 对比历史 ─────────────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS diff_history (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            item_id_1  TEXT NOT NULL,
            item_id_2  TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            FOREIGN KEY (item_id_1) REFERENCES items(id) ON DELETE CASCADE,
            FOREIGN KEY (item_id_2) REFERENCES items(id) ON DELETE CASCADE
        );",
    )?;

    // ── 索引 ─────────────────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE INDEX IF NOT EXISTS idx_items_hash          ON items(hash);
         CREATE INDEX IF NOT EXISTS idx_items_created_at    ON items(created_at DESC);
         CREATE INDEX IF NOT EXISTS idx_items_last_used_at  ON items(last_used_at DESC);
         CREATE INDEX IF NOT EXISTS idx_items_type          ON items(type);
         CREATE INDEX IF NOT EXISTS idx_items_subtype       ON items(subtype);
         CREATE INDEX IF NOT EXISTS idx_items_is_pinned     ON items(is_pinned);
         CREATE INDEX IF NOT EXISTS idx_items_is_favorite   ON items(is_favorite);
         CREATE INDEX IF NOT EXISTS idx_items_source_app    ON items(source_app);
         CREATE INDEX IF NOT EXISTS idx_items_is_deleted    ON items(is_deleted);
         CREATE INDEX IF NOT EXISTS idx_items_compound      ON items(is_deleted, is_pinned DESC, last_used_at DESC);",
    )?;

    // ── FTS5 全文索引 ────────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE VIRTUAL TABLE IF NOT EXISTS items_fts USING fts5(
            content_plain,
            preview,
            content='items',
            content_rowid='rowid',
            tokenize='unicode61'
        );",
    )?;

    // ── FTS 触发器 ───────────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE TRIGGER IF NOT EXISTS items_ai AFTER INSERT ON items BEGIN
            INSERT INTO items_fts(rowid, content_plain, preview)
            VALUES (new.rowid, new.content_plain, new.preview);
        END;

        CREATE TRIGGER IF NOT EXISTS items_ad AFTER DELETE ON items BEGIN
            INSERT INTO items_fts(items_fts, rowid, content_plain, preview)
            VALUES ('delete', old.rowid, old.content_plain, old.preview);
        END;

        CREATE TRIGGER IF NOT EXISTS items_au AFTER UPDATE ON items BEGIN
            INSERT INTO items_fts(items_fts, rowid, content_plain, preview)
            VALUES ('delete', old.rowid, old.content_plain, old.preview);
            INSERT INTO items_fts(rowid, content_plain, preview)
            VALUES (new.rowid, new.content_plain, new.preview);
        END;",
    )?;

    // ── 标签计数触发器 ───────────────────────────────────────────────────────
    conn.execute_batch(
        "CREATE TRIGGER IF NOT EXISTS item_tags_insert AFTER INSERT ON item_tags BEGIN
            UPDATE tags SET item_count = item_count + 1 WHERE id = new.tag_id;
        END;

        CREATE TRIGGER IF NOT EXISTS item_tags_delete AFTER DELETE ON item_tags BEGIN
            UPDATE tags SET item_count = item_count - 1 WHERE id = old.tag_id;
        END;",
    )?;

    Ok(())
}
