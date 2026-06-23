use serde::{Deserialize, Serialize};
use base64::Engine;
use tauri::State;

use crate::commands::AppState;

// ─── 数据结构 ─────────────────────────────────────────────────────────────────

/// 图片元数据（返回给前端）
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImageData {
    /// 原图绝对路径
    pub original_path: String,
    /// 缩略图绝对路径
    pub thumbnail_path: Option<String>,
    /// 缩略图 base64 data URL（直接可用于 <img> src）
    pub thumbnail_data_url: Option<String>,
    /// 宽度（px）
    pub width: u32,
    /// 高度（px）
    pub height: u32,
    /// 格式（png / jpg / webp / bmp 等）
    pub format: String,
    /// 文件大小（字节）
    pub size: u64,
}

/// metadata JSON 中的图片信息（数据库 metadata 字段）
#[derive(Debug, Deserialize)]
struct ImageMetadataJson {
    width: Option<u32>,
    height: Option<u32>,
    format: Option<String>,
    size: Option<u64>,
    /// 缩略图相对路径，如 "thumbnails/{hash}_thumb.webp"
    thumbnail: Option<String>,
}

// ─── 命令 ──────────────────────────────────────────────────────────────────────

/// 获取图片条目的详细数据
#[tauri::command]
pub async fn get_image_data(
    state: State<'_, AppState>,
    id: String,
) -> Result<ImageData, String> {
    let item = state
        .db
        .get_item_by_id(&id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("条目 {} 不存在", id))?;

    if item.item_type != "image" {
        return Err("该条目不是图片类型".to_string());
    }

    let images_dir = crate::db::Database::images_dir();

    // 从 metadata JSON 解析图片信息（含缩略图相对路径）
    let meta: ImageMetadataJson = serde_json::from_str(&item.metadata).unwrap_or(ImageMetadataJson {
        width: None,
        height: None,
        format: None,
        size: None,
        thumbnail: None,
    });

    // 原图路径：直接使用 item.content（它存储的是基于 hash 的正确绝对路径）
    let original_path = std::path::PathBuf::from(&item.content);
    if !original_path.exists() {
        return Err(format!("原图文件不存在: {}", original_path.display()));
    }

    // 缩略图路径：从 metadata 中读取 thumbnail 相对路径 + images_dir
    let thumbnail_path = meta.thumbnail.as_ref().and_then(|rel| {
        let abs = images_dir.join(rel);
        if abs.exists() {
            Some(abs.to_string_lossy().to_string())
        } else {
            None
        }
    });

    // 缩略图数据：读取文件并编码为 base64 data URL
    let thumbnail_data_url = thumbnail_path.as_ref().and_then(|path| {
        std::fs::read(path).ok().map(|bytes| {
            let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
            format!("data:image/webp;base64,{}", b64)
        })
    });

    // 如果 metadata 中没有宽高，尝试从文件读取
    let (width, height, format) = if meta.width.is_some() && meta.height.is_some() {
        (
            meta.width.unwrap(),
            meta.height.unwrap(),
            meta.format.unwrap_or_else(|| "png".to_string()),
        )
    } else {
        // 从文件读取元数据
        match read_image_dimensions(&original_path) {
            Some((w, h, fmt)) => (w, h, fmt),
            None => (0, 0, "unknown".to_string()),
        }
    };

    let size = meta.size.unwrap_or_else(|| {
        std::fs::metadata(&original_path)
            .map(|m| m.len())
            .unwrap_or(item.size as u64)
    });

    Ok(ImageData {
        original_path: original_path.to_string_lossy().to_string(),
        thumbnail_path,
        thumbnail_data_url,
        width,
        height,
        format,
        size,
    })
}

/// 图片格式转换
///
/// 支持目标格式：png / jpg / webp / bmp
/// 转换后的文件保存到临时目录，返回新文件路径
#[tauri::command]
pub async fn convert_image(
    state: State<'_, AppState>,
    id: String,
    target_format: String,
) -> Result<String, String> {
    let item = state
        .db
        .get_item_by_id(&id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("条目 {} 不存在", id))?;

    if item.item_type != "image" {
        return Err("该条目不是图片类型".to_string());
    }

    // 原图路径：直接使用 item.content（它存储的是基于 hash 的正确绝对路径）
    let original_path = std::path::PathBuf::from(&item.content);
    if !original_path.exists() {
        return Err(format!("原图文件不存在: {}", original_path.display()));
    }

    // 解码原图
    let img = image::open(&original_path).map_err(|e| format!("解码图片失败: {}", e))?;

    // 确定目标格式
    let output_format = match target_format.to_lowercase().as_str() {
        "png" => image::ImageFormat::Png,
        "jpg" | "jpeg" => image::ImageFormat::Jpeg,
        "webp" => image::ImageFormat::WebP,
        "bmp" => image::ImageFormat::Bmp,
        _ => return Err(format!("不支持的目标格式: {}", target_format)),
    };

    // 输出到临时目录
    let temp_dir = std::env::temp_dir().join("cvl-convert");
    std::fs::create_dir_all(&temp_dir).map_err(|e| format!("创建临时目录失败: {}", e))?;

    let ext = match target_format.to_lowercase().as_str() {
        "jpg" | "jpeg" => "jpg",
        "webp" => "webp",
        "bmp" => "bmp",
        _ => "png",
    };
    let output_path = temp_dir.join(format!("{}_converted.{}", id, ext));

    img.save_with_format(&output_path, output_format)
        .map_err(|e| format!("保存转换图片失败: {}", e))?;

    Ok(output_path.to_string_lossy().to_string())
}

// ─── 内部工具 ─────────────────────────────────────────────────────────────────

/// 从文件读取图片宽高和格式
fn read_image_dimensions(path: &std::path::Path) -> Option<(u32, u32, String)> {
    let reader = image::ImageReader::open(path).ok()?.with_guessed_format().ok()?;
    let format = reader.format().map(|f| format!("{:?}", f).to_lowercase());
    let img = reader.decode().ok()?;
    Some((
        img.width(),
        img.height(),
        format.unwrap_or_else(|| "unknown".to_string()),
    ))
}

// ─── 图片文件读取 ───────────────────────────────────────────────────────────────

/// 读取图片文件并返回 base64 data URL，供前端直接用作 <img> src
#[tauri::command]
pub async fn read_image_file(path: String) -> Result<String, String> {
    let bytes = std::fs::read(&path).map_err(|e| format!("读取文件失败: {}", e))?;
    let mime = if path.ends_with(".png") {
        "image/png"
    } else if path.ends_with(".jpg") || path.ends_with(".jpeg") {
        "image/jpeg"
    } else if path.ends_with(".webp") {
        "image/webp"
    } else if path.ends_with(".gif") {
        "image/gif"
    } else {
        "image/png"
    };
    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Ok(format!("data:{};base64,{}", mime, b64))
}
