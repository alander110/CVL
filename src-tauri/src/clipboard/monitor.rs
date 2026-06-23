use super::detector::detect_subtype;
use super::thumbnail::{dib_to_png_bytes, generate_thumbnail, get_image_metadata};
use super::types::{ClipboardContent, ContentType};
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};

// ─── Windows API 导入 ────────────────────────────────────────────────────────

#[cfg(target_os = "windows")]
use windows_sys::Win32::{
    Foundation::{
        CloseHandle, FALSE, HANDLE, HWND, LPARAM, LRESULT, WPARAM,
    },
    System::{
        DataExchange::{
            AddClipboardFormatListener, CloseClipboard, GetClipboardData,
            OpenClipboard, RemoveClipboardFormatListener, RegisterClipboardFormatW,
        },
        Memory::{GlobalLock, GlobalSize, GlobalUnlock},
        ProcessStatus::GetModuleFileNameExW,
        Threading::{OpenProcess, PROCESS_QUERY_INFORMATION, PROCESS_VM_READ},
    },
    UI::Shell::DragQueryFileW,
    UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DispatchMessageW, GetForegroundWindow,
        GetMessageW, GetSystemMetrics, GetWindowTextLengthW, GetWindowTextW,
        GetWindowThreadProcessId, PostMessageW, RegisterClassW,
        CS_HREDRAW, CS_VREDRAW, HWND_MESSAGE, MSG, SM_CXSCREEN, SM_CYSCREEN,
        WNDCLASSW, WM_CLIPBOARDUPDATE, WM_DESTROY, WM_USER, WS_OVERLAPPEDWINDOW,
    },
};

// WM_USER + 1：用于通知消息循环退出
#[cfg(target_os = "windows")]
const WM_STOP: u32 = WM_USER + 1;

// 剪贴板格式常量（windows-sys 0.59 中不从 DataExchange 导出）
#[cfg(target_os = "windows")]
const CF_UNICODETEXT: u32 = 13;
#[cfg(target_os = "windows")]
const CF_DIB: u32 = 8;
#[cfg(target_os = "windows")]
const CF_DIBV5: u32 = 17;
#[cfg(target_os = "windows")]
const CF_HDROP: u32 = 15;
// CF_HTML 格式注册名
#[cfg(target_os = "windows")]
const CF_HTML_NAME: &str = "HTML Format\0";
#[cfg(target_os = "windows")]
const CF_RTF_NAME: &str = "Rich Text Format\0";

/// 剪贴板监控器
pub struct ClipboardMonitor {
    /// 是否暂停
    is_paused: Arc<AtomicBool>,
    /// 是否运行中
    is_running: Arc<AtomicBool>,
    /// 上次内容哈希（用于去重）
    last_hash: Arc<Mutex<String>>,
    /// 上次捕获时间（毫秒时间戳，用于时序去重）
    last_capture_time: Arc<Mutex<i64>>,
    /// 内部复制标记（800ms 防抖）
    internal_copy_flag: Arc<AtomicBool>,
    /// 发送通道
    sender: mpsc::Sender<ClipboardContent>,
    /// 监控线程消息窗口句柄（用于发送停止消息）
    hwnd: Arc<Mutex<isize>>,
    /// 图片存储目录
    images_dir: PathBuf,
}

impl ClipboardMonitor {
    pub fn new(sender: mpsc::Sender<ClipboardContent>, images_dir: PathBuf) -> Self {
        ClipboardMonitor {
            is_paused: Arc::new(AtomicBool::new(false)),
            is_running: Arc::new(AtomicBool::new(false)),
            last_hash: Arc::new(Mutex::new(String::new())),
            last_capture_time: Arc::new(Mutex::new(0)),
            internal_copy_flag: Arc::new(AtomicBool::new(false)),
            sender,
            hwnd: Arc::new(Mutex::new(0)),
            images_dir,
        }
    }

