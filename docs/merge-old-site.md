# 旧工具站合并说明（public-api-tools → haoyang-toolbox）

- 旧站位置：`E:\Cursor\public-api-tools`（Next.js 15 工具站，本机项目，未改动）
- 合并目标：`D:\开源工具\haoyang-toolbox`（本仓库）
- 记录时间：2026-12-23；对应版本 **v0.2.0**

## 1. 旧站盘点

| 项 | 现状 |
|---|---|
| 技术栈 | Next.js 15（App Router）+ React 19 + Tailwind CSS 4 + TypeScript，npm |
| 工具数量 | **282 个 slug**：在线接口 7、查询 26、开发 38、实用工具 189、趣味 22 |
| 组件 | 276 个 React 工具组件，分布在 57 个 `.tsx` 文件（约 713 KB）；另有 6 个独立页面工具（weather / ip / fx / qr / dog / cat，直接调用公开 API） |
| 纯函数库 | `src/lib` 下 102 个 `.ts` 文件（约 386 KB）：文本、编码、加密、农历/干支/节气（tyme4ts）、身份证/银行卡/坐标、金融社保计算等 |
| 三语 | `src/lib/i18n/{zh-CN,zh-TW,en}.ts`，各 3080 个键（其中 `tools.*` 2978 个），覆盖全部 282 个工具的名称、摘要与字段文案 |
| 其它模块 | public-apis 目录（约 1700 条，`data/apis.json` 约 590 KB）、`/admin` 后台、`/pay` 支付页、`/api/*` 服务端路由（dns、whois、icp、http-status、bing-daily、holidays、onthisday 等）、部署脚本 |
| 许可证 | MIT（`LICENSE` 署名 Copyright (c) 2022 public-apis）；README 注明未复制 it-tools（GPL）、fly63（CC BY-NC-SA）等源码 |
| 仓库状态 | 只有一个基线提交，工作区约 246 个文件存在未提交改动；本次合并依据的是工作区当前文件（`.env.local` 等敏感文件未读取、未复制） |

## 2. 三种合并方式与取舍

| 方式 | 做法 | 优点 | 问题 | 结论 |
|---|---|---|---|---|
| A. 整站并入为第二个应用 | 把 Next.js 工程放进 `apps/legacy-web`，新站外链或子路径跳转 | 282 个工具立刻可用 | 双技术栈；必须保留 Node 服务端；后台/支付/目录与“本地优先、永久免费、无后台”的定位冲突；两套设计系统与两套 i18n | 不采用 |
| B. Vue 内混挂 React | 引入 React 19 + `@vitejs/plugin-react` + Tailwind，用适配器在 Vue 里挂载旧组件 | 组件几乎不改 | 包体与维护双份；旧组件依赖 `LocaleProvider`、旧 Tailwind 主题 token、`next/link` 与 `/api`；污染新架构 | 不采用（长期债务） |
| C. 源码级分批移植 | 纯 TS 库进入 `packages/*`；三语词条用脚本映射到新语言包；组件逐个改写为 Vue；按批测试验收 | 单栈、单设计系统、三语校验与测试全覆盖，可增量交付 | 需要逐批重写组件模板 | **采用** |

## 3. 第一批（v0.2.0，已完成 13 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 新增能力 |
|---|---|---|---|
| `text-compare` | diff | 文本 | LCS 按行对比 + 大输入退化策略（`file-tools.diffLines`） |
| `regex-tester` | regex | 文本 | 匹配、索引、捕获组、零宽匹配保护（`file-tools.testRegex`） |
| `image-compress` | imgcompress | 图片 | Canvas 压缩 / 最大边缩放 / JPEG·WebP / 20 MB 上限（`image-tools.calcScaledSize` + 组件 Canvas） |
| `image-convert` | imgfmt | 图片 | JPEG / PNG / WebP 转换、质量滑杆、PNG 忽略质量、8 MB 上限、JPEG 白底 |
| `lunar-convert` | lunarsolar | 传统文化 | 公历↔农历、干支、生肖、节气、闰月（新包 `@haoyang/culture-tools`，tyme4ts） |
| `timestamp` | timestamp | 文件与开发 | 秒 / 毫秒 / 本地时间 / UTC 互换（`file-tools` 时间戳辅助） |
| `hash` | hash | 文件与开发 | MD5（纯 TS 实现）+ SHA-1/256/512（WebCrypto） |
| `password` | password | 文件与开发 | 4–64 位、四类字符集、拒绝采样随机、必含每类至少一个（`file-tools.generatePassword`） |
| `uuid` | uuid | 文件与开发 | UUID v4 批量生成，1–50 个（`file-tools.generateUuids`） |
| `zhconvert` | zhconvert | 文本 | 简繁逐字转换（OpenCC 字符表，Apache-2.0，约 10 万字节映射） |
| `pinyin` | pinyin | 文本 | 汉字转拼音：声调符号 / 数字 / 无声调（pinyin-pro） |
| `rmb` | rmb | 文本 | 人民币大写金额（发票写法，超 12 位整数报错） |
| `width` | width | 文本 | 全角↔半角转换 |

代码结构变化：

