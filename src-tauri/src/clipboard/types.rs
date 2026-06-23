use serde::{Deserialize, Serialize};

/// 剪贴板捕获内容（在监控线程和主线程之间传递）
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClipboardContent {
    /// 主类型
    pub content_type: ContentType,
    /// 主内容（文本/图片路径/文件路径列表）
    pub content: String,
    /// 纯文本版
    pub content_plain: String,
    /// 可用格式列表，如 ["plain","html","rtf"]
    pub content_formats: Vec<String>,
    /// HTML 格式内容（如有）
    pub html_content: Option<String>,
    /// RTF 格式内容（如有）
    pub rtf_content: Option<String>,
    /// 预览（前 300 字符）
    pub preview: String,
    /// SHA-256 哈希（十六进制）
    pub hash: String,
    /// 内容字节数
    pub size: usize,
    /// 子类型标识（url / email / code / json / ...）
    pub subtype: String,
    /// 来源进程名（如 "Code.exe"）
    pub source_app: String,
    /// 来源窗口标题
    pub source_window: String,
    /// 来源应用可执行路径
    pub source_app_path: String,
    /// 代码语言（仅 subtype = "code" 时有值）
    pub language: Option<String>,
    /// 扩展元数据（图片宽高等），JSON 字符串
    pub metadata: serde_json::Value,
}

/// 剪贴板内容主类型
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum ContentType {
    Text,
    Html,
    Rtf,
    Image,
    Files,
    Csv,
}

impl ContentType {
    pub fn as_str(&self) -> &str {
        match self {
            Self::Text => "text",
            Self::Html => "html",
            Self::Rtf => "rtf",
            Self::Image => "image",
            Self::Files => "files",
            Self::Csv => "csv",
        }
    }
}