    /// 启动监控线程
    pub fn start(&self) {
        if self.is_running.load(Ordering::SeqCst) {
            return;
        }
        self.is_running.store(true, Ordering::SeqCst);

        let is_paused = Arc::clone(&self.is_paused);
        let is_running = Arc::clone(&self.is_running);
        let last_hash = Arc::clone(&self.last_hash);
        let last_capture_time = Arc::clone(&self.last_capture_time);
        let internal_copy_flag = Arc::clone(&self.internal_copy_flag);
        let sender = self.sender.clone();
        let hwnd_shared = Arc::clone(&self.hwnd);
        let images_dir = self.images_dir.clone();

        std::thread::spawn(move || {
            #[cfg(target_os = "windows")]
            run_message_loop(
                is_paused,
                is_running,
                last_hash,
                last_capture_time,
                internal_copy_flag,
                sender,
                hwnd_shared,
                images_dir,
            );

            #[cfg(not(target_os = "windows"))]
            {
                log::warn!("剪贴板监控仅支持 Windows 平台");
                let _ = (is_paused, is_running, last_hash, last_capture_time,
                         internal_copy_flag, sender, hwnd_shared, images_dir);
            }
        });
    }

    /// 停止监控
    pub fn stop(&self) {
        self.is_running.store(false, Ordering::SeqCst);
        #[cfg(target_os = "windows")]
        {
            let hwnd = *self.hwnd.lock().unwrap();
            if hwnd != 0 {
                unsafe {
                    PostMessageW(hwnd as _, WM_STOP, 0, 0);
                }
            }
        }
    }

    /// 暂停捕获
    pub fn pause(&self) {
        self.is_paused.store(true, Ordering::SeqCst);
    }

    /// 恢复捕获
    pub fn resume(&self) {
        self.is_paused.store(false, Ordering::SeqCst);
    }

    /// 是否已暂停
    pub fn is_paused(&self) -> bool {
        self.is_paused.load(Ordering::SeqCst)
    }

    /// 是否运行中
    pub fn is_running(&self) -> bool {
        self.is_running.load(Ordering::SeqCst)
    }

    /// 标记内部复制（800ms 后自动清除）
    pub fn set_internal_copy(&self) {
        self.internal_copy_flag.store(true, Ordering::SeqCst);
        let flag = Arc::clone(&self.internal_copy_flag);
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(800));
            flag.store(false, Ordering::SeqCst);
        });
    }
}

// ─── Windows 消息循环实现 ───────────────────────────────────────────────────

#[cfg(target_os = "windows")]
fn run_message_loop(
    is_paused: Arc<AtomicBool>,
    is_running: Arc<AtomicBool>,
    last_hash: Arc<Mutex<String>>,
    last_capture_time: Arc<Mutex<i64>>,
    internal_copy_flag: Arc<AtomicBool>,
    sender: mpsc::Sender<ClipboardContent>,
    hwnd_shared: Arc<Mutex<isize>>,
    images_dir: PathBuf,
) {
    unsafe {
        // 注册窗口类
        let class_name: Vec<u16> = "CVL_ClipboardMonitor\0".encode_utf16().collect();
        let wnd_class = WNDCLASSW {
            style: CS_HREDRAW | CS_VREDRAW,
            lpfnWndProc: Some(wnd_proc),
            cbClsExtra: 0,
            cbWndExtra: 0,
            hInstance: std::ptr::null_mut(),
            hIcon: std::ptr::null_mut(),
            hCursor: std::ptr::null_mut(),
            hbrBackground: std::ptr::null_mut(),
            lpszMenuName: std::ptr::null(),
            lpszClassName: class_name.as_ptr(),
        };
        RegisterClassW(&wnd_class);

        // 创建隐藏消息窗口
        let window_name: Vec<u16> = "CVL_Monitor\0".encode_utf16().collect();
        let hwnd = CreateWindowExW(
            0,
            class_name.as_ptr(),
            window_name.as_ptr(),
            WS_OVERLAPPEDWINDOW,
            0, 0, 0, 0,
            HWND_MESSAGE,
            std::ptr::null_mut(), // hMenu
            std::ptr::null_mut(), // hInstance
            std::ptr::null(), // lpParam
        );

        if hwnd.is_null() {
            log::error!("创建消息窗口失败");
            is_running.store(false, Ordering::SeqCst);
            return;
        }

        // 保存 hwnd 供外部调用 stop()
        *hwnd_shared.lock().unwrap() = hwnd as isize;

        // 注册剪贴板变化监听
        if AddClipboardFormatListener(hwnd) == FALSE {
            log::error!("注册剪贴板监听失败");
        }

        log::info!("剪贴板监控已启动，hwnd={:?}", hwnd);

        // 消息循环
        let mut msg: MSG = std::mem::zeroed();
        loop {
            if !is_running.load(Ordering::SeqCst) {
                break;
            }

            let ret = GetMessageW(&mut msg, hwnd, 0, 0);
            if ret == 0 || ret == -1 {
                break;
            }

            if msg.message == WM_CLIPBOARDUPDATE {
                // 检查暂停状态
                if is_paused.load(Ordering::SeqCst) {
                    continue;
                }
                // 检查内部复制标记
                if internal_copy_flag.load(Ordering::SeqCst) {
                    log::debug!("内部复制，跳过");
                    continue;
                }

                // 读取剪贴板内容
                match read_clipboard(hwnd, &images_dir) {
                    Some(content) => {
                        // 去重检查
                        if should_skip(&content.hash, &last_hash, &last_capture_time) {
                            continue;
                        }
                        // 更新状态
                        *last_hash.lock().unwrap() = content.hash.clone();
                        *last_capture_time.lock().unwrap() =
                            chrono::Utc::now().timestamp_millis();
                        // 发送内容
                        if sender.send(content).is_err() {
                            log::warn!("剪贴板内容发送失败（接收端已关闭）");
                            break;
                        }
                    }
                    None => {
                        log::debug!("剪贴板内容为空或不支持的格式");
                    }
                }
            } else if msg.message == WM_STOP {
                break;
            } else if msg.message == WM_DESTROY {
                break;
            } else {
                DispatchMessageW(&msg);
            }
        }

        // 清理
        RemoveClipboardFormatListener(hwnd);
        *hwnd_shared.lock().unwrap() = 0;
        is_running.store(false, Ordering::SeqCst);
        log::info!("剪贴板监控已停止");
    }
}

