# 技术架构

## 1. 原则

- **一套 TypeScript 工具核心，两个壳**：工具算法全部放在 `packages/*-tools`，不依赖 DOM / Node API；Web 与桌面端共用同一份构建产物。
- **第一阶段无后端**：所有工具在浏览器本地执行，文本、图片、文件不上传服务器。
- **Rust 只做必要的系统能力**：当前桌面壳启用 `core:default` 与 `http:default`（限 http/https）权限；后续本地文件批处理、下载管理、软件盒子等再以 Tauri command 或 Rust 模块逐步添加，不为“统一”把所有简单工具写成 Rust。
- **语言与逻辑分离**：工具 id、分类、标签、关键词与语言无关；名称、描述、错误提示全部来自语言包。
- **可增量扩展**：新增工具不需要改路由、不需要改首页；目录（catalog）+ 组件映射（components）+ 语言包三处登记即可。

## 2. 分层

| 层 | 位置 | 职责 |
|---|---|---|
| 壳 / 入口 | `apps/web`、`apps/desktop` | 页面、路由、语言切换、Tauri 窗口与打包配置 |
| 设计系统与通用组件 | `packages/ui` | CSS 变量与全部 `.hy-*` 样式；`ToolCard`、`CopyButton`、`LocaleSwitcher` |
| 工具目录与注册 | `apps/web/src/tools/catalog.ts`、`components.ts` | 元信息（分类、状态、标签、搜索词）+ id→组件懒加载 |
| 工具算法库 | `packages/core`、`packages/text-tools`、`file-tools`、`image-tools`、`culture-tools`、`dev-tools`、`net-tools`、`life-tools`、`pdf-tools`、`seo-tools`、`science-tools`（后续 `ai-tools`、`media-tools`） | 纯函数：输入 → 输出 / 统计 / 结构化错误；每个库都有 vitest 单测 |
| 语言包 | `packages/locales` | 三语 JSON（common / tools / docs）与统一导出；无逻辑 |
| 工具链 | `scripts/`、`.github/workflows/`（ci / deploy / desktop） | i18n 检查、图标生成、CI 校验、Pages 部署、桌面构建 |

依赖方向：`apps/web → packages/*`；`packages/<board>-tools` 只依赖自身（不依赖 core、ui 或 vue）；`packages/core` 不依赖任何 workspace 包。

## 3. 数据流（以“文本去重”为例）

```text
用户输入 (TextDedupeTool.vue 的 ref)
  → computed: dedupeLines(input, options)        // packages/text-tools，纯函数
  → { text, total, kept, removed }
  → 输出只读 textarea + 统计文案（vue-i18n 插值 {total}/{kept}/{removed}）
  → CopyButton 写入剪贴板
```

- 数据驱动公式计算器：通用公式工具注册为 `FormulaSpec`（`packages/science-tools/src/formula-specs.ts`，含字段、输出、单位与纯函数 `compute`），由 `apps/web/src/tools/FormulaTool.vue` 按路由 id 渲染字段与结果；新增同类公式只需补 spec、单测与三语词条，无需重复编写 Vue 组件。

错误用两种方式表达：纯函数对非法输入抛出带固定 code 的 `Error`（如 `invalid`、`tooLarge`），或返回结构化结果（`{ ok: false, error }` / `{ text, count, error }`）；组件用 try/catch 或返回值映射为三语文案（`common.tool.error` 或工具自己的错误提示），不把原始异常文本直接展示给用户。

## 4. 路由与部署

- 使用 `createWebHashHistory`，`vite.config.ts` 中 `base: "./"`：同一份 `apps/web/dist` 可以直接放到任意静态托管（含子目录），也可被 Tauri 通过 `frontendDist: "../../web/dist"` 直接加载，无需服务端重写规则。
- 工具页 `/tools/:id` 使用 `defineAsyncComponent` 按工具单独分包、按需加载。
- 未知 id 或 `planned` 工具访问 `/tools/:id` 时显示“工具不存在或尚未上线”。

## 5. 桌面壳（Tauri 2）

- `apps/desktop/src-tauri/tauri.conf.json`：`beforeDevCommand` 启动 `@haoyang/web` 开发服务，`beforeBuildCommand` 先构建 Web；`productName` 使用 ASCII `Haoyang Toolbox` 作为二进制/安装目录名，窗口标题为中文。
- `capabilities/default.json`：`core:default` + `http:default`（URL scope 仅放行 `http://*` 与 `https://*`）。`http:default` 对应 `tauri-plugin-http`（Rust 侧 reqwest，2.10.0，要求 Rust ≥ 1.94）：前端经 `apps/web/src/tools/nativeFetch.ts` 的 `appFetch` 在桌面端走 IPC 调原生请求，绕过浏览器 CORS 与混合内容限制；Web 端自动回退 `window.fetch`。未开放本地端口 / 本地服务。后续新增能力按最小权限逐项添加。
- CSP：`default-src 'self'; connect-src 'self' https: http:; img-src 'self' data: blob: https:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'`——`connect-src` 放行在线工具的公共接口（含 URL 检测的 http 目标）、`img-src https:` 放行远程结果图片、`media-src blob:` 放行录音回放；`devCsp` 额外保留 `ws://localhost:5173` 供热更新。
- 图标：`assets/brand/icon-1024.png`（由 `scripts/gen-brand-icon.py` 生成）→ `pnpm desktop:icon` → `src-tauri/icons/*`。
- 已验证：GitHub Actions `Desktop Build`（`windows-latest`）首次编译成功，产出 exe / MSI / NSIS；本机未装 Rust，`pnpm desktop:dev/build` 需在安装 Rust 的机器上执行，或手动触发该工作流。

## 6. 后续演进

| 能力 | 计划 |
|---|---|
| 本地文件批处理 | Tauri 插件（fs / dialog）或 Rust command，按最小权限授予用户选择的目录 |
| 大文本 / 图片批处理 | 先 Web Worker 防卡顿；性能瓶颈明确后再下沉 Rust |
| 状态码 / 响应头类联网工具（如 `url-status`、`gzip-check`） | 浏览器端受 CORS 限制：允许跨域的目标可读取精确状态码与内容类型，其余仅能以不透明请求判断可达性；**桌面端已通过 `tauri-plugin-http` 原生 HTTP 通道解决（v0.18.0）**，可读取任意 http/https 目标的真实状态码、响应头与响应体 |
| 采集 / 发布 / 网站管理助手 | 档案“桌面专业工具”阶段单独立项；工作区现有的 Python 原型 `cms-collect-publisher` 仅作参考，不直接进入本仓库依赖链 |
| 国际化新语言 | 只增加语言包目录与 `LOCALE_NATIVE_LABELS` 条目，不改工具逻辑 |
| 软件盒子 / 更新 | 基于 GitHub Releases 与 SHA-256 校验，桌面端增加更新检查模块 |

## 7. 决策记录

- **为什么不用 Pinia**：当前状态均为组件内 `ref`/`computed`；出现跨页面共享状态（收藏、最近使用、设置）时再引入。
- **为什么不用 Tailwind**：档案允许“Tailwind CSS（或统一设计系统）”。当前采用 `packages/ui/src/styles.css` 的 CSS 变量 + `.hy-*` 类，零构建配置、易在 Web 与桌面上保持一致，且深色模式仅靠 `prefers-color-scheme`。
- **为什么用 hash 路由**：避免静态托管与 Tauri 的 history fallback 配置。
- **为什么计划中工具先展示**：首页“规划中”卡片直接来自同一份 catalog，既让路线图可见，也避免“空页面”。
