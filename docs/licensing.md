# 许可证与第三方依赖清单

## 1. 本项目各组件的许可证

| 组件 | 许可证 | 全文 |
|---|---|---|
| `apps/web`（Web 端与未来在线服务） | AGPL-3.0-only | `LICENSES/AGPL-3.0.txt` |
| `apps/desktop`（Tauri 桌面端） | GPL-3.0-only | `LICENSES/GPL-3.0.txt` |
| `packages/core`、`packages/ui`、`packages/locales` 及 10 个工具包（`text-tools`、`file-tools`、`image-tools`、`culture-tools`、`dev-tools`、`net-tools`、`pdf-tools`、`life-tools`、`seo-tools`、`science-tools`），后续新增公共包同此 | MIT | `LICENSES/MIT.txt` |
| `docs/`、教程与文档 | CC BY-SA 4.0 | `LICENSES/CC-BY-SA-4.0.txt` |
| 名称「昊炀」「昊炀解说」「昊炀开源工具箱」、Logo、图标 | 独立保留的品牌权利，不随代码许可证授权 | — |

兼容性说明：MIT 公共包被 AGPL-3.0 / GPL-3.0 应用引用是单向兼容的（MIT 允许被更强 copyleft 的工程使用）。桌面端 GPL-3.0 与 Web 端 AGPL-3.0 各自独立分发；不要将 AGPL 代码复制进 GPL 桌面端而不遵守 AGPL 的网络提供者条款。

贡献者提交 PR 即表示同意其贡献按所修改组件的许可证发布；详见 `CONTRIBUTING.md`。

## 2. 当前直接依赖

