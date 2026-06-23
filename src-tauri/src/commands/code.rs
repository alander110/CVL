use serde::{Deserialize, Serialize};

use crate::clipboard::detector;

#[derive(Debug, Serialize, Deserialize)]
pub struct FormatResult {
    pub formatted: String,
    pub success: bool,
    pub error: Option<String>,
}

/// 格式化代码：支持 json / xml / sql
#[tauri::command]
pub async fn format_code(content: String, language: String) -> Result<FormatResult, String> {
    match language.as_str() {
        "json" => {
            match serde_json::from_str::<serde_json::Value>(&content) {
                Ok(v) => Ok(FormatResult {
                    formatted: serde_json::to_string_pretty(&v).unwrap_or(content),
                    success: true,
                    error: None,
                }),
                Err(e) => Ok(FormatResult {
                    formatted: content,
                    success: false,
                    error: Some(format!("JSON 解析失败：{}", e)),
                }),
            }
        }
        "xml" => Ok(format_xml(&content)),
        "sql" => Ok(format_sql(&content)),
        _ => Ok(FormatResult {
            formatted: content,
            success: false,
            error: Some("不支持该语言的格式化（仅支持 JSON / XML / SQL）".to_string()),
        }),
    }
}

/// 检测代码语言，复用 clipboard/detector.rs 逻辑
#[tauri::command]
pub async fn detect_language(content: String) -> Result<String, String> {
    use crate::clipboard::types::ContentType;
    let (subtype, language) = detector::detect_subtype(&content, &ContentType::Text);

    // code 子类型时返回具体语言；其他子类型也尝试返回有意义的语言标识
    if let Some(lang) = language {
        return Ok(lang);
    }

    // 将 subtype 映射为前端语言标识
    let lang = match subtype.as_str() {
        "json" => "json",
        "xml" => "xml",
        "sql" => "sql",
        "markdown" => "markdown",
        _ => "",
    };
    Ok(lang.to_string())
}

// ─── XML 格式化 ────────────────────────────────────────────────────────────────

fn format_xml(content: &str) -> FormatResult {
    let mut result = String::with_capacity(content.len() * 2);
    let mut indent_level: i32 = 0;
    const INDENT: &str = "  ";

    // 按 '<' 切分 token，重新组装
    let mut chars = content.chars().peekable();
    let mut text_buf = String::new();

    while chars.peek().is_some() {
        // 收集 '<' 之前的文本节点
        text_buf.clear();
        while let Some(&c) = chars.peek() {
            if c == '<' {
                break;
            }
            text_buf.push(c);
            chars.next();
        }
        let trimmed_text = text_buf.trim();
        if !trimmed_text.is_empty() {
            result.push_str(&INDENT.repeat(indent_level.max(0) as usize));
            result.push_str(trimmed_text);
            result.push('\n');
        }

        // 收集 '<' ... '>' 标签
        if chars.peek() == Some(&'<') {
            let mut tag = String::new();
            for c in chars.by_ref() {
                tag.push(c);
                if c == '>' {
                    break;
                }
            }

            let tag_inner = tag.trim_start_matches('<').trim_end_matches('>');

            // 判断标签类型
            let is_close = tag_inner.starts_with('/');
            let is_self_close = tag_inner.ends_with('/');
            let is_declaration = tag_inner.starts_with('?') || tag_inner.starts_with('!');

            if is_close {
                indent_level -= 1;
                if indent_level < 0 {
                    indent_level = 0;
                }
            }

            result.push_str(&INDENT.repeat(indent_level as usize));
            result.push_str(&tag);
            result.push('\n');

            if !is_close && !is_self_close && !is_declaration {
                indent_level += 1;
            }
        }
    }

    // 移除末尾多余空行
    let formatted = result.trim_end().to_string();

    FormatResult {
        formatted,
        success: true,
        error: None,
    }
}

// ─── SQL 格式化 ────────────────────────────────────────────────────────────────

fn format_sql(content: &str) -> FormatResult {
    // 需要在其前换行的关键字（按长度降序避免子串匹配问题）
    let break_before: &[&str] = &[
        "ORDER BY",
        "GROUP BY",
        "HAVING",
        "LEFT JOIN",
        "RIGHT JOIN",
        "INNER JOIN",
        "OUTER JOIN",
        "CROSS JOIN",
        "FULL JOIN",
        "JOIN",
        "WHERE",
        "FROM",
        "SET",
        "VALUES",
        "INSERT INTO",
        "UPDATE",
        "DELETE FROM",
        "SELECT",
        "UNION ALL",
        "UNION",
        "AND",
        "OR",
        "ON",
        "LIMIT",
        "OFFSET",
    ];

    // 先把内容按空白规范化
    let normalized: String = content
        .lines()
        .map(|l| l.trim())
        .filter(|l| !l.is_empty())
        .collect::<Vec<_>>()
        .join(" ");

    // 关键字大写（逐词处理）
    let upper = normalize_keywords(&normalized);

    // 按关键字插入换行
    let mut result = upper.clone();
    for &kw in break_before {
        // 精确匹配整个关键字（前后为空格或字符串边界）
        let pattern = format!(" {} ", kw);
        let replacement = format!("\n{} ", kw);
        result = result.replace(&pattern, &replacement);
    }

    // 处理缩进：SELECT/FROM/WHERE 等保持顶层，AND/OR/ON 缩进一级
    let indented = result
        .lines()
        .map(|line| {
            let trimmed = line.trim();
            if trimmed.starts_with("AND ")
                || trimmed.starts_with("OR ")
                || trimmed.starts_with("ON ")
            {
                format!("  {}", trimmed)
            } else {
                trimmed.to_string()
            }
        })
        .collect::<Vec<_>>()
        .join("\n");

    FormatResult {
        formatted: indented,
        success: true,
        error: None,
    }
}

/// 将 SQL 语句中的关键字转为大写
fn normalize_keywords(s: &str) -> String {
    let keywords = [
        "select", "from", "where", "and", "or", "not", "in", "is", "null",
        "like", "between", "join", "inner", "left", "right", "outer", "cross",
        "full", "on", "order", "by", "group", "having", "limit", "offset",
        "insert", "into", "values", "update", "set", "delete", "union", "all",
        "distinct", "as", "case", "when", "then", "else", "end", "exists",
        "count", "sum", "avg", "min", "max", "coalesce", "ifnull", "isnull",
        "create", "table", "drop", "alter", "index", "primary", "key",
        "foreign", "references", "unique", "default", "not", "null",
        "constraint",
    ];

    // 按词边界逐词处理（简单空格拆分，保留原始分隔符结构不变）
    let mut result = String::with_capacity(s.len());
    for word in s.split_inclusive(|c: char| c == ' ' || c == ',' || c == '(' || c == ')' || c == '\n') {
        let trimmed = word.trim_end_matches(|c: char| c == ' ' || c == ',' || c == '(' || c == ')');
        let suffix = &word[trimmed.len()..];
        let lower = trimmed.to_lowercase();
        if keywords.contains(&lower.as_str()) {
            result.push_str(&trimmed.to_uppercase());
        } else {
            result.push_str(trimmed);
        }
        result.push_str(suffix);
    }
    result
}