/// 默认窗口过程
#[cfg(target_os = "windows")]
unsafe extern "system" fn wnd_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    DefWindowProcW(hwnd, msg, wparam, lparam)
}

// ─── 剪贴板读取 ─────────────────────────────────────────────────────────────

#[cfg(target_os = "windows")]
fn read_clipboard(hwnd: HWND, images_dir: &PathBuf) -> Option<ClipboardContent> {
    unsafe {
        // 获取来源应用信息（在 OpenClipboard 之前）
        let (source_app, source_window, source_app_path) = get_source_app_info();

        if OpenClipboard(hwnd) == FALSE {
            log::warn!("OpenClipboard 失败");
            return None;
        }

        let result = read_clipboard_inner(images_dir, source_app, source_window, source_app_path);

        CloseClipboard();
        result
    }
}

#[cfg(target_os = "windows")]
unsafe fn read_clipboard_inner(
    images_dir: &PathBuf,
    source_app: String,
    source_window: String,
    source_app_path: String,
) -> Option<ClipboardContent> {
    // 注册 CF_HTML 和 CF_RTF 格式
    let cf_html_name: Vec<u16> = CF_HTML_NAME.encode_utf16().collect();
    let cf_rtf_name: Vec<u16> = CF_RTF_NAME.encode_utf16().collect();
    let cf_html = RegisterClipboardFormatW(cf_html_name.as_ptr());
    let cf_rtf = RegisterClipboardFormatW(cf_rtf_name.as_ptr());

    // 检测可用格式
    let has_unicode = !GetClipboardData(CF_UNICODETEXT).is_null();
    let has_html = cf_html != 0 && !GetClipboardData(cf_html).is_null();
    let has_rtf = cf_rtf != 0 && !GetClipboardData(cf_rtf).is_null();
    let has_hdrop = !GetClipboardData(CF_HDROP).is_null();
    let has_dib = !GetClipboardData(CF_DIB).is_null();
    let has_dibv5 = !GetClipboardData(CF_DIBV5).is_null();

    // ── 文件列表 ──────────────────────────────────────────────────────────
    if has_hdrop {
        return read_files_content(source_app, source_window, source_app_path);
    }

    // ── 图片 ──────────────────────────────────────────────────────────────
    if has_dib || has_dibv5 {
        let fmt = if has_dibv5 { CF_DIBV5 } else { CF_DIB };
        return read_image_content(fmt, images_dir, source_app, source_window, source_app_path);
    }

    // ── HTML ──────────────────────────────────────────────────────────────
    if has_html || has_unicode {
        let mut content_formats: Vec<String> = Vec::new();
        let mut html_content: Option<String> = None;
        let mut rtf_content: Option<String> = None;
        let mut plain_text = String::new();

        // 读取纯文本
        if has_unicode {
            plain_text = read_unicode_text().unwrap_or_default();
            content_formats.push("plain".to_string());
        }

        // 读取 HTML
        if has_html {
            html_content = read_html_format(cf_html);
            if html_content.is_some() {
                content_formats.push("html".to_string());
            }
        }

        // 读取 RTF
        if has_rtf {
            rtf_content = read_rtf_format(cf_rtf);
            if rtf_content.is_some() {
                content_formats.push("rtf".to_string());
            }
        }

        if plain_text.is_empty() && html_content.is_none() {
            return None;
        }

        // 确定主类型和主内容
        let (content_type, content) = if html_content.is_some() {
            (ContentType::Html, html_content.clone().unwrap_or_default())
        } else if rtf_content.is_some() {
            (ContentType::Rtf, rtf_content.clone().unwrap_or_default())
        } else {
            (ContentType::Text, plain_text.clone())
        };

        let content_plain = plain_text.clone();

        // 长度限制：500KB
        const MAX_TEXT_SIZE: usize = 512_000;
        if content.len() > MAX_TEXT_SIZE {
            log::warn!("内容超过 500KB 限制，截断");
            return None;
        }

        let hash = compute_hash(&content_plain);
        let preview = make_preview(&content_plain, 300);
        let size = content.len();

        // 检测子类型
        let (subtype, language) = detect_subtype(&content_plain, &content_type);

        // 对于 CSV 子类型，更新主类型
        let final_content_type = if subtype == "csv" {
            ContentType::Csv
        } else {
            content_type
        };

        Some(ClipboardContent {
            content_type: final_content_type,
            content,
            content_plain,
            content_formats,
            html_content,
            rtf_content,
            preview,
            hash,
            size,
            subtype,
            source_app,
            source_window,
            source_app_path,
            language,
            metadata: serde_json::Value::Object(serde_json::Map::new()),
        })
    } else {
        None
    }
}

