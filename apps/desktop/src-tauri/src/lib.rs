use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager,
};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// 显示并聚焦主窗口（从最小化/隐藏状态恢复）
fn show_main(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// 托盘左键：主窗口可见则隐藏，否则显示并聚焦
fn toggle_main(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        match window.is_visible() {
            Ok(true) => {
                let _ = window.hide();
            }
            _ => show_main(app),
        }
    }
}

/// 托盘“从剪贴板打开工具”：显示主窗口并读取剪贴板文本发送给前端（后台线程读取，避免阻塞主线程）
fn send_clipboard_text(app: &tauri::AppHandle) {
    show_main(app);
    let handle = app.clone();
    std::thread::spawn(move || {
        let text = handle.clipboard().read_text().unwrap_or_default();
        let _ = handle.emit("clipboard-text", text);
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // 单实例必须最先注册：重复启动时唤起已有窗口
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main(app);
        }))
        // 原生 HTTP 客户端（Rust 侧 reqwest）：交给前端网络工具使用，绕过浏览器 CORS 与混合内容限制
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        // 自动更新：updater 读取 tauri.conf.json 的 plugins.updater（公钥 + GitHub latest.json 端点）
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let show_item = MenuItem::with_id(app, "show", "显示 / 隐藏窗口", true, None::<&str>)?;
            let clipboard_item =
                MenuItem::with_id(app, "clipboard", "从剪贴板打开工具", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &clipboard_item, &quit_item])?;

            let icon = app
                .default_window_icon()
                .cloned()
                .unwrap_or_else(|| panic!("missing default window icon"));

            TrayIconBuilder::new()
                .icon(icon)
                .tooltip("昊炀开源工具箱")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => toggle_main(app),
                    "clipboard" => send_clipboard_text(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_main(tray.app_handle());
                    }
                })
                .build(app)?;

            // 全局快捷键：唤起主窗口并聚焦搜索框
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);
            if let Err(error) =
                app.global_shortcut()
                    .on_shortcut(shortcut, |app, _shortcut, event| {
                        if event.state == ShortcutState::Pressed {
                            show_main(app);
                            let _ = app.emit("focus-search", true);
                        }
                    })
            {
                eprintln!("[haoyang-toolbox] failed to register global shortcut: {error}");
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // 关闭主窗口时隐藏到托盘，可通过托盘或全局快捷键再次唤起；退出请用托盘菜单
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Haoyang Toolbox");
}