- 新增包 `packages/culture-tools`（`@haoyang/culture-tools`，MIT，依赖 `tyme4ts`）。
- `packages/text-tools` 新增 `zh.ts` / `width.ts` / `rmb.ts` / `pinyin.ts` 与 `zh-maps/*.json`，依赖 `pinyin-pro`。
- `packages/file-tools` 新增 `text-ops.ts`（diff / regex）、`hash.ts`、`md5.ts`、`timestamp.ts`、`generate.ts`（密码 / UUID）。
- `packages/image-tools` 新增 `geometry.ts`（缩放计算、大小上限、扩展名）。
- `apps/web/src/tools/` 新增 13 个 Vue 工具组件与 `imageRuntime.ts`（图片加载 / Canvas 导出 / 下载）。
- 三语：从旧站词典脚本化提取 `tools.<旧slug>.title/summary/*` → `tools.<新id>.name/description/*`，补充少量按钮与错误文案（zh-CN 文案 140 → 233 条，工具 22 个）。
- 测试：26 → **56** 个单测；新增 30 个覆盖简繁、全半角、人民币大写、拼音、diff、正则、哈希、时间戳、密码、UUID、缩放计算、农历。

验收：

- `pnpm verify` 全绿（i18n 233 条 / 22 工具、typecheck、56 tests、Web 构建）。
- CDP 驱动无头 Chrome 真实交互验收 11 项全部通过：首页 22 张卡片（19 可用 + 3 规划中）、搜索 “lunar” 命中 1 项、哈希（abc 的 MD5/SHA 与标准值一致）、人民币大写、农历转换与反向换算、文本比较示例（5 行：2 增 1 删 2 同）、简繁转换、时间戳自动填充、拼音、正则 2 处匹配、真实上传 PNG 完成格式转换（28.8 KB · 1024×1024）。

已知差异与注意：

- 简繁转换是**字符级**映射（“软件”→“軟件”），不是台湾地区用词（“軟體”）；界面与旧站均写明“逐字转换”。需要地区词时可后续引入 OpenCC 词组表。
- 农历干支沿用 tyme4ts 口径：年干支以立春为界（例如 2025-01-29 春节当天 `lunarText` 为乙巳年正月初一，而 `getYearSixtyCycle` 仍为甲辰、生肖龙），与旧站展示完全一致；界面保留“月份以历法库为准”的提示。
- 按需加载体积变大（gzip）：简繁 45.6 KB、农历 73.7 KB、拼音 142.8 KB；仅在打开对应工具时加载，首页主包仍约 74.4 KB（gzip）。

## 4. 后续批次建议

| 批次 | 范围（旧 slug 示例） | 说明 |
|---|---|---|
| 2 · 开发辅助 | json2ts、markdown、sql、yaml、cron、cronGen、jwt、csv、lines、namestyle、textcase、extract、findrep、wrap、punct、mdtable | 新增 `sql-formatter`、`js-yaml`、`cron-parser` 等 MIT 依赖；多数为纯函数，可批量移植 |
| 3 · 编码 / 网络计算 | aes、hmac、otp、ulid、bytes、hex、rgb、ipnum、iprange、subnet、ipv6ula、macgen、randport… | 纯本地计算，可与现有 `codec` 合并成“编码与网络”专区 |
| 4 · 图片 / PDF / 媒体 | imgresize、imgcrop、imgfilter、imgflip、imgjoin、imggrid、exif、watermark、pdf* 系列、qrscan、barcode、wifiqr | 需 `pdf-lib`、`pdfjs-dist`、`jsbarcode`、`jsqr`、`exifr`、`uqr`（均为宽松许可）；PDF 体积较大按需加载 |
| 5 · 生活计算 / 财税 / 农历扩展 | loan、tax、compound、gjj、shebao、almanac、jieqi、ganzhi、workday、holiday 计算类 | 金融/社保/税务类必须逐项复核公式并标注“仅供参考”；农历扩展可直接复用 `culture-tools` |
| 6 · 需要执行环境改造 | whois、dns、http、icp、bingpic、onthisday、holiday、kuaidi、weather、ip、fx、qr、dog、cat | 旧站依赖 `/api/*` 或第三方公开接口，浏览器直连有 CORS 限制；需桌面端（Tauri）或可选本地服务，并在界面标注“联网” |
| 7 · 目录 / 后台 / 支付 | public-apis 目录（1700+ 条）、admin、pay、paylink、collect、feedback | 目录可做成独立“开发者 API 目录”页面；后台、支付、反馈与“无后台、永久免费”定位不符，**不并入** |

每批流程：读旧 `lib` 与组件 → 纯函数进对应 `packages/*` 并补测试 → 组件改写为 Vue（复用 `.hy-*` 类与 `@haoyang/ui`）→ 脚本迁移旧三语键 → `pnpm verify` → 无头 Chrome 交互/截图验收 → 更新 `docs/legacy-tools-inventory.md` 与本文件。

## 5. 来源与许可

- 旧站为本项目自有仓库（MIT），其纯函数、文案与组件设计可并入本仓库（公共包 MIT，Web 端 AGPL-3.0）。
- `zh-maps/s2t.json`、`t2s.json` 源自 OpenCC（Apache-2.0），文件内已保留出处注释。
- 新增依赖：`pinyin-pro@3.29.5`（MIT）、`tyme4ts@1.5.7`（MIT），已登记到 `docs/licensing.md`。
- 旧站文档里已有的 clean-room 约束（不复制 it-tools、fly63 等源码）继续沿用；后续批次引入新依赖时同步登记许可证。
- 建议：旧站仓库当前有约 246 个未提交改动，合并没有修改它；请尽快在 `E:\Cursor\public-api-tools` 执行一次提交或打包备份，避免误删。
