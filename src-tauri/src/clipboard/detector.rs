use super::types::ContentType;

/// 检测剪贴板内容子类型
/// 返回 (subtype, language)
/// subtype: url/email/ip/filepath/command/sql/json/xml/markdown/hexcolor/regex/code/csv/screenshot/image/files/text
/// language: 仅 code 子类型时有值
pub fn detect_subtype(content: &str, content_type: &ContentType) -> (String, Option<String>) {
    // 非文本类型直接返回
    match content_type {
        ContentType::Image => {
            // 截图判断在 monitor 中通过 metadata 完成，这里默认 image
            return ("image".to_string(), None);
        }
        ContentType::Files => {
            return ("files".to_string(), None);
        }
        ContentType::Csv => {
            return ("csv".to_string(), None);
        }
        _ => {}
    }

    let trimmed = content.trim();

    // 1. URL
    if is_url(trimmed) {
        return ("url".to_string(), None);
    }

    // 2. 邮箱
    if is_email(trimmed) {
        return ("email".to_string(), None);
    }

    // 3. IP 地址
    if is_ip_address(trimmed) {
        return ("ip".to_string(), None);
    }

    // 4. 文件路径
    if is_file_path(trimmed) {
        return ("filepath".to_string(), None);
    }

    // 5. 命令行
    if is_command_line(trimmed) {
        return ("command".to_string(), None);
    }

    // 6. SQL
    if is_sql(trimmed) {
        return ("sql".to_string(), None);
    }

    // 7. JSON
    if is_json(trimmed) {
        return ("json".to_string(), None);
    }

    // 8. XML/HTML
    if is_xml_or_html(trimmed) {
        return ("xml".to_string(), None);
    }

    // 9. Markdown
    if is_markdown(trimmed) {
        return ("markdown".to_string(), None);
    }

    // 10. Hex 色值
    if is_hex_color(trimmed) {
        return ("hexcolor".to_string(), None);
    }

    // 11. 正则表达式
    if is_regex(trimmed) {
        return ("regex".to_string(), None);
    }

    // 12. 代码（通用）
    if let Some(lang) = detect_code(trimmed) {
        return ("code".to_string(), Some(lang));
    }

    // 13. CSV（Tab/逗号分隔，行字段数一致，至少 3 行）
    if is_csv(trimmed) {
        return ("csv".to_string(), None);
    }

    // 默认：纯文本
    ("text".to_string(), None)
}

// ─── 辅助判断函数 ────────────────────────────────────────────────────────────

fn is_url(s: &str) -> bool {
    // 单行，以 http:/https:/ftp: 开头，并有足够长度
    let first_line = s.lines().next().unwrap_or("").trim();
    (first_line.starts_with("https://")
        || first_line.starts_with("http://")
        || first_line.starts_with("ftp://"))
        && first_line.len() >= 12
        && !first_line.contains('\n')
        && !first_line.contains(' ')
}

fn is_email(s: &str) -> bool {
    // 简化 RFC 5322：单行、含 @ 且前后有合法字符
    let s = s.trim();
    if s.contains('\n') || s.contains(' ') {
        return false;
    }
    let at_pos = match s.find('@') {
        Some(p) => p,
        None => return false,
    };
    if at_pos == 0 || at_pos == s.len() - 1 {
        return false;
    }
    let local = &s[..at_pos];
    let domain = &s[at_pos + 1..];
    // local 部分不含非法字符
    !local.is_empty()
        && !domain.is_empty()
        && domain.contains('.')
        && domain.chars().all(|c| c.is_alphanumeric() || c == '.' || c == '-')
        && local
            .chars()
            .all(|c| c.is_alphanumeric() || "._+-".contains(c))
}

fn is_ip_address(s: &str) -> bool {
    let s = s.trim();
    if s.contains('\n') {
        return false;
    }
    // IPv4
    if is_ipv4(s) {
        return true;
    }
    // IPv4:port
    if let Some(colon) = s.rfind(':') {
        if is_ipv4(&s[..colon]) {
            return true;
        }
    }
    // IPv6：含多个 ':'
    if s.contains(':') && s.chars().filter(|&c| c == ':').count() >= 2 {
        let ipv6_part = s.trim_start_matches('[').trim_end_matches(']');
        let ipv6_part = if let Some(p) = ipv6_part.rfind("]:") {
            &ipv6_part[..p]
        } else {
            ipv6_part
        };
        return ipv6_part
            .chars()
            .all(|c| c.is_ascii_hexdigit() || c == ':');
    }
    false
}

fn is_ipv4(s: &str) -> bool {
    let parts: Vec<&str> = s.split('.').collect();
    if parts.len() != 4 {
        return false;
    }
    parts.iter().all(|p| {
        p.parse::<u16>()
            .map(|v| v <= 255 && !p.is_empty())
            .unwrap_or(false)
    })
}