// ─── 各格式读取函数 ──────────────────────────────────────────────────────────

#[cfg(target_os = "windows")]
unsafe fn read_unicode_text() -> Option<String> {
    let handle = GetClipboardData(CF_UNICODETEXT);
    if handle.is_null() {
        return None;
    }
    let ptr = GlobalLock(handle) as *const u16;
    if ptr.is_null() {
        return None;
    }
    let size = GlobalSize(handle);
    let len = size / 2; // u16 宽度
    // 找到 null 终止符
    let mut null_pos = len;
    for i in 0..len {
        if *ptr.add(i) == 0 {
            null_pos = i;
            break;
        }
    }
    let slice = std::slice::from_raw_parts(ptr, null_pos);
    let text = String::from_utf16_lossy(slice).to_string();
    GlobalUnlock(handle);
    if text.is_empty() {
        None
    } else {
        Some(text)
    }
}

/// 读取 CF_HTML 格式（有特殊 header，需解析 StartFragment/EndFragment）
#[cfg(target_os = "windows")]
unsafe fn read_html_format(cf_html: u32) -> Option<String> {
    let handle = GetClipboardData(cf_html);
    if handle.is_null() {
        return None;
    }
    let ptr = GlobalLock(handle) as *const u8;
    if ptr.is_null() {
        return None;
    }
    let size = GlobalSize(handle);
    let bytes = std::slice::from_raw_parts(ptr, size);
    GlobalUnlock(handle);

    // CF_HTML 是 UTF-8 字节
    let raw = std::str::from_utf8(bytes)
        .unwrap_or("")
        .trim_end_matches('\0')
        .to_string();

    // 解析 header，提取 Fragment 部分
    if let (Some(start), Some(end)) = (
        parse_cf_html_offset(&raw, "StartFragment:"),
        parse_cf_html_offset(&raw, "EndFragment:"),
    ) {
        let fragment = raw.get(start..end).unwrap_or(&raw).to_string();
        Some(fragment)
    } else {
        Some(raw)
    }
}

/// 解析 CF_HTML header 中的字节偏移量
fn parse_cf_html_offset(header: &str, key: &str) -> Option<usize> {
    let pos = header.find(key)?;
    let rest = &header[pos + key.len()..];
    let end = rest.find(|c: char| !c.is_ascii_digit()).unwrap_or(rest.len());
    rest[..end].trim().parse::<usize>().ok()
}

/// 读取 RTF 格式
#[cfg(target_os = "windows")]
unsafe fn read_rtf_format(cf_rtf: u32) -> Option<String> {
    let handle = GetClipboardData(cf_rtf);
    if handle.is_null() {
        return None;
    }
    let ptr = GlobalLock(handle) as *const u8;
    if ptr.is_null() {
        return None;
    }
    let size = GlobalSize(handle);
    let bytes = std::slice::from_raw_parts(ptr, size);
    GlobalUnlock(handle);

    let text = String::from_utf8_lossy(bytes)
        .trim_end_matches('\0')
        .to_string();
    if text.is_empty() {
        None
    } else {
        Some(text)
    }
}

