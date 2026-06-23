pub mod batch;
pub mod code;
pub mod diff;
pub mod drag;
pub mod image;
pub mod settings;
pub mod tags;

use std::sync::Arc;
use tauri::State;

use crate::clipboard::ClipboardMonitor;
use crate::db::Database;
use crate::models::*;

// ─── 应用状态 ─────────────────────────────────────────────────────────────────

pub struct AppState {
    pub db: Database,
    pub monitor: Arc<ClipboardMonitor>,
}

// Database 内部使用 Mutex<Connection>，ClipboardMonitor 内部用 Arc<AtomicBool>
// 两者均满足 Send + Sync
unsafe impl Send for AppState {}
unsafe impl Sync for AppState {}

// ─── 剪贴板条目 CRUD ──────────────────────────────────────────────────────────

#[tauri::command]
pub async fn get_items(
    state: State<'_, AppState>,
    params: GetItemsParams,
) -> Result<GetItemsResult, String> {
    state.db.get_items(&params).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_item(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.soft_delete_item(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn permanent_delete_item(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state
        .db
        .permanent_delete_item(&id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn toggle_favorite(state: State<'_, AppState>, id: String) -> Result<bool, String> {
    state.db.toggle_favorite(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn toggle_pin(state: State<'_, AppState>, id: String) -> Result<bool, String> {
    state.db.toggle_pin(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn search_items(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<ClipItem>, String> {
    state
        .db
        .search_items(&query, 500)
        .map_err(|e| e.to_string())
}

// ─── 复制回剪贴板 ─────────────────────────────────────────────────────────────

/// 将指定条目写回系统剪贴板，同时标记内部复制防止重复捕获
#[tauri::command]
pub async fn copy_to_clipboard(state: State<'_, AppState>, id: String) -> Result<(), String> {
    // 1. 从数据库获取条目
    let item = state
        .db
        .get_item_by_id(&id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("条目 {} 不存在", id))?;

    // 2. 标记内部复制（800ms 防抖，防止监控器重新捕获）
    state.monitor.set_internal_copy();

    // 3. 写入系统剪贴板（仅 Windows）
    #[cfg(target_os = "windows")]
    {
        if item.item_type == "image" {
            write_image_to_clipboard_windows(&item.content)?;
        } else {
            write_to_clipboard_windows(&item.content_plain)?;
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = &item;
        return Err("当前平台不支持写入剪贴板".to_string());
    }

    // 4. 更新 copy_count 和 last_used_at
    state
        .db
        .update_item_copy_count(&id)
        .map_err(|e| e.to_string())?;

    Ok(())
}

/// 使用 Windows API 将文本写入剪贴板
#[cfg(target_os = "windows")]
fn write_to_clipboard_windows(text: &str) -> Result<(), String> {
    use windows_sys::Win32::Foundation::FALSE;
    use windows_sys::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
    };
    use windows_sys::Win32::System::Memory::{
        GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE,
    };

    const CF_UNICODETEXT: u32 = 13;

    // UTF-16LE 编码（Windows Unicode 格式），末尾含 null
    let utf16: Vec<u16> = text.encode_utf16().chain(std::iter::once(0u16)).collect();
    let byte_size = utf16.len() * std::mem::size_of::<u16>();

    unsafe {
        // 分配全局内存
        let hmem = GlobalAlloc(GMEM_MOVEABLE, byte_size);
        if hmem.is_null() {
            return Err("GlobalAlloc 失败".to_string());
        }

        // 写入数据
        let ptr = GlobalLock(hmem) as *mut u16;
        if ptr.is_null() {
            return Err("GlobalLock 失败".to_string());
        }
        std::ptr::copy_nonoverlapping(utf16.as_ptr(), ptr, utf16.len());
        GlobalUnlock(hmem);

        // 打开剪贴板（hwnd = null 表示使用当前线程）
        if OpenClipboard(std::ptr::null_mut()) == FALSE {
            return Err("OpenClipboard 失败".to_string());
        }

        // 清空并设置数据
        EmptyClipboard();
        let result = SetClipboardData(CF_UNICODETEXT, hmem);
        CloseClipboard();

        if result.is_null() {
            Err("SetClipboardData 失败".to_string())
        } else {
            Ok(())
        }
    }
}

/// 使用 Windows API 将图片文件写入剪贴板（CF_DIBV5）
#[cfg(target_os = "windows")]
fn write_image_to_clipboard_windows(image_path: &str) -> Result<(), String> {
    use windows_sys::Win32::{
        Foundation::FALSE,
        System::DataExchange::{CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData},
        System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE},
        Graphics::Gdi::{BITMAPV5HEADER, BI_RGB},
    };

    // 解码图片
    let mut reader = ::image::ImageReader::open(image_path)
        .map_err(|e| format!("打开图片失败: {}", e))?;
    reader = reader.with_guessed_format()
        .map_err(|e| format!("识别图片格式失败: {}", e))?;
    let img = reader.decode()
        .map_err(|e| format!("解码图片失败: {}", e))?;
    let rgba = img.to_rgba8();
    let w = rgba.width();
    let h = rgba.height();

    // 计算 DIB 数据大小（每行 DWORD 对齐，32bpp）
    let stride = ((w * 32 + 31) / 32) * 4;
    let header_size = std::mem::size_of::<BITMAPV5HEADER>();
    let pixel_size = (stride * h) as usize;
    let total_size = header_size + pixel_size;

    unsafe {
        let hmem = GlobalAlloc(GMEM_MOVEABLE, total_size);
        if hmem.is_null() {
            return Err("GlobalAlloc 失败".to_string());
        }

        let ptr = GlobalLock(hmem) as *mut u8;
        if ptr.is_null() {
            GlobalUnlock(hmem);
            return Err("GlobalLock 失败".to_string());
        }

        // 写入 BITMAPV5HEADER
        let header = ptr as *mut BITMAPV5HEADER;
        *header = std::mem::zeroed();
        (*header).bV5Size = header_size as u32;
        (*header).bV5Width = w as i32;
        (*header).bV5Height = h as i32; // 正数 = 自底向上
        (*header).bV5Planes = 1;
        (*header).bV5BitCount = 32;
        (*header).bV5Compression = BI_RGB;
        (*header).bV5SizeImage = pixel_size as u32;

        // 写入像素数据（自底向上 BGRA）
        let pixel_ptr = ptr.add(header_size);
        for y in 0..h {
            for x in 0..w {
                let src = rgba.get_pixel(x, h - 1 - y); // 自底向上
                let dst = pixel_ptr.add((y * stride + x * 4) as usize);
                *dst = src[2];  // B
                *dst.add(1) = src[1]; // G
                *dst.add(2) = src[0]; // R
                *dst.add(3) = src[3]; // A
            }
        }

        GlobalUnlock(hmem);

        if OpenClipboard(std::ptr::null_mut()) == FALSE {
            return Err("OpenClipboard 失败".to_string());
        }
        EmptyClipboard();
        // CF_DIBV5 = 17
        let result = SetClipboardData(17, hmem);
        CloseClipboard();

        if result.is_null() {
            Err("SetClipboardData(CF_DIBV5) 失败".to_string())
        } else {
            Ok(())
        }
    }
}

// ─── 统计与历史 ───────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn get_stats(state: State<'_, AppState>) -> Result<DbStats, String> {
    state.db.get_stats().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn clear_history(state: State<'_, AppState>) -> Result<u64, String> {
    state.db.clear_history().map_err(|e| e.to_string())
}

// ─── 监控控制 ─────────────────────────────────────────────────────────────────

/// 切换监控暂停/恢复状态，返回操作后的新状态（true = 已暂停）
#[tauri::command]
pub async fn toggle_pause(state: State<'_, AppState>) -> Result<bool, String> {
    let was_paused = state.monitor.is_paused();
    if was_paused {
        state.monitor.resume();
    } else {
        state.monitor.pause();
    }
    Ok(!was_paused)
}

// ─── 设置 ─────────────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn get_settings(
    state: State<'_, AppState>,
) -> Result<Vec<(String, String)>, String> {
    state.db.get_all_settings().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn update_setting(
    state: State<'_, AppState>,
    key: String,
    value: String,
) -> Result<(), String> {
    state
        .db
        .set_setting(&key, &value)
        .map_err(|e| e.to_string())
}