fn is_file_path(s: &str) -> bool {
    let first_line = s.lines().next().unwrap_or("").trim();
    // Windows 绝对路径：C:\ 或 C:/
    if first_line.len() >= 3 {
        let chars: Vec<char> = first_line.chars().collect();
        if chars[0].is_ascii_alphabetic() && chars[1] == ':' && (chars[2] == '\\' || chars[2] == '/') {
            return true;
        }
    }
    // UNC 路径：\\server\share
    if first_line.starts_with("\\\\") {
        return true;
    }
    // POSIX 绝对路径：以 / 开头
    if first_line.starts_with('/') && first_line.len() > 1 {
        return true;
    }
    false
}

fn is_command_line(s: &str) -> bool {
    let first_line = s.lines().next().unwrap_or("").trim();
    // 以 "> ", "$ ", "# " 开头
    if first_line.starts_with("> ")
        || first_line.starts_with("$ ")
        || first_line.starts_with("# ")
        || first_line.starts_with("PS ")
        || first_line.starts_with("C:\\>")
    {
        return true;
    }
    // 含 --flag 模式
    if s.contains(" --") || s.starts_with("--") {
        // 需要至少有一个 --word 形式
        for word in s.split_whitespace() {
            if word.starts_with("--") && word.len() > 2 {
                return true;
            }
        }
    }
    false
}

fn is_sql(s: &str) -> bool {
    let upper = s.to_uppercase();
    let keywords = [
        "SELECT ", "INSERT INTO", "UPDATE ", "DELETE FROM", "CREATE TABLE",
        "DROP TABLE", "ALTER TABLE", "CREATE INDEX", "WHERE ", "FROM ",
    ];
    // 至少含 2 个 SQL 关键字，或含强烈特征词
    let count = keywords.iter().filter(|&&kw| upper.contains(kw)).count();
    count >= 2 || upper.contains("SELECT ") && upper.contains("FROM ")
}

fn is_json(s: &str) -> bool {
    let s = s.trim();
    if (s.starts_with('{') && s.ends_with('}')) || (s.starts_with('[') && s.ends_with(']')) {
        return serde_json::from_str::<serde_json::Value>(s).is_ok();
    }
    false
}

fn is_xml_or_html(s: &str) -> bool {
    let s = s.trim();
    if s.starts_with("<?xml") || s.starts_with("<!DOCTYPE") {
        return true;
    }
    // 含闭合标签结构：<tag>...</tag>
    if s.contains("</") && s.contains('>') {
        return true;
    }
    false
}

fn is_markdown(s: &str) -> bool {
    let mut score = 0u32;
    // ATX 标题
    if s.lines().any(|l| l.starts_with("# ") || l.starts_with("## ")) {
        score += 2;
    }
    // 粗体/斜体
    if s.contains("**") || s.contains("__") {
        score += 1;
    }
    // 链接/图片
    if s.contains("](") {
        score += 2;
    }
    // 代码块
    if s.contains("```") {
        score += 2;
    }
    // 列表
    if s.lines().any(|l| l.starts_with("- ") || l.starts_with("* ") || l.starts_with("+ ")) {
        score += 1;
    }
    // 引用
    if s.lines().any(|l| l.starts_with("> ")) {
        score += 1;
    }
    // 水平线
    if s.lines().any(|l| l == "---" || l == "***" || l == "___") {
        score += 1;
    }
    score >= 2
}

fn is_hex_color(s: &str) -> bool {
    let s = s.trim();
    if !s.starts_with('#') {
        return false;
    }
    let hex = &s[1..];
    // 3, 4, 6, 8 位十六进制
    matches!(hex.len(), 3 | 4 | 6 | 8)
        && hex.chars().all(|c| c.is_ascii_hexdigit())
        && (s.len() == hex.len() + 1) // 确保是单独的色值
}

fn is_regex(s: &str) -> bool {
    let s = s.trim();
    // 以 / 开头，最后有 / 加可选标志
    if !s.starts_with('/') || s.len() < 3 {
        return false;
    }
    // 找最后一个 /
    let rest = &s[1..];
    if let Some(end) = rest.rfind('/') {
        if end == 0 {
            return false; // 空正则 //
        }
        let flags = &rest[end + 1..];
        // 标志只能是 i, g, m, s, u, y, d
        if flags.chars().all(|c| "igmsuy".contains(c)) {
            let pattern = &rest[..end];
            // 简单验证：不包含未配对的括号
            let mut depth = 0i32;
            let mut valid = true;
            let mut chars = pattern.chars().peekable();
            while let Some(c) = chars.next() {
                match c {
                    '\\' => { chars.next(); } // 跳过转义
                    '(' => depth += 1,
                    ')' => {
                        depth -= 1;
                        if depth < 0 { valid = false; break; }
                    }
                    _ => {}
                }
            }
            return valid && depth == 0 && !pattern.is_empty();
        }
    }
    false
}