/// 读取文件列表（CF_HDROP）
#[cfg(target_os = "windows")]
unsafe fn read_files_content(
    source_app: String,
    source_window: String,
    source_app_path: String,
) -> Option<ClipboardContent> {
    let handle = GetClipboardData(CF_HDROP);
    if handle.is_null() {
        return None;
    }

    // 获取文件数量
    let count = DragQueryFileW(handle as _, 0xFFFFFFFF, std::ptr::null_mut(), 0);
    if count == 0 {
        return None;
    }

    let mut paths: Vec<String> = Vec::new();
    for i in 0..count {
        // 先获取所需长度
        let len = DragQueryFileW(handle as _, i, std::ptr::null_mut(), 0);
        if len == 0 {
            continue;
        }
        let mut buf: Vec<u16> = vec![0u16; (len + 1) as usize];
        DragQueryFileW(handle as _, i, buf.as_mut_ptr(), len + 1);
        let path = String::from_utf16_lossy(&buf[..len as usize]).to_string();
        paths.push(path);
    }

    if paths.is_empty() {
        return None;
    }

    let content = paths.join("\n");
    let hash = compute_hash(&content);
    let preview = make_preview(&content, 300);
    let size = content.len();

    Some(ClipboardContent {
        content_type: ContentType::Files,
        content: content.clone(),
        content_plain: content,
        content_formats: vec!["files".to_string()],
        html_content: None,
        rtf_content: None,
        preview,
        hash,
        size,
        subtype: "files".to_string(),
        source_app,
        source_window,
        source_app_path,
        language: None,
        metadata: serde_json::json!({ "file_count": paths.len() }),
    })
}

/// 读取图片（CF_DIB / CF_DIBV5）
#[cfg(target_os = "windows")]
unsafe fn read_image_content(
    format: u32,
    images_dir: &PathBuf,
    source_app: String,
    source_window: String,
    source_app_path: String,
) -> Option<ClipboardContent> {
    let handle = GetClipboardData(format);
    if handle.is_null() {
        return None;
    }
    let ptr = GlobalLock(handle) as *const u8;
    if ptr.is_null() {
        return None;
    }
    let size = GlobalSize(handle);
    let dib_bytes = std::slice::from_raw_parts(ptr, size).to_vec();
    GlobalUnlock(handle);

    // 限制：10MB
    const MAX_IMAGE_SIZE: usize = 10 * 1024 * 1024;
    if dib_bytes.len() > MAX_IMAGE_SIZE {
        log::warn!("图片超过 10MB 限制");
        return None;
    }

    // DIB → PNG 字节
    let png_bytes = match dib_to_png_bytes(&dib_bytes) {
        Ok(b) => b,
        Err(e) => {
            log::warn!("DIB 转 PNG 失败: {}", e);
            return None;
        }
    };

    // 获取图片元数据
    let metadata = get_image_metadata(&png_bytes);
    let (width, height, fmt) = metadata
        .as_ref()
        .map(|m| (m.width, m.height, m.format.clone()))
        .unwrap_or((0, 0, "unknown".to_string()));

    // 生成缩略图（需要先有 item_id）
    // 这里用哈希值作为临时 ID（monitor 层不知道最终 ID）
    let hash = compute_hash(&png_bytes);
    let thumb_path = generate_thumbnail(&png_bytes, &hash, images_dir)
        .unwrap_or_default();

    // 原图路径
    let original_path = images_dir
        .join("originals")
        .join(format!("{}.png", hash));
    let content = original_path.to_string_lossy().to_string();

    // 判断是否截图（尺寸 >= 屏幕分辨率的 50%）
    let subtype = detect_image_subtype(width, height);

    let image_size = png_bytes.len();
    let preview = format!("{}×{} · {} · {}", width, height, fmt, format_size(image_size));

    let meta = serde_json::json!({
        "width": width,
        "height": height,
        "format": fmt,
        "thumbnail": thumb_path,
        "original": content,
    });

    Some(ClipboardContent {
        content_type: ContentType::Image,
        content,
        content_plain: preview.clone(),
        content_formats: vec!["image".to_string()],
        html_content: None,
        rtf_content: None,
        preview,
        hash,
        size: image_size,
        subtype,
        source_app,
        source_window,
        source_app_path,
        language: None,
        metadata: meta,
    })
}

