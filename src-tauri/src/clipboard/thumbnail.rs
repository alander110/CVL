use image::{DynamicImage, ImageFormat};
use std::io::Cursor;
use std::path::PathBuf;

/// 图片元数据
pub struct ImageMetadata {
    pub width: u32,
    pub height: u32,
    pub format: String,
    pub size: usize,
}

/// 从字节数据解码图片，返回 DynamicImage
fn decode_image(image_data: &[u8]) -> Result<DynamicImage, Box<dyn std::error::Error>> {
    let cursor = Cursor::new(image_data);
    let img = image::ImageReader::new(cursor)
        .with_guessed_format()?
        .decode()?;
    Ok(img)
}

/// 获取图片元数据（宽高、格式、大小）
pub fn get_image_metadata(image_data: &[u8]) -> Option<ImageMetadata> {
    let cursor = Cursor::new(image_data);
    let reader = image::ImageReader::new(cursor)
        .with_guessed_format()
        .ok()?;

    let format = reader.format().map(|f| format!("{:?}", f).to_lowercase());
    let img = reader.decode().ok()?;

    Some(ImageMetadata {
        width: img.width(),
        height: img.height(),
        format: format.unwrap_or_else(|| "unknown".to_string()),
        size: image_data.len(),
    })
}

/// 为图片生成 256×256 缩略图（WebP 格式）
/// 同时保存原图（PNG 格式）
/// 返回缩略图相对路径（相对于 images_dir）
pub fn generate_thumbnail(
    image_data: &[u8],
    item_id: &str,
    images_dir: &PathBuf,
) -> Result<String, Box<dyn std::error::Error>> {
    // 确保目录存在
    let thumbnails_dir = images_dir.join("thumbnails");
    let originals_dir = images_dir.join("originals");
    std::fs::create_dir_all(&thumbnails_dir)?;
    std::fs::create_dir_all(&originals_dir)?;

    // 解码图片
    let img = decode_image(image_data)?;

    // 保存原图为 PNG
    let original_path = originals_dir.join(format!("{}.png", item_id));
    img.save_with_format(&original_path, ImageFormat::Png)?;

    // 生成等比缩略图（最大 256×256）
    let thumb = img.thumbnail(256, 256);

    // 保存缩略图为 WebP
    let thumb_filename = format!("{}_thumb.webp", item_id);
    let thumb_path = thumbnails_dir.join(&thumb_filename);

    // image crate 保存 WebP
    thumb.save_with_format(&thumb_path, ImageFormat::WebP)?;

    // 返回相对路径（用于数据库存储）
    let rel_path = format!("thumbnails/{}", thumb_filename);
    Ok(rel_path)
}

/// 从 Windows DIB（设备无关位图）字节数据解码图片
/// DIB 格式：BITMAPINFOHEADER(40字节) + 调色板(可选) + 像素数据
/// 需要手动添加 BITMAPFILEHEADER(14字节) 才能被 image crate 识别
pub fn dib_to_png_bytes(dib_data: &[u8]) -> Result<Vec<u8>, Box<dyn std::error::Error>> {
    if dib_data.len() < 40 {
        return Err("DIB 数据太短".into());
    }

    // 读取 BITMAPINFOHEADER
    let header_size = u32::from_le_bytes(dib_data[0..4].try_into()?);
    let width = i32::from_le_bytes(dib_data[4..8].try_into()?);
    let height = i32::from_le_bytes(dib_data[8..12].try_into()?);
    let bit_count = u16::from_le_bytes(dib_data[14..16].try_into()?);
    let compression = u32::from_le_bytes(dib_data[16..20].try_into()?);
    let size_image = u32::from_le_bytes(dib_data[20..24].try_into()?);
    let clr_used = u32::from_le_bytes(dib_data[36..40].try_into()?);

    // 计算调色板大小
    let palette_size = if bit_count <= 8 {
        let colors = if clr_used > 0 {
            clr_used
        } else {
            1u32 << bit_count
        };
        colors * 4
    } else if compression == 3 {
        // BI_BITFIELDS：有 3 个掩码（每个 4 字节）
        12
    } else {
        0
    };

    // 像素数据偏移量
    let pixel_offset = 14u32 + header_size + palette_size;

    // 像素数据大小
    let pixel_data_size = if size_image > 0 {
        size_image
    } else {
        // 估算：每行字节数（4字节对齐）* 绝对高度
        let row_bytes = ((width.unsigned_abs() * bit_count as u32 + 31) / 32) * 4;
        row_bytes * height.unsigned_abs()
    };

    // 总文件大小
    let file_size = pixel_offset + pixel_data_size;

    // 构造 BITMAPFILEHEADER（14 字节）
    let mut bmp_data: Vec<u8> = Vec::with_capacity(file_size as usize);
    bmp_data.extend_from_slice(b"BM");                           // bfType
    bmp_data.extend_from_slice(&file_size.to_le_bytes());        // bfSize
    bmp_data.extend_from_slice(&[0u8; 4]);                       // bfReserved1+2
    bmp_data.extend_from_slice(&pixel_offset.to_le_bytes());     // bfOffBits

    // 追加 DIB 数据
    bmp_data.extend_from_slice(dib_data);

    // 用 image crate 解码 BMP
    let cursor = Cursor::new(&bmp_data);
    let img = image::ImageReader::with_format(cursor, ImageFormat::Bmp).decode()?;

    // 编码为 PNG
    let mut png_bytes: Vec<u8> = Vec::new();
    img.write_to(&mut Cursor::new(&mut png_bytes), ImageFormat::Png)?;

    Ok(png_bytes)
}