| 依赖 | 使用位置 | 许可证 | 备注 |
|---|---|---|---|
| `vue` 3.5 | web、ui | MIT | |
| `vue-router` 4.6 | web | MIT | |
| `vue-i18n` 11.5 | web | MIT | |
| `vite` 8.4 | web（构建） | MIT | |
| `@vitejs/plugin-vue` 6.1 | web（构建） | MIT | |
| `typescript` 5.9 | 类型检查 | Apache-2.0 | |
| `vue-tsc` 3.4 | 类型检查 | MIT | |
| `vitest` 5.1 | 测试 | MIT | |
| `@tauri-apps/cli` 2.13 | desktop（构建） | MIT OR Apache-2.0 | 仅开发期 |
| `@tauri-apps/api` 2.x、`@tauri-apps/plugin-updater` 2.x、`@tauri-apps/plugin-process` 2.x | web（运行时，仅桌面端动态加载） | MIT OR Apache-2.0 | 桌面事件监听与自动更新检查 / 安装 / 重启；Web 端不加载 |
| `tauri-plugin-single-instance`、`tauri-plugin-global-shortcut`、`tauri-plugin-clipboard-manager`、`tauri-plugin-updater`、`tauri-plugin-process` 2.x（Cargo） | desktop | MIT OR Apache-2.0 | 单实例、全局快捷键、剪贴板入口、签名自动更新与重启 |
| `tauri` 2.x（Cargo） | desktop | MIT OR Apache-2.0 | 首次编译时由 Cargo 锁定具体版本 |
| `tauri-build` 2.x（Cargo） | desktop | MIT OR Apache-2.0 | |
| `serde` / `serde_json` 1.x（Cargo） | desktop | MIT OR Apache-2.0 | |
| `pinyin-pro` 3.29 | text-tools（运行时） | MIT | 汉字转拼音；随工具按需加载 |
| `tyme4ts` 1.5 | culture-tools（运行时） | MIT | 公历农历 / 干支 / 节气；随工具按需加载 |
| `js-yaml` 5.6 | dev-tools（运行时） | MIT | YAML 解析与序列化；随工具按需加载 |
| `relationship.js` 1.2.9 | text-tools（运行时） | MIT | 中文亲戚称呼计算（约 344 KB）；仅亲戚称呼工具按需加载 |
| `sql-formatter` 15.10 | dev-tools（运行时） | MIT | SQL 格式化（六种方言）；随工具按需加载 |
| `cron-parser` 5.11 | dev-tools（运行时） | MIT | Cron 表达式未来执行时间；随工具按需加载 |
| 传递依赖：`luxon` 3.7（MIT）、`nearley` 2.20（MIT）、`moo` 0.5（BSD-3-Clause）、`commander` 2.20（MIT）、`argparse` 2.0（Python-2.0）、`railroad-diagrams` 1.0（CC0-1.0） | dev-tools 传递引入 | 均为宽松许可 | 经 `cron-parser` / `sql-formatter` 引入，与 AGPL/GPL/MIT 兼容 |
| OpenCC 字符映射（`zh-maps/s2t.json`、`t2s.json`） | text-tools | Apache-2.0 | 约 10 万字节，来源注释保留在 `zh.ts` 文件头 |
| `bcryptjs` 3.0.3 | file-tools（运行时） | BSD-3-Clause | htpasswd 的 bcrypt（$2y$）方案；随工具按需加载（约 63 KB） |
| 中国传统色数据（`chinese-colors.ts`） | file-tools | MIT | 161 色 / 9 色系，来自 zerosoul/chinese-colors（Copyright (c) 2019 Tristan Yang）；来源注释保留在文件头 |
| JSFuck / AAEncode / JJEncode 参考实现 | dev-tools（`js-obfuscate.ts`） | MIT | 算法改写自公开 MIT 实现（JSFuck 0.5.0、jamtg/aaencode-and-aadecode、blaiprat/grunt-jjencode）；来源注释保留在文件头 |
| `pnpm` 11 | 包管理 | MIT | 仅开发期 |
| 批次 3（v0.4.0）工具 | file-tools / net-tools | — | AES / HMAC / TOTP 使用浏览器标准 WebCrypto，无新增第三方依赖 |
| 批次 4a（v0.5.0）图片工具 | image-tools / apps/web | — | 使用浏览器 Canvas 2D 原生能力，无新增第三方依赖 |
| `uqr` 0.1.3 | image-tools（运行时） | MIT | 二维码矩阵编码；随二维码工具按需加载 |
| `jsqr` 1.4.0 | apps/web（运行时） | Apache-2.0 | 二维码识别（解码 Canvas 像素）；仅二维码识别工具按需加载 |
| `jsbarcode` 3.12.3 | apps/web（运行时） | MIT | 一维条形码 SVG 渲染；仅条形码工具按需加载 |
| `exifr` 7.1.3 | apps/web（运行时） | MIT | 图片 EXIF 解析；仅 EXIF 工具按需加载 |
| `@cantoo/pdf-lib` 2.11.1 | pdf-tools（运行时） | MIT | PDF 读写、合并 / 拆页 / 旋转 / 水印 / 加密（pdf-lib 维护分支）；仅 PDF 工具按需加载 |
| `pdfjs-dist` 6.5.438 | apps/web（运行时） | Apache-2.0 | PDF 页面渲染与文字提取；仅 PDF 转图片 / PDF 提取文字按需加载，worker 单独打包 |
| 批次 5（v0.8.0）生活计算工具 | life-tools / apps/web | — | 纯 TypeScript 实现，无新增第三方依赖 |
| 身份证地区表 `packages/life-tools/src/idcard-regions.json` | life-tools | MIT | 数据源 GB/T 2260；仅用于展示地区路径，约 90 KB，随 `idcard` 工具按需加载 |
| 批次 6（v0.9.0）校验与节气工具 | life-tools / culture-tools / apps/web | — | 无新增第三方依赖（节气复用已有 `tyme4ts`） |
| 批次 7（v0.10.0）财税、干支生肖与生活工具 | life-tools / culture-tools / apps/web | — | 纯 TypeScript 实现，无新增第三方依赖 |
| 批次 8（v0.10.0）农历扩展、日期与中文小工具 | culture-tools / life-tools / apps/web | — | 无新增第三方依赖；万年历复用已有 `tyme4ts`，免疫规划示意表 `yimiao-data.json` 与节假日安排为本项目自有静态数据（MIT） |
| 批次 9（v0.10.0）实用小工具、文本与 SEO 标签 | text-tools / file-tools / dev-tools / image-tools / life-tools / seo-tools / apps/web | — | 无新增第三方依赖（`slugify` 复用已有 `pinyin-pro`）；`seo-tools` 为新公共包，纯 TypeScript |
| 批次 10（v0.10.0）实用小工具、链接、时间与补遗 | text-tools / file-tools / seo-tools / life-tools / apps/web | — | 无新增第三方依赖（纯 TypeScript；`randomToken` 使用浏览器 WebCrypto，`colorHarmony` 复用既有颜色换算） |
| 批次 11（v0.10.0）财税劳动、贷款储蓄与法律估算 | life-tools / apps/web | — | 无新增第三方依赖（纯 TypeScript 数学估算） |
| 批次 12（v0.10.0）生活杂项估算 | life-tools / apps/web | — | 无新增第三方依赖（纯 TypeScript 数学估算） |
| 批次 13（v0.10.0）生活小工具、纸张与文本统计 | life-tools / apps/web | — | 无新增第三方依赖（纯 TypeScript） |
| 批次 14（v0.10.0）字号权限、脱敏与随机小工具 | file-tools / apps/web | — | 无新增第三方依赖（`punycode.ts` / `text-mask.ts` 为项目自有实现，MIT） |
| 批次 15（v0.10.0）计算器、编码与互动小工具 | dev-tools / text-tools / file-tools / image-tools / life-tools / apps/web | — | 无新增第三方依赖（纯 TypeScript / Canvas / WebAudio / WebCrypto；`emoji`、`symbols` 为项目自有静态数据 MIT） |
| 批次 16（v0.10.0）编码格式、本地查询与图片小工具 | text-tools / dev-tools / life-tools / file-tools / image-tools / apps/web | `relationship.js` 1.2.9（MIT） | 其余为纯 TypeScript / Canvas；静态数据 `areacode-data.json`、`postal-data.json`、`chengyu-data.json`、`hotline-data.json`、`mac-oui-data.json` 为项目自有数据（MIT，来源注释见模块头） |
| 批次 17（v0.10.0）画布 / 音频互动、证书与 Word | life-tools / file-tools / culture-tools / apps/web | — | 无新增第三方依赖（WebAudio / Canvas / MediaRecorder / getUserMedia / SpeechSynthesis / DecompressionStream 均浏览器原生；`cert` / `docx` 为纯 TypeScript，无新增静态数据） |
| 批次 18（v0.10.0）在线查询与公开 API | net-tools / life-tools / apps/web | — | 无新增第三方依赖；运行时直连公开且允许 CORS 的接口（Open-Meteo、BigDataCloud、GeoJS、ipify、SeeIP、jsDelivr currency-api、dog.ceo、catfact.ninja、IANA RDAP bootstrap、RDAP 注册局、AliDNS / Cloudflare / Google DoH、Wikimedia REST），失败时给出提示；`http`、`icp`、`bingpic` 需服务端代理未并入 |
| 批次 19（v0.11.0）规划工具落地（文件批量改名 / URL 状态检测 / 字幕格式转换） | file-tools / seo-tools / apps/web | — | 无新增第三方依赖；ZIP 写入（STORE + CRC-32）、改名模板、字幕解析、URL 规范化与 CSV 均为纯 TypeScript；状态检测只在浏览器内发起请求，不经过任何自有服务器 |

- 全部依赖均为宽松或弱 copyleft 许可，与 AGPL/GPL/MIT 组合兼容。
- 运行时无需任何字体、图标字体或外部 CDN：界面使用系统字体，图标为项目自绘并由 `scripts/gen-brand-icon.py` 生成。
- 传递依赖（transitive dependencies）的完整清单尚未逐项登记，首次对外发布前必须用 `pnpm licenses list`（或 license-checker）导出并复核。

## 3. 发布前必须完成的事项

- [ ] 导出前端与 Tauri 的完整传递依赖清单并复核许可证。
- [ ] 生成 `NOTICE`（如适用），在安装包/关于页提供开源许可入口。
- [ ] 确认 `Cargo.lock` 与 `pnpm-lock.yaml` 一并提交，使用 `--frozen-lockfile` 构建。
- [ ] 检查品牌名与英文名「HAOYANG OPEN SOURCE TOOLBOX」的在先商标检索结果（此项与代码许可无关，另行处理）。
- [ ] 涉及联网、采集、AI 功能前，逐项补充隐私说明与数据处理边界文档。
