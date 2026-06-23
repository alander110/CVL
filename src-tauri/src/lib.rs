#[allow(dead_code)]
mod clipboard;
mod commands;
#[allow(dead_code)]
mod db;
#[allow(dead_code)]
mod models;

use clipboard::{ClipboardContent, ClipboardMonitor};
use commands::AppState;
use db::Database;
use models::ClipItem;
use std::sync::{mpsc, Arc};
use tauri::{Emitter, Manager};
use uuid::Uuid;
use chrono::Utc;

pub fn run() {
    // 剪贴板内容传递通道
    let (tx, rx) = mpsc::channel::<ClipboardContent>();

    // 初始化数据库
    let db = Database::new().expect("数据库初始化失败");

    // 图片存储目录与监控器（需要传入 images_dir）
    let images_dir = Database::images_dir();
    let monitor = Arc::new(ClipboardMonitor::new(tx, images_dir));

    let app_state = AppState {
        db,
        monitor: monitor.clone(),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            commands::get_items,
            commands::delete_item,
            commands::permanent_delete_item,
            commands::toggle_favorite,
            commands::toggle_pin,
            commands::search_items,
            commands::copy_to_clipboard,
            commands::get_stats,
            commands::toggle_pause,
            commands::clear_history,
            commands::get_settings,
            commands::update_setting,
            commands::batch::batch_delete,
            commands::batch::batch_permanent_delete,
            commands::batch::batch_favorite,
            commands::batch::batch_add_tag,
            commands::batch::get_deleted_items,
            commands::batch::restore_item,
            commands::batch::restore_items,
            commands::batch::empty_recycle_bin,
            commands::batch::edit_item_content,
            commands::tags::get_tags,
            commands::tags::create_tag,
            commands::tags::delete_tag,
            commands::tags::update_tag,
            commands::tags::add_item_tag,
            commands::tags::remove_item_tag,
            commands::tags::get_item_tags,
            commands::tags::merge_tags,
            commands::tags::get_items_by_tags,
            commands::settings::get_app_info,
            commands::settings::export_items,
            commands::settings::import_items,
            commands::settings::backup_database,
            commands::settings::restore_database,
            commands::settings::vacuum_database,
            commands::settings::reset_all_data,
            commands::diff::compare_items,
            commands::diff::get_diff_history,
            commands::diff::clear_diff_history,
            commands::drag::start_drag,
            commands::image::get_image_data,
            commands::image::convert_image,
            commands::image::read_image_file,
            commands::code::format_code,
            commands::code::detect_language,
        ])
        .setup(move |app| {
            let app_handle = app.handle().clone();

            // 启动剪贴板监控线程
            monitor.start();

            // 后台线程：处理捕获到的剪贴板内容并存入数据库
            std::thread::spawn(move || {
                while let Ok(content) = rx.recv() {
                    let state = app_handle.state::<AppState>();

                    // 哈希去重检查
                    match state.db.get_item_by_hash(&content.hash) {
                        Ok(Some(existing)) => {
                            // 已存在：仅更新复制计数
                            let _ = state.db.update_item_copy_count(&existing.id);
                        }
                        Ok(None) => {
                            // 新条目：构造并插入
                            let item = clipboard_content_to_clip_item(content);
                            let _ = state.db.insert_item(&item);
                        }
                        Err(e) => {
                            log::error!("查询哈希失败: {}", e);
                        }
                    }

                    // 通知前端刷新列表
                    let _ = app_handle.emit("clipboard-changed", ());
                }
            });

            // 配置系统托盘
            setup_tray(app)?;

            // 注册全局快捷键
            let _ = setup_shortcuts(app);

            // 窗口事件：关闭按钮 → 隐藏到托盘
            if let Some(window) = app.get_webview_window("main") {
                let win_clone = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("运行 Tauri 应用时出错");
}

// ─── 剪贴板内容 → 数据库条目 ──────────────────────────────────────────────────

fn clipboard_content_to_clip_item(content: ClipboardContent) -> ClipItem {
    let now = Utc::now().timestamp_millis();
    ClipItem {
        id: Uuid::now_v7().to_string(),
        item_type: content.content_type.as_str().to_string(),
        subtype: content.subtype,
        content: content.content,
        content_plain: content.content_plain,
        content_formats: serde_json::to_string(&content.content_formats).unwrap_or_default(),
        preview: content.preview,
        hash: content.hash,
        size: content.size as i64,
        source_app: content.source_app,
        source_window: content.source_window,
        source_app_path: content.source_app_path,
        language: content.language,
        is_favorite: false,
        is_pinned: false,
        is_deleted: false,
        deleted_at: None,
        copy_count: 1,
        created_at: now,
        last_used_at: now,
        pinned_order: 0.0,
        metadata: content.metadata.to_string(),
    }
}

// ─── 系统托盘 ─────────────────────────────────────────────────────────────────

fn setup_tray(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    use tauri::menu::{CheckMenuItemBuilder, MenuBuilder, MenuItemBuilder, PredefinedMenuItem};
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

    let toggle_item = MenuItemBuilder::with_id("toggle", "显示/隐藏").build(app)?;
    let pause_item = CheckMenuItemBuilder::with_id("pause", "暂停捕获").build(app)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItemBuilder::with_id("quit", "退出").build(app)?;

    let menu = MenuBuilder::new(app)
        .item(&toggle_item)
        .item(&pause_item)
        .item(&separator)
        .item(&quit_item)
        .build()?;

    TrayIconBuilder::new()
        .icon(app.default_window_icon().unwrap().clone())
        .tooltip("CVL - 剪贴板管理器")
        .menu(&menu)
        .on_tray_icon_event(|tray, event| {
            // 左键单击：切换窗口显示/隐藏
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                toggle_window(app);
            }
        })
        .on_menu_event(|app, event| match event.id().as_ref() {
            "toggle" => {
                toggle_window(app);
            }
            "pause" => {
                let state = app.state::<AppState>();
                if state.monitor.is_paused() {
                    state.monitor.resume();
                } else {
                    state.monitor.pause();
                }
                let _ = app.emit("pause-changed", state.monitor.is_paused());
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .build(app)?;

    Ok(())
}

// ─── 全局快捷键 ───────────────────────────────────────────────────────────────

fn setup_shortcuts(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

    // Ctrl+Shift+V：切换窗口显示/隐藏
    let toggle_shortcut: Shortcut = "CommandOrControl+Shift+V".parse()?;
    // Ctrl+Shift+P：暂停/恢复捕获
    let pause_shortcut: Shortcut = "CommandOrControl+Shift+P".parse()?;

    app.global_shortcut().on_shortcuts(
        [toggle_shortcut, pause_shortcut],
        |app, shortcut, event| {
            if event.state != ShortcutState::Pressed {
                return;
            }
            let s = shortcut.to_string();
            if s.contains('V') || s.contains('v') {
                toggle_window(app);
            } else if s.contains('P') || s.contains('p') {
                let state = app.state::<AppState>();
                if state.monitor.is_paused() {
                    state.monitor.resume();
                } else {
                    state.monitor.pause();
                }
                let _ = app.emit("pause-changed", state.monitor.is_paused());
            }
        },
    )?;

    Ok(())
}

// ─── 工具函数 ─────────────────────────────────────────────────────────────────

/// 切换主窗口的显示/隐藏状态
fn toggle_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        if window.is_visible().unwrap_or(false) {
            let _ = window.hide();
        } else {
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}
