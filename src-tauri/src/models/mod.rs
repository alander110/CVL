use serde::{Deserialize, Serialize};

/// 剪贴板条目
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClipItem {
    pub id: String,              // UUID v7
    pub item_type: String,       // text | html | rtf | image | files | csv | document
    pub subtype: String,         // url | email | filepath | code | json | xml | markdown | sql | command | hexcolor | ip | regex | screenshot | text | image | files | csv | word | pdf | excel | ppt | archive
    pub content: String,         // 完整内容
    pub content_plain: String,   // 纯文本版本
    pub content_formats: String, // JSON数组 如 ["plain","html","rtf"]
    pub preview: String,         // 前300字符预览
    pub hash: String,            // SHA-256 hex
    pub size: i64,               // 字节数
    pub source_app: String,      // 来源进程名
    pub source_window: String,   // 来源窗口标题
    pub source_app_path: String, // 来源应用路径
    pub language: Option<String>,// 代码语言
    pub is_favorite: bool,
    pub is_pinned: bool,
    pub is_deleted: bool,
    pub deleted_at: Option<i64>,
    pub copy_count: i64,
    pub created_at: i64,         // Unix ms
    pub last_used_at: i64,
    pub pinned_order: f64,
    pub metadata: String,        // JSON扩展数据
}

/// 标签
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tag {
    pub id: String,
    pub name: String,
    pub color: String,
    pub parent_id: Option<String>,
    pub sort_order: i64,
    pub is_auto: bool,
    pub auto_rule: Option<String>,
    pub created_at: i64,
    pub item_count: i64,
}

/// 条目-标签关联
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ItemTag {
    pub item_id: String,
    pub tag_id: String,
    pub created_at: i64,
}

/// 搜索历史
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchHistory {
    pub id: i64,
    pub query: String,
    pub filter_type: Option<String>,
    pub result_count: i64,
    pub created_at: i64,
}

/// 分页查询参数
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GetItemsParams {
    pub page: u32,
    pub page_size: u32,
    pub type_filter: Option<String>,
    pub search_query: Option<String>,
    pub favorites_only: bool,
    pub include_deleted: bool,
}

/// 分页查询结果
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GetItemsResult {
    pub items: Vec<ClipItem>,
    pub total: i64,
    pub page: u32,
    pub page_size: u32,
}

/// 数据库统计
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DbStats {
    pub total_items: i64,
    pub db_size_bytes: i64,
}

/// Diff 行类型
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiffLine {
    pub line_type: String,   // "equal" | "insert" | "delete"
    pub old_line: Option<u32>,
    pub new_line: Option<u32>,
    pub content: String,
}

/// Diff 统计
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiffStats {
    pub total_lines: u32,
    pub added: u32,
    pub removed: u32,
    pub modified: u32,
    pub similarity: f64,  // 0.0 - 1.0
}

/// Diff 结果
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiffResult {
    pub lines: Vec<DiffLine>,
    pub stats: DiffStats,
    pub left_item: ClipItem,
    pub right_item: ClipItem,
}

/// 对比历史记录
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiffHistory {
    pub id: i64,
    pub item_id_1: String,
    pub item_id_2: String,
    pub created_at: i64,
}