/// 判断图片是否为截图（宽高 >= 屏幕分辨率的 50%）
#[cfg(target_os = "windows")]
fn detect_image_subtype(width: u32, height: u32) -> String {
    // 获取主屏幕分辨率
    let (screen_w, screen_h) = get_screen_resolution();
    let threshold_w = screen_w / 2;
    let threshold_h = screen_h / 2;
    if width >= threshold_w && height >= threshold_h {
        "screenshot".to_string()
    } else {
        "image".to_string()
    }
}

#[cfg(not(target_os = "windows"))]
fn detect_image_subtype(_width: u32, _height: u32) -> String {
    "image".to_string()
}

/// 获取主屏幕分辨率
#[cfg(target_os = "windows")]
fn get_screen_resolution() -> (u32, u32) {
    unsafe {
        let w = GetSystemMetrics(SM_CXSCREEN) as u32;
        let h = GetSystemMetrics(SM_CYSCREEN) as u32;
        if w > 0 && h > 0 {
            (w, h)
        } else {
            (1920, 1080) // 默认分辨率
        }
    }
}

// ─── 来源应用信息 ────────────────────────────────────────────────────────────

/// 获取当前前台窗口的来源应用信息
#[cfg(target_os = "windows")]
fn get_source_app_info() -> (String, String, String) {
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return (String::new(), String::new(), String::new());
        }

        // 获取窗口标题
        let title_len = GetWindowTextLengthW(hwnd);
        let window_title = if title_len > 0 {
            let mut buf: Vec<u16> = vec![0u16; (title_len + 1) as usize];
            GetWindowTextW(hwnd, buf.as_mut_ptr(), title_len + 1);
            String::from_utf16_lossy(&buf[..title_len as usize]).to_string()
        } else {
            String::new()
        };

        // 获取进程 ID
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return (String::new(), window_title, String::new());
        }

        // 打开进程
        let process_handle: HANDLE = OpenProcess(
            PROCESS_QUERY_INFORMATION | PROCESS_VM_READ,
            FALSE,
            pid,
        );
        if process_handle.is_null() {
            return (String::new(), window_title, String::new());
        }

        // 获取可执行文件路径
        let mut path_buf: Vec<u16> = vec![0u16; 1024];
        let path_len = GetModuleFileNameExW(
            process_handle,
            std::ptr::null_mut(), // hModule: NULL = 主可执行文件
            path_buf.as_mut_ptr(),
            1024,
        );
        CloseHandle(process_handle);

        let app_path = if path_len > 0 {
            String::from_utf16_lossy(&path_buf[..path_len as usize]).to_string()
        } else {
            String::new()
        };

        // 从路径中提取进程名
        let app_name = std::path::Path::new(&app_path)
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();

        (app_name, window_title, app_path)
    }
}

#[cfg(not(target_os = "windows"))]
fn get_source_app_info() -> (String, String, String) {
    (String::new(), String::new(), String::new())
}

// ─── 工具函数 ────────────────────────────────────────────────────────────────

/// 计算 SHA-256 哈希
pub fn compute_hash(data: impl AsRef<[u8]>) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data.as_ref());
    format!("{:x}", hasher.finalize())
}

/// 生成预览文本（最多 n 个字符）
fn make_preview(text: &str, max_chars: usize) -> String {
    let trimmed = text.trim();
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() <= max_chars {
        trimmed.to_string()
    } else {
        chars[..max_chars].iter().collect::<String>() + "…"
    }
}

/// 格式化文件大小
fn format_size(bytes: usize) -> String {
    if bytes < 1024 {
        format!("{}B", bytes)
    } else if bytes < 1024 * 1024 {
        format!("{:.1}KB", bytes as f64 / 1024.0)
    } else {
        format!("{:.1}MB", bytes as f64 / (1024.0 * 1024.0))
    }
}

/// 去重检查：相同哈希且间隔 < 3 秒则跳过
fn should_skip(
    hash: &str,
    last_hash: &Arc<Mutex<String>>,
    last_capture_time: &Arc<Mutex<i64>>,
) -> bool {
    let last = last_hash.lock().unwrap().clone();
    if last != hash {
        return false;
    }
    // 哈希相同，检查时间窗口（3 秒）
    let last_time = *last_capture_time.lock().unwrap();
    let now = chrono::Utc::now().timestamp_millis();
    now - last_time < 3000
}
