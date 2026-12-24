# 昊炀开源工具箱 · 桌面端（Tauri 2）

桌面端是一个极薄的 Tauri 2 外壳，直接加载 `apps/web` 的构建产物（同一套 Vue 3 + TypeScript 代码与三语语言包）。

## 当前状态

- 配置、Rust 入口、最小授权 capabilities、原生 HTTP 插件（`tauri-plugin-http`）已就绪，图标由 `pnpm desktop:icon` 生成。
- **已验证**：通过 GitHub Actions `Desktop Build` 工作流（`windows-latest`，Rust stable）持续编译成功，产出 `haoyang-toolbox.exe`、MSI 与 NSIS 安装包；v0.18.0 起接入 `tauri-plugin-http` 2.10.0（Rust 侧 reqwest，前端 `appFetch` 在桌面端绕过浏览器 CORS 与混合内容限制，Web 端回退 `window.fetch`）。本机未装 Rust，本地构建需安装 Rust 工具链与平台构建依赖（见下），或直接手动触发该工作流下载构建产物。

## 环境要求

- Node.js ≥ 22.12（Vite 8 / Vitest 5 的要求）、pnpm 10+
- Rust stable（≥ 1.94，`tauri-plugin-http` 2.10 的要求），Windows 需安装 MSVC Build Tools 与 WebView2 Runtime
- macOS 需 Xcode Command Line Tools；正式分发另需 Apple Developer ID 签名与公证

## 常用命令（在仓库根目录执行）

```bash
pnpm desktop:icon     # 从 assets/brand/icon-1024.png 生成全套平台图标到 src-tauri/icons
pnpm desktop:dev      # 启动 Vite 开发服务 + Tauri 窗口
pnpm desktop:build    # 打包安装包（Windows: EXE/MSI；macOS: DMG/APP）
```

## 说明

- `productName` 使用 ASCII 的 `Haoyang Toolbox` 作为可执行文件名和安装目录，窗口标题仍为“昊炀开源工具箱”，避免非 ASCII 二进制名在部分打包链路上出问题。
- 权限：`core:default` + `http:default`（URL scope 仅 `http://*` 与 `https://*`）；`tauri-plugin-http` 在 `lib.rs` 中注册，前端只在检测到 `window.__TAURI_INTERNALS__` 时懒加载 `@tauri-apps/plugin-http`。后续增加本地文件读写、SQLite 文章库、软件盒子下载等功能时，按最小授权原则在 `capabilities/default.json` 中逐项添加。
- 窗口 CSP（`src-tauri/tauri.conf.json`）在 `default-src 'self'` 之外显式放行：`connect-src 'self' https: http:`（在线工具的公共接口请求，含 URL 检测的 http 链接）、`img-src 'self' data: blob: https:`（在线图片、Canvas 预览）、`media-src 'self' blob:`（录音回放）；新增其他外部资源类型或收紧域名时需同步修改 `csp` / `devCsp`。
- 许可证：GPL-3.0-only（见仓库根目录 `LICENSES/GPL-3.0.txt`）。