fn detect_code(s: &str) -> Option<String> {
    let lower = s.to_lowercase();

    // 基本代码特征检测
    let has_braces = s.contains('{') && s.contains('}');
    let has_indent = s.lines().any(|l| l.starts_with("    ") || l.starts_with('\t'));
    let _has_semicolons = s.chars().filter(|&c| c == ';').count() >= 2;

    let code_keywords = [
        "function", "const ", "let ", "var ", "import ", "export ",
        "class ", "return ", "if (", "if(", "for (", "for(",
        "def ", "fn ", "pub ", "async ", "await ",
    ];
    let keyword_count = code_keywords
        .iter()
        .filter(|&&kw| lower.contains(kw))
        .count();

    let is_code = (has_braces && keyword_count >= 1)
        || (has_indent && keyword_count >= 2)
        || keyword_count >= 3;

    if !is_code {
        return None;
    }

    // 语言识别
    let lang = detect_language(s, &lower);
    Some(lang)
}

fn detect_language(s: &str, lower: &str) -> String {
    // Rust：fn + let + ->
    if (lower.contains("fn ") || lower.contains("pub fn"))
        && lower.contains("let ")
        && (s.contains("->") || lower.contains("impl ") || lower.contains("use "))
    {
        return "rust".to_string();
    }

    // Go：func + :=
    if lower.contains("func ") && (s.contains(":=") || lower.contains("package ")) {
        return "go".to_string();
    }

    // Python：def + import（无分号）
    if lower.contains("def ") && lower.contains("import ") && !s.contains(';') {
        return "python".to_string();
    }
    if lower.contains("def ") && lower.contains("self") && !s.contains(';') {
        return "python".to_string();
    }

    // TypeScript：interface/type/as + const/let
    if (lower.contains("interface ") || lower.contains(": string") || lower.contains(": number"))
        && (lower.contains("const ") || lower.contains("let "))
    {
        return "typescript".to_string();
    }

    // JavaScript：function/const/let/var（无类型注解）
    if lower.contains("function") && (lower.contains("const ") || lower.contains("var ") || lower.contains("let ")) {
        return "javascript".to_string();
    }

    // Java/Kotlin：public class + ;
    if lower.contains("public class") || lower.contains("public static void main") {
        return "java".to_string();
    }
    if lower.contains("fun ") && lower.contains("val ") {
        return "kotlin".to_string();
    }

    // C/C++
    if (lower.contains("#include") || lower.contains("int main("))
        && (s.contains("->") || s.contains("::") || lower.contains("void "))
    {
        if s.contains("::") || lower.contains("std::") || lower.contains("cout") {
            return "cpp".to_string();
        }
        return "c".to_string();
    }

    // C#
    if lower.contains("using system") || (lower.contains("namespace ") && s.contains(';')) {
        return "csharp".to_string();
    }

    // Ruby
    if lower.contains("def ") && lower.contains("end") && !s.contains('{') {
        return "ruby".to_string();
    }

    // PHP
    if s.contains("<?php") || (s.contains("$") && lower.contains("function")) {
        return "php".to_string();
    }

    // Shell/Bash
    if s.starts_with("#!/bin/bash") || s.starts_with("#!/bin/sh") || lower.contains("echo ") {
        return "shell".to_string();
    }

    // CSS/SCSS
    if s.contains('{') && (s.contains(':') && s.contains(';'))
        && (lower.contains("color") || lower.contains("margin") || lower.contains("padding") || lower.contains("display"))
    {
        if lower.contains("$") || lower.contains("@mixin") || lower.contains("@include") {
            return "scss".to_string();
        }
        return "css".to_string();
    }

    "unknown".to_string()
}

fn is_csv(s: &str) -> bool {
    let lines: Vec<&str> = s.lines().filter(|l| !l.trim().is_empty()).collect();
    if lines.len() < 3 {
        return false;
    }

    // 尝试 Tab 分隔
    let tab_counts: Vec<usize> = lines.iter().map(|l| l.split('\t').count()).collect();
    if tab_counts[0] > 1 && tab_counts.iter().all(|&c| c == tab_counts[0]) {
        return true;
    }

    // 尝试逗号分隔
    let comma_counts: Vec<usize> = lines.iter().map(|l| l.split(',').count()).collect();
    if comma_counts[0] > 1 && comma_counts.iter().all(|&c| c == comma_counts[0]) {
        return true;
    }

    false
}
