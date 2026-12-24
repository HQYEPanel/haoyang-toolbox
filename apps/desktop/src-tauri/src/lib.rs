#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // 原生 HTTP 客户端（Rust 侧 reqwest）：交给前端网络工具使用，绕过浏览器 CORS 与混合内容限制
        .plugin(tauri_plugin_http::init())
        .run(tauri::generate_context!())
        .expect("error while running Haoyang Toolbox");
}
