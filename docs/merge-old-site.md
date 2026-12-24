# 旧工具站合并说明（public-api-tools → haoyang-toolbox）

- 旧站位置：`E:\Cursor\public-api-tools`（Next.js 15 工具站，本机项目，未改动）
- 合并目标：`D:\开源工具\haoyang-toolbox`（本仓库）
- 记录时间：2026-12-23；批次 1 对应 **v0.2.0**，批次 2 对应 **v0.3.0**、批次 3 对应 **v0.4.0**、批次 4a 对应 **v0.5.0**、批次 4b-1 对应 **v0.6.0**、批次 4b-2 对应 **v0.7.0**、批次 5 对应 **v0.8.0**、批次 6 对应 **v0.9.0**、批次 7 至批次 19 统一随 **v0.11.0**（2026-12-24）发布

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

### 3.1 批次 2（v0.3.0，已完成 14 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 新增能力 |
|---|---|---|---|
| `text-case` | textcase | 文本 | 整段大小写：全大写 / 全小写 / 单词首字母大写 / 句首大写 / 大小写对调（`text-tools.changeTextCase`） |
| `name-style` | namestyle | 文本 | camelCase / PascalCase / snake_case / kebab-case / CONSTANT_CASE / Title / lower / upper（`text-tools.convertCase`） |
| `line-tools` | lines | 文本 | 升序、降序、去重、倒序、去空行、打乱 + 行数 / 非空 / 不重复统计（`transformLines`、`lineStats`） |
| `text-extract` | extract | 文本 | 从文本提取邮箱与网址并去重（`extractFromText`，最多各 200 条） |
| `text-wrap` | wrap | 文本 | 按宽度折行（8–200 字，中文按字计，保留空行）（`wrapText`） |
| `punct-convert` | punct | 文本 | 中英标点互转，直引号成对替换（`punctToEnglish` / `punctToChinese`） |
| `markdown-table` | mdtable | 文本 | 逗号 / 制表符 / 竖线分隔表格转 Markdown 表格（`dev-tools.textToMarkdownTable`） |
| `markdown-preview` | markdown | 文本 | 轻量 Markdown 渲染：标题、段落、列表、引用、代码块、行内代码/粗体/斜体/链接；先转义再解析，链接白名单（`text-tools.renderMarkdown`） |
| `json-to-ts` | json2ts | 文件与开发 | JSON → TypeScript interface：同结构对象合并、数组并集、缺失字段可选、保留字前缀（`dev-tools.jsonToTypeScript`） |
| `csv-json` | csv | 文件与开发 | CSV ↔ JSON，支持逗号 / 分号 / 制表符与带引号单元格（`csvToJson` / `jsonToCsv`） |
| `jwt-view` | jwt | 文件与开发 | 解析 JWT 头部 / 载荷与 `alg`、`iat`、`exp`、`nbf`（不校验签名，仅本地解码）（`viewJwt`） |
| `yaml-convert` | yaml | 文件与开发 | YAML 格式化、YAML → JSON、JSON → YAML（`js-yaml`） |
| `sql-format` | sql | 文件与开发 | SQL 格式化，六种方言：sql / mysql / postgresql / sqlite / transactsql / mariadb（`sql-formatter`） |
| `cron-expr` | cron | 文件与开发 | Cron 表达式接下来 10 次执行时间（`cron-parser`，按本机时区，实时计算） |

代码结构变化：

- 新增包 `packages/dev-tools`（`@haoyang/dev-tools`，MIT）：`json-ts.ts`、`tabular.ts`、`jwt.ts`、`data-format.ts`、`cron.ts`；依赖 `js-yaml@5.6.1`、`sql-formatter@15.10.1`、`cron-parser@5.11.0`（均为 MIT）。
- `packages/text-tools` 新增 `case.ts`、`lines.ts`、`extract.ts`、`wrap.ts`、`punct.ts`、`markdown.ts`。
- Web 端新增 14 个 Vue 组件；`catalog.ts` 由 22 项增至 **36 项：33 个可用 + 3 个规划中**。
- 三语：从旧站词典脚本迁移 14 个工具的 `title/summary/*` → `tools.<新id>.*`，新增 `common.tool.actions.format` 与少量 `placeholder/sample/preview/delimiter/dialect` 键；zh-CN 文案 233 → **358 条**。
- 样式：`packages/ui/src/styles.css` 新增 `.hy-markdown-preview` 与 `.hy-markdown` 排版规则。
- 测试：56 → **84 个**（新增 16 个文本工具用例 + 12 个 dev-tools 用例）。
- 文档：新增 `docs/competitive-landscape.md`、`docs/other-sources-review.md`；更新本文件、`docs/legacy-tools-inventory.md`（282 个中已并 27 个）、`README.md`、`CHANGELOG.md`、`docs/licensing.md`、`docs/i18n.md`、`docs/architecture.md`。

与旧站实现的有意差异：

- `punctToChinese` 修复旧站顺序问题：先把 `...` / `--` 转为 `……` / `——` 再逐字符映射（旧站会得到 `。。。`），且不再把英文空格转成全角空格。
- `text-extract` 的示例文案用 `{at}` 占位（`t(..., { at: "@" })`），躲避 `check-i18n.mjs` 禁止语言包出现 `@` 的规则。
- `renderMarkdown` 对链接加 `safeHref` 白名单（仅 http(s) / mailto / 锚点），所有属性与文本先 HTML 转义，并给外链加 `rel="noopener noreferrer"`。
- `json-to-ts` 的示例 JSON 放在组件常量中（JSON 花括号会被 `check-i18n.mjs` 当作未配对占位符）。

验收与体积：

- `pnpm verify` 全绿：i18n 358 条 / 36 工具、typecheck、84 tests、Web 构建。
- 无头 Chrome 交互验收 **16/16 通过**：首页 36 张卡片（33 可用 + 3 规划）、搜索 `markdown` 命中 2 个、大小写、命名、行处理、提取邮箱/网址、折行、标点、表格转 Markdown、Markdown 预览（含 `<script>` 被转义且不生成 script 节点）、JSON 转 TS、CSV→JSON、JWT 解析（`HS256` 与 `exp` 时间）、YAML→JSON、SQL 格式化、Cron 10 条执行时间与非法表达式报错。
- 体积：首页主包 221.3 KB（gzip 79.7 KB，较上批 +5 KB，来自目录与三语文案）；新增 dev 工具共享按需分包约 420.8 KB（gzip 122.7 KB，含 js-yaml / sql-formatter / cron-parser），只在打开这些工具时加载；其余新工具分包各 1–4.4 KB。

### 3.2 批次 3（v0.4.0，已完成 14 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 新增能力 |
|---|---|---|---|
| `hex` | hex | 文件与开发 | 二 / 八 / 十 / 十六进制互转，BigInt 任意精度，支持 `0x/0b/0o` 前缀、负数与下划线（`file-tools.convertRadix`） |
| `bytes` | bytes | 文件与开发 | B / KB / MB / GB / TB / PB 换算（1024 进制）（`convertBytes`） |
| `rgb` | rgb | 图片处理 | HEX ↔ RGB ↔ HSL、取色器、24 色色板（`parseHexColor` / `rgbToHex` / `rgbToHsl`） |
| `aes` | aes | 文件与开发 | AES-256-GCM 加解密，PBKDF2-SHA256（12 万次）派生密钥，Base64(盐 + IV + 密文)（`aesEncrypt` / `aesDecrypt`） |
| `hmac` | hmac | 文件与开发 | HMAC-SHA-1 / SHA-256 / SHA-512 十六进制签名（`hmacHex`，RFC 4231 向量验证） |
| `ulid` | ulid | 文件与开发 | 26 位 Crockford Base32 ULID，1–50 个（`createUlid`） |
| `otp` | otp | 文件与开发 | TOTP 6 位动态口令、剩余秒数、随机 Base32 密钥、otpauth 链接（`totpCode` / `totpRemain` / `totpUri` / `randomTotpSecret`，RFC 6238 向量验证） |
| `ipnum` | ipnum | 文件与开发 | IPv4 ↔ 十进制整数（`net-tools.parseIpv4` / `formatIpv4`） |
| `subnet` | subnet | 文件与开发 | CIDR 或点分掩码：网段、广播、掩码、通配、主机范围与数量；支持 /0 /31 /32 与 `ip/255.255.255.0`（`parseSubnet`） |
| `iprange` | iprange | 文件与开发 | 起止 IPv4 展开为尽量少的 CIDR（最多 64 条）（`expandIpv4Range`） |
| `ipv6ula` | ipv6ula | 文件与开发 | RFC 4193 `fd00::/8` 下随机 /48（`randomIpv6Ula`） |
| `macgen` | macgen | 文件与开发 | 5 个本地管理、单播的随机 MAC（`randomMac`） |
| `randport` | randport | 文件与开发 | 随机端口：临时 / 用户 / 全部范围，去重升序（`randomPorts`） |
| `basicauth` | basicauth | 文件与开发 | HTTP Basic 认证令牌与请求头，支持 UTF-8（`basicAuthHeader`） |

代码结构变化：

- `packages/file-tools` 新增 `encoding.ts`、`color.ts`、`crypto.ts`，`generate.ts` 追加 `createUlid`。
- 新包 `packages/net-tools`（`@haoyang/net-tools`，MIT）：`ipv4.ts`、`random.ts`；无第三方依赖（AES / HMAC / TOTP 使用浏览器标准 WebCrypto）。
- Web 端新增 14 个 Vue 组件；`catalog.ts` 由 36 项增至 **50 项：47 个可用 + 3 个规划中**。
- 三语：从旧站词典迁移 14 个工具，补少量 `inputPlaceholder` / `output` / `failed` / `toNum` / `toIp` / `amount` / `unit` / `copy` 键；zh-CN 文案 358 → **453 条**。
- 样式：`packages/ui/src/styles.css` 新增 `.hy-swatches` / `.hy-swatch` 色板样式。
- 测试：84 → **111 个**（新增 file-tools 14 个 + net-tools 13 个）。

与旧站实现的有意差异：

- `parseSubnet` 额外接受 `ip/255.255.255.0` 形式；
- `randomPorts` 使用拒绝采样避免取模偏差；
- TOTP 认证器链接使用自有品牌 `HaoyangToolbox`（旧站写 VOMCOM）；
- AES 密码错误 / 密文过短给出统一失败提示；`ipnum` 按钮改为明确的 `IPv4 → 数字` / `数字 → IPv4`。

验收与体积：

- `pnpm verify` 全绿：i18n 453 条 / 50 工具、typecheck、111 tests、Web 构建。
- 无头 Chrome 交互验收 **16/16 通过**：首页 50 张卡片（47 可用 + 3 规划）、搜索 IPv6、进制换算与非法输入、2 GB 字节换算、#ff0000 颜色转换、AES 加密→解密回环与缺密码提示、HMAC 与 `node:crypto` 一致、5 个合法 ULID、TOTP 6 位口令 + otpauth + 更换密钥、IP 双向转换、子网 /24 与非法输入、CIDR 展开 4 段与倒序报错、ULA 重新生成、MAC 合法性、端口范围、Basic ASCII / UTF-8 头。
- 体积：首页主包 233.1 KB（gzip 83.6 KB，较上批 +3.9 KB，来自目录与三语文案）；新工具分包均 1–4 KB，无新增重型依赖。

### 3.3 批次 4a · 图片处理（v0.5.0 开发中，已完成 8 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 新增能力 |
|---|---|---|---|
| `imginfo` | imginfo | 图片处理 | 文件名、体积、MIME、像素、化简比例（如 16:9）、百万像素（`image-tools.imageAspect`） |
| `imgflip` | imgflip | 图片处理 | 左右镜像 / 上下翻转，导出 PNG |
| `imgturn` | imgturn | 图片处理 | 左转 / 右转 90°、水平 / 垂直翻转、灰度（Canvas `getImageData` 亮度公式） |
| `imgresize` | imgresize | 图片处理 | 宽高输入 + 锁定比例 + 400 / 800 / 1080 / 1920 最长边预设，导出 JPEG 0.92，上限 8000px |
| `imgcrop` | imgcrop | 图片处理 | X / Y / 宽 / 高数值裁剪 + 比例预设（1:1、4:3、3:4、16:9、9:16）+ 圆形透明 PNG；自动夹取到图片边界 |
| `imgborder` | imgborder | 图片处理 | 4–80px 纯色边框（取色器），画布向外扩展 |
| `imground` | imground | 图片处理 | 0–50 圆角比例（按短边换算半径），导出带透明角的 PNG，`roundRect` 不可用时退回 `arcTo` |
| `imgfilter` | imgfilter | 图片处理 | 亮度 / 对比度 / 饱和度 / 褪色 / 反相 / 色相 六项实时滤镜 + 重置 |

代码结构变化：

- `packages/image-tools` 新增 `imageAspect(width, height)`（比例、百万像素）与 `ImageAspect` 类型。
- Web 端新增 `useImageTool.ts` 组合式函数（选图、8–20 MB 大小校验、预览、下载、清理），8 个组件共用；`imageRuntime.ts` 保持原有 `loadImageFile` / `canvasToBlob` / `triggerDownload`。
- `catalog.ts` 由 50 项增至 **58 项：55 个可用 + 3 个规划中**；图片处理 4 → 12 个。
- 三语：从旧站词典迁移 8 个工具，补 `imgcrop` 的 `x/y/width/height/apply` 与公共按钮 `badImage` / `choose` / `rechoose` / `reset`；zh-CN 文案 453 → **525 条**。
- 测试：111 → **113 个**（新增 `imageAspect` 2 个用例）。

与旧站实现的有意差异：

- 图片裁剪由“拖拽框选”改为数值输入 + 比例预设 + 圆形勾选（更容易精确控制与键盘操作，也不依赖指针事件）；
- 图片缩放沿用旧站逻辑，但把输入统一 clamp 到 1–8000 并保证 `number` 输入被安全转换；
- 新增共用 `useImageTool`，统一错误提示（`common.tool.badImage`）与清理逻辑。

验收与体积：

- `pnpm verify` 全绿：i18n 525 条 / 58 工具、typecheck、113 tests、Web 构建。
- 无头 Chrome 上传真实 1024×1024 PNG 交互验收 **9/9 通过**：首页 58 张卡片（55 可用 + 3 规划）、图片信息（1024×1024 / 1:1 / 1.05MP）、翻转两个方向预览、旋转 + 灰度、缩放锁定 1024×1024 → 400×400、裁剪 200×100、加边 1072 → 1104、圆角可下载、滤镜亮度 150 后重置回 100。
- 体积：首页主包 242.1 KB（gzip 86.1 KB，较上批 +2.5 KB）；8 个图片工具分包各 1–3.5 KB，无新增依赖。

剩余（批次 4b，待后续）：PDF 系列（pdfmerge、pdfsplit、imgtopdf、pdfimg、pdfpage、pdfturn、pdfmark、pdfpass、pdftxt、txtpdf）、二维码 / 条码（qr、qrscan、wifiqr、barcode）、EXIF（exif）、水印（watermark）、拼接 / 切图（imgjoin、imggrid、imgsplit）、证件照（idphoto）、打码（imgmosaic）、文字图（textimg）、支付码（payqr）等，需要引入 `pdf-lib`、`pdfjs-dist`、`jsqr`、`jsbarcode`、`exifr` 等宽松许可依赖。

### 3.4 批次 4b-1 · 媒体工具（v0.6.0 开发中，已完成 11 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 新增能力 |
|---|---|---|---|
| `qr` | qr | 图片处理 | 文本 / 链接生成二维码 PNG，可选容错级别 L/M/Q/H（`uqr` 编码 + Canvas 绘制） |
| `wifiqr` | wifiqr | 图片处理 | Wi-Fi 配置二维码：WPA/WEP/开放网络、隐藏网络，自动转义 `\ ; , : "`，显示载荷并复制 |
| `qrscan` | qrscan | 图片处理 | 上传图片识别二维码内容（`jsqr` 解码 + Canvas 像素），识别失败给明确提示 |
| `barcode` | barcode | 图片处理 | CODE128 / CODE39 / EAN13 / EAN8 / UPC / ITF 六种格式（`jsbarcode` 渲染 SVG），可下载 SVG，非法内容提示 |
| `watermark` | watermark | 图片处理 | Canvas 文字水印：五个位置、透明度 0.15–0.9、描边保证可读，导出 JPEG |
| `exif` | exif | 图片处理 | 读取 EXIF（`exifr`，键与值翻译），最多展示 80 项；无 EXIF 时明确提示 |
| `imggrid` | imggrid | 图片处理 | 3×3 九宫格切图，点单张下载或全部下载（间隔 180ms 避免浏览器拦截） |
| `imgjoin` | imgjoin | 图片处理 | 最多 4 张图横 / 竖拼接，按最长边等比缩放对齐（`joinLayout`），导出 PNG |
| `imgsplit` | imgsplit | 图片处理 | 上下 / 左右切成 2–8 张（`splitRects`），点单张下载或全部下载 |
| `imgmosaic` | imgmosaic | 图片处理 | 数值框选区域 + 6–48 格马赛克（`mosaicImageData`），可连续遮多块；旧站为拖拽框选 |
| `idphoto` | idphoto | 图片处理 | 六种证件照规格 × 300/350/600 DPI，按比例裁切 + 上下取景滑块（`coverCropRect`），导出 JPEG |

代码结构变化：

- `packages/image-tools` 新增 `media.ts`：`qrMatrix`（`uqr` 依赖，MIT）、`wifiQrPayload`、`idPhotoPixels` / `ID_PHOTO_SIZES`、`coverCropRect`、`mosaicImageData`、`gridRects`、`splitRects`、`joinLayout`；新增 `media.test.ts` 10 个用例（QR 矩阵、Wi-Fi 转义、证件照像素、裁切、网格、马赛克、拼接布局）。
- Web 端新增 `qrRuntime.ts`（`qrPngDataUrl`）与 11 个组件；`packages/ui/src/styles.css` 新增 `.hy-qr-box` / `.hy-qr-img` / `.hy-svg-box` / `.hy-check` / `.hy-tiles` / `.hy-tile` / `.hy-grid-4` / `.hy-mini-field`。
- 新增依赖：`uqr@0.1.3`（MIT）、`jsqr@1.4.0`（Apache-2.0）、`jsbarcode@3.12.3`（MIT）、`exifr@7.1.3`（MIT）。
- `catalog.ts` 由 58 项增至 **69 项：66 个可用 + 3 个规划中**；图片处理 12 → 23 个。
- 三语：从旧站词典迁移 11 个工具，补 `qr.ecc`、`wifiqr.payload`、`imgmosaic.rect/x/y/width/height/invalid`，改写 `imgmosaic.hint` 与 `idphoto.hint`（去掉对不存在的“证件照换底色”的引用）；zh-CN 文案 525 → **621 条**。
- 测试：113 → **123 个**。

与旧站实现的有意差异：

- 二维码默认示例不再使用旧站域名，组件初始为空由用户输入；容错级别可选；
- 图片打码由“在图上拖拽框选”改为数值坐标 + 尺寸输入（可键盘操作、可精确控制，支持连续遮多块）；
- 九宫格 / 长图切割的“全部下载”仍按 180ms 间隔触发，避免浏览器批量下载拦截；
- 条形码格式保留旧站六种，未引入额外格式。

未并入：`payqr`（收款码合并）依赖服务端短链接与扫码 App 跳转，纯前端无法实现，留待桌面端 / 可选本地服务阶段；`textimg` 仍在剩余清单。

验收与体积：

- `pnpm verify` 全绿：i18n 621 条 / 69 工具、typecheck、123 tests、Web 构建。
- 无头 Chrome 真实交互验收 **14/14 通过**：首页 69 张卡片（66 可用 + 3 规划）、二维码生成 PNG（533px）、Wi-Fi 载荷与二维码、上传刚生成的二维码识别回原链接、条形码 SVG（44 段）、EAN-13 合法 / 非法输入、水印预览、EXIF 解析或空提示、九宫格 9 张、两张图拼接、长图 3 → 4 张、打码连续两次、证件照 295×413。
- 体积：首页主包 254.8 KB（gzip 89.9 KB）；按需分包：`QrTool` 2.2 KB、`WifiQrTool` 3.6 KB、`WatermarkTool` 4.1 KB、`BarcodeTool` 65.8 KB（gzip 12.5 KB）、`QrScanTool` 132.3 KB（gzip 48.7 KB）。

### 3.5 批次 4b-2 · PDF 工具（v0.7.0 开发中，已完成 10 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 新增能力 |
|---|---|---|---|
| `pdfmerge` | pdfmerge | 文件与开发 | 最多 10 份 PDF 合并（`mergePdfs`），显示合并后页数；示例可一键生成两份示例合并 |
| `pdfsplit` | pdfsplit | 文件与开发 | 按起止页拆出范围（`splitPdf`），加载后自动显示总页数并默认全选 |
| `imgtopdf` | imgtopdf | 文件与开发 | 最多 12 张 JPG / PNG（其他格式先经 Canvas 转 JPG）每张一页 A4（`imagesToPdf`），留 36pt 边距等比居中 |
| `pdfimg` | pdfimg | 文件与开发 | pdf.js 渲染指定页为 PNG（最长边上限 3600px，最多 40 页），改页码点“转换”重渲染 |
| `pdfturn` | pdfturn | 文件与开发 | 整份 PDF 旋转 90 / 180 / 270°（`rotatePdf`），可连续旋转并归一化角度 |
| `pdfmark` | pdfmark | 文件与开发 | 文字画成 1200×1200 斜向透明 PNG（支持中文），再以 8–60% 透明度铺在每页中央（`stampPngOnPdf`） |
| `pdfpass` | pdfpass | 文件与开发 | 设置打开密码（`encryptPdf`，用户密码 = 所有者密码），校验非空与两次一致 |
| `txtpdf` | txtpdf | 文件与开发 | 文字按 A4（1191×1684 画布）逐字折行分页后嵌入 PDF（`wrapLines` + `pngPagesToA4Pdf`），最多 40 页 |
| `pdftxt` | pdftxt | 文件与开发 | pdf.js `getTextContent` 抽取文字，按 y 聚行、按 x 排序（`itemsToText`），可复制 / 下载 TXT |
| `pdfpage` | pdfpage | 文件与开发 | 每页加页码（`stampPageNumbers`）：底部居中 / 右下 / 顶部居中、可选“当前页 / 总页数”、起始页码 1–9999 |

代码结构变化：

- 新增包 `packages/pdf-tools`（`@haoyang/pdf-tools`，MIT）：`mergePdfs`、`pdfPageCount`、`splitPdf`、`imagesToPdf`、`makeSamplePdf`、`stampPageNumbers`、`rotatePdf`、`stampPngOnPdf`、`pngPagesToA4Pdf`、`encryptPdf`、`wrapLines`、`itemsToText`，以及 `index.test.ts` 8 个用例（示例生成、合并/拆页/非法范围、旋转归一化、页码、加密后 pdf-lib 拒绝普通打开、图片 / 整页 PDF、折行、文本聚行）。
- Web 端新增 `pdfRuntime.ts`：pdf.js worker 通过 `pdfjs-dist/build/pdf.worker.min.mjs?url` 由 Vite 打包为静态资源；提供 `renderPdfPage`、`extractPdfText`、`blobToPdfImage`、`stampTextPng`、`textToPngPages`、`pdfFileBlob`、`isPdfError`。
- 新增依赖：`@cantoo/pdf-lib@2.11.1`（MIT，pdf-lib 维护分支，支持加密）、`pdfjs-dist@6.5.438`（Apache-2.0，仅渲染与文字提取用，动态 import 按需加载）。
- `catalog.ts` 由 69 项增至 **79 项：76 个可用 + 3 个规划中**；文件与开发 25 → 35 个。
- 三语：从旧站词典迁移 10 个工具，`common.tool.actions` 新增 `working`（处理中…）；zh-CN 文案 621 → **695 条**。
- 测试：123 → **131 个**。

与旧站实现的有意差异：

- 旧站“PDF 加密”单独依赖 `@cantoo/pdf-lib`、其余工具依赖 `pdf-lib`；本仓库统一使用 `@cantoo/pdf-lib`（API 兼容且支持加密），只保留一份 PDF 库。
- 旧站 worker 通过 postinstall 复制到 `public/pdf.worker.min.mjs`；本仓库改用 Vite `?url` 导入，构建产物带内容哈希，GitHub Pages 子路径下也能正确加载。
- 旧站示例水印文字是 `VOMCOM`、示例电话 `138 0000 0000` 等品牌占位，本仓库改为 `HAOYANG` / `Haoyang Toolbox`。
- 页数上限（40 页）与单文件 20MB 限制与旧站一致。

验收与体积：

- `pnpm verify` 全绿：i18n 695 条 / 79 工具、typecheck、131 tests、Web 构建。
- 无头 Chrome 真实交互验收 **11/11 通过**：首页 79 张卡片（76 可用 + 3 规划）、合并示例得 2 页、上传 3 页 PDF 拆 2–3 页、PDF 转图片第 1 页后再渲染第 2 页、旋转 90°、加水印、加密（两次不一致报错 → 一致成功）、文字转 PDF、提取文字含 “Haoyang Toolbox sample page 1 / Page number 3 of 3”、加页码、PNG 转 PDF。
- 体积：首页主包 266.0 KB（gzip 92.9 KB）；PDF 按需分包：`pdfRuntime` 572 KB（pdf.js 主库）、`pdf` 444 KB（@cantoo/pdf-lib）、`pdf.worker.min` 1.27 MB（仅打开 PDF 工具时加载）；10 个 PDF 工具组件各 2.6–4.0 KB。

剩余（批次 5 起）：生活计算 / 财税 / 农历扩展（loan、tax、compound、社保公积金、almanac、jieqi、ganzhi、workday 等）、联网查询类（部分本地校验可纯前端：idcard、bankcard、usci、plate、isbn、vin、ean、imei、fapiao、adcode、hanzi、hotline、macoui、areacode、zip 等）、开发辅助剩余（decode、base64、json、js、css、html、filehash、chmod、urlparse、xml、jsondiff、crongen、mask）、趣味类（22 个），以及目录 / admin / pay 不并入。

### 3.6 批次 5 · 生活计算（v0.8.0 开发中，已完成 15 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 公式 |
|---|---|---|---|
| `bmi` | bmi | 生活计算 | 身高体重 → BMI 与 WHO 成人分档（偏瘦 / 正常 / 超重 / 肥胖） |
| `bodyfat` | bodyfat | 生活计算 | 美国海军围度公式（男：腰、颈；女：加臀围），范围 1–75% |
| `tdee` | tdee | 生活计算 | Mifflin-St Jeor 基础代谢 × 5 档活动系数，给出维持 / 减脂 −500 / 增肌 +300 千卡 |
| `ideal` | ideal | 生活计算 | Broca 公式（男 0.9 / 女 0.85）+ BMI 18.5–24（中国）与 24.9（WHO）对应体重 |
| `whr` | whr | 生活计算 | 腰围 / 臀围与分档（男 0.9 / 1.0，女 0.8 / 0.85） |
| `unit` | unit | 生活计算 | 长度 8 种、重量 6 种、温度 3 种、面积 5 种单位互转，按类别联动下拉 |
| `percent` | percent | 生活计算 | 四种模式：a% 的 b、加价、打折、a 占 b 的百分比 |
| `age` | age | 生活计算 | 周岁 / 月 / 日、总天数、下一个生日（2 月 29 日按平年 2 月 28 日）与剩余天数 |
| `loan` | loan | 生活计算 | 等额本息 / 等额本金：首月、末月、利息合计、还款总额、期数 |
| `compound` | compound | 生活计算 | 复利 + 每期定投，年 / 季 / 月计息，给出到期本息、投入合计、收益、期数 |
| `tip` | tip | 生活计算 | 账单 × 小费比例，按人数均分 |
| `splitbill` | splitbill | 生活计算 | 以分为单位均分，余数人数多付 1 分并提示 |
| `pace` | pace | 生活计算 | 距离 / 用时 / 配速三选一求解，配速支持 `5:00` 或 `5` |
| `readtime` | readtime | 生活计算 | 中文 400 字/分、英文 200 词/分；朗读中文 200、英文 130；不足 1 分钟显示秒 |
| `ppi` | ppi | 生活计算 | √(宽² + 高²) / 对角线英寸，附百万像素与化简宽高比，四个常见设备预设 |

代码结构变化：

- 新增包 `packages/life-tools`（`@haoyang/life-tools`，MIT，无第三方依赖）：`convertUnit` / `unitsFor`、`calcBmi`、`bodyFatNavy`、`calcTdee` / `TDEE_ACTIVITY`、`idealWeight`、`waistHip`、`calcPercent`、`ageParts` / `nextBirthday` / `parseIsoDate` / `formatIsoDate`、`calcLoan`、`calcCompound`、`calcTip`、`splitBill`、`calcPace` / `parsePace` / `formatPace`、`estimateReadTime`、`calcPpi`；`index.test.ts` 16 个用例。
- **新增工具分类 `life`（生活计算）**：`packages/core` 的 `ToolCategory` 增加 `life`，`common.json` 三语补 `categories.life`（生活计算 / 生活計算 / Everyday），`CATEGORY_ORDER` 放在「文件与开发」之后。
- Web 端新增 15 个组件；`catalog.ts` 由 79 项增至 **94 项：91 个可用 + 3 个规划中**；生活计算 15 个。
- 三语：从旧站词典迁移 15 个工具，`unit` 的 `cat.*` / `u.*` 点号键展开为嵌套对象；zh-CN 文案 695 → **904 条**。
- 测试：131 → **147 个**。

与旧站实现的有意差异：

- 单位换算切换类别时自动重置「从 / 到」为单位列表前两项（旧站组件同样处理）；
- 金额与结果按两位小数展示，比例保留两位；输入校验沿用旧站上下限；
- 全部为纯前端计算，无任何联网与第三方依赖；健康 / 金融结果均标注“仅供参考”。

验收与体积：

- `pnpm verify` 全绿：i18n 904 条 / 94 工具、typecheck、147 tests、Web 构建。
- 无头 Chrome 真实交互验收 **16/16 通过**：首页 94 张卡片（91 可用 + 3 规划）、BMI 22.5 → 21.2、体脂 16.9%、基础代谢 1649 / 2556 千卡、标准体重 63.0 kg、腰臀比 0.75 较低、1 km → 1000 米与 100 ℃ → 212 ℉、百分比 30 与 25%、年龄页字段齐全、房贷等额本息 5307.xx 与等额本金 6861.11 / 2789.xx、复利 162889.46、小费 10.00 / 110.00、AA 33.33 与分币 33.34、配速 5:00、阅读时间约 1 秒、PPI 141.2（24″ → 91.8）。
- 体积：首页主包 286.5 KB（gzip 约 97 KB，随目录与文案增长）；15 个工具组件各 1.7–3 KB，无新增依赖。

剩余（批次 6 起）：财税 / 社保公积金（tax、vat、gjj、shebao、taxfull、bonus、otpay、courtfee、yinhuashui、qishui、cunkuan、shoufu 等，公式需逐项复核）、农历扩展（jieqi、ganzhi、shengxiao、lunar、almanac、holiday、workday、buqi、xianxing）、联网查询类（部分本地校验可纯前端：idcard、bankcard、usci、plate、isbn、vin、ean、imei、fapiao、adcode、hanzi、hotline、macoui、areacode、zip 等）、开发辅助剩余（decode、base64、json、js、css、html、filehash、chmod、urlparse、xml、jsondiff、crongen、mask）、趣味类（22 个）、更多生活工具（datecalc、weeknum、timezone、water、sleep、steps、gpa、shoesize、unitprice、numfmt 等）；目录 / admin / pay 不并入。

### 3.7 批次 6 · 本地校验与节气（v0.9.0 开发中，已完成 8 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `idcard` | idcard | 生活计算 | 15 / 18 位身份证：GB 11643 校验位、GB/T 2260 地区码（省 / 市 / 区三级路径）、真实出生日期与性别；离线不查档案 |
| `bankcard` | bankcard | 生活计算 | Luhn 校验 + 卡组织识别（Visa / Mastercard / 银联 / Amex / JCB / Discover / Diners），支持空格与连字符 |
| `usci` | usci | 生活计算 | GB 32100 统一社会信用代码 18 位校验位（31 进制权重），给出正确校验位 |
| `plate` | plate | 生活计算 | 内地车牌格式：普通 7 位、新能源小型（D/F 前置）、新能源大型（D/F 末位）、港澳（粤Z…港澳），支持 `·` / `-` / 空格归一化 |
| `isbn` | isbn | 生活计算 | ISBN-10 / ISBN-13 校验位与 ISBN-10 → ISBN-13 转换，支持连字符 |
| `vin` | vin | 生活计算 | 17 位 VIN（不含 I / O / Q）校验位、WMI 前三位 |
| `jieqi` | jieqi | 传统文化 | 公历年 24 节气列表（`culture-tools.jieQiYear`）、下一个节气倒计时与当前节气段，可切换上一年 / 今年 / 下一年 |
| `tax` | tax | 生活计算 | 工资薪金累计预扣试算：起征点 5000 元/月、七级税率表，给出本月个税、累计个税、累计应纳税所得额与适用税率 |

代码结构变化：

- `packages/life-tools` 新增 `validators.ts`（身份证 / 银行卡 / 统一社会信用代码 / 车牌 / ISBN / VIN）与 `tax.ts`（`calcSalaryTax`、`TAX_BRACKETS`），以及 `idcard-regions.json`（GB/T 2260 地区表，约 90 KB，来自旧站 `src/lib/idcard-regions.json`，数据源标注 MIT `gb-t-2260`）。
- `packages/culture-tools` 新增 `jieqi.ts`（`jieQiYear`、`nextJieQi`、`currentJieQi`、`TERM_NAMES`）与 `jieqi.test.ts`（2 个用例）。
- 新增测试：`validators.test.ts`（身份证 15/18 位、银行卡、USCI、车牌、ISBN、VIN、个税，共 9 个用例）与 `jieqi.test.ts`。
- `catalog.ts` 由 94 项增至 **102 项：99 个可用 + 3 个规划中**；生活计算 15 → 22 个，传统文化 1 → 2 个。
- 三语：从旧站词典迁移 8 个工具；zh-CN 文案 904 → **1009 条**。
- 测试：147 → **158 个**。

与旧站实现的有意差异：

- **修正旧站节气年份错位**：tyme4ts 的节气年以冬至为起点（`SolarTerm.fromName(2025, "冬至")` 得到 2024-12-21），旧站直接按公历年展示会把冬至显示到上一年；本仓库若发现日期年份小于目标年则取下一节气年的同名节气，保证 24 个节气都落在所选公历年内（2025 年：小寒 2025-01-05 … 冬至 2025-12-21）。
- 车牌工具未移植旧站的「省份简称对照表 / 地区提示」数据（`plate-regions.ts` 与 4 个文案键保留未用），只做格式与类型校验，避免再引入一张地区数据表。
- 身份证地区表仅用于展示地区路径，不做联网实名核验；页面上明确提示「仅校验号码规则与地区码」。

验收与体积：

- `pnpm verify` 全绿：i18n 1009 条 / 102 工具、typecheck、158 tests、Web 构建。
- 无头 Chrome 真实交互验收 **9/9 通过**：首页 102 张卡片（99 可用 + 3 规划）、身份证 `110101199001011237` → 东城区 / 1990-01-01 / 男、改错校验位报“不正确”、Visa `4532 0151 1283 0366` 通过且 `…367` 提示 Luhn 未通过、USCI `91350100M000100Y43` 通过 / `…44` 给出正确校验位 3、`京A12345` 普通号牌与 `粤B·D12345` 新能源小型、ISBN-10 `0-306-40615-2` → ISBN-13 `9780306406157`、VIN `1M8GDM9A2KP042788` 通过 / 改 X 后提示不正确且期望位为 2、节气 2025 年 24 行含立春 2025-02-03 与冬至 2025-12-21 且“今年”回到 2026、个税 20000 / 3000 / 2000 第 1 月 → 300.00 与 3%。
- 体积：首页主包 298.4 KB（gzip 111.8 KB）；8 个工具组件各 1–3 KB；身份证地区表随 `idcard` 工具按需加载，不影响首页。

剩余（约 189 个）：财税 / 社保公积金（vat、gjj、shebao、taxfull、bonus、otpay、courtfee、yinhuashui、qishui、cunkuan、shoufu 等）、农历扩展（ganzhi、shengxiao、lunar、almanac、holiday、workday、buqi、xianxing）、更多生活计算（datecalc、weeknum、timezone、water、sleep、steps、gpa、shoesize、unitprice、numfmt、bjtime、coord、lorem、slugify、roman、contrast、nato、binary、mime、keycode、useragent、utm 等）、联网查询类（whois、dns、http、icp、phone、zip、areacode、macoui、pubdns、iptoolbox、onthisday、kuaidi、travelid、hotline、chengyu、fapiao、adcode、hanzi、weather、ip、fx、dog、cat、bingpic 等，需桌面端或可选本地服务）、开发辅助剩余（decode、base64、json、js、css、html、filehash、chmod、urlparse、xml、jsondiff、crongen、mask）、趣味类 22 个；目录 / admin / pay 不并入。

### 3.8 批次 7 · 财税、干支生肖与更多生活计算（v0.10.0 开发中，已完成 15 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 公式 |
|---|---|---|---|
| `vat` | vat | 生活计算 | 增值税换算：含税→不含税、不含税→含税，预设 13 / 9 / 6 / 3 / 1% + 自定义税率（0–20%） |
| `gjj` | gjj | 生活计算 | 公积金粗算：基数 ×（单位% + 个人%）= 月缴，×12 年缴；可选「余额 × 倍数」与「基数 × 倍数」贷款粗算 |
| `shebao` | shebao | 生活计算 | 五险缴存粗算：养老 / 医疗 / 失业 / 工伤 / 生育五项比例可编辑，输出每项单位 / 个人月缴与合计 |
| `gpa` | gpa | 生活计算 | 百分制 → 4.0 制（90+ 4.0、85 3.7 … 60 1.0），按「课名 分数 学分」逐行加权 |
| `shoesize` | shoesize | 生活计算 | 欧码 / 英码 / 美码男 / 美码女 / 中国毫米码对照（35–48 共 14 档），按最接近一档匹配 |
| `water` | water | 生活计算 | 每日饮水：体重 × 35 ml，勾选运动再加 400 ml，附 250 ml 杯数 |
| `sleep` | sleep | 生活计算 | 90 分钟睡眠周期（入睡约 14 分钟）：6 / 5 / 4 / 3 轮，支持「现在睡→几点起」与「几点起→几点睡」 |
| `steps` | steps | 生活计算 | 步数 → 公里（步数 × 步长 ÷ 100000）与千卡（步数 × 0.04 × 体重/70） |
| `datecalc` | datecalc | 生活计算 | 三段式：两日相差（天 / 年月日 / 工作日）、按日 / 周 / 月 / 年 / 工作日推算、按出生日期算年龄 |
| `weeknum` | weeknum | 生活计算 | ISO 周（如 2026-W52）、星期、当年第几天与剩余天数 |
| `timezone` | timezone | 生活计算 | 13 个时区互转（date-fns-free，Intl 迭代求墙上时间），输出两地时间与 UTC 时刻 |
| `numfmt` | numfmt | 生活计算 | 千分位分组（保留最多 8 位小数）+ 万元换算 |
| `unitprice` | unitprice | 生活计算 | 两件商品按每 100 克单价比较，差值 < 0.005 判定「差不多」 |
| `ganzhi` | ganzhi | 传统文化 | 公历年 ↔ 干支互查：(年−4) mod 60，显示天干 / 地支 / 生肖，或按六十甲子列邻近年份 |
| `shengxiao` | shengxiao | 传统文化 | 公历年 ↔ 生肖互查：(年−4) mod 12，或按 12 生肖列邻近年份 |

代码结构变化：

- `packages/life-tools` 新增 `finance.ts`（`calcVat` / `VAT_RATES`、`calcGjj`、`calcShebao` / `SHEBAO_DEFAULT_RATES`）与 `misc.ts`（`dailyWater`、`stepStats`、`calcGpa` / `scoreToGpa`、`matchShoe` / `SHOE_ROWS`、`unitPrice`、`groupNumber`、`weekInfo`、`sleepPlan`、`addDays/addMonths/addYears/addWorkdays/countWeekdays`、`TIME_ZONES` / `convertTimeZone`）。
- `packages/culture-tools` 新增 `ganzhi.ts`（`ganzhiOfYear`、`yearsOfGanzhi`、`shengxiaoOfYear`、`yearsOfShengxiao`、`ALL_GANZHI`、`SHENGXIAO`）。
- 新增测试 `packages/culture-tools/src/ganzhi.test.ts`（3 个）与 `packages/life-tools/src/batch7.test.ts`（13 个）。
- `catalog.ts` 由 102 项增至 **117 项：114 个可用 + 3 个规划中**；生活计算 22 → 35 个，传统文化 2 → 4 个。
- 三语：从旧站词典迁移 15 个工具（`shengxiao.a.*`、`shebao.i.*`、`timezone.z.*` 点号键展开为嵌套对象）；zh-CN 文案 1009 → **1223 条**。
- 测试：158 → **174 个**。

与旧站实现的有意差异：

- 干支不再依赖旧站 `lunar.ts` 的 `yearGanZhi`，直接按 `(year-4) mod 60` 计算，与生肖工具同一纪年起点（旧站注释所述口径），不按春节 / 立春分界；
- 时区换算同样用 `Intl.DateTimeFormat` 迭代 4 轮求墙上时间，不引入 date-fns / luxon；
- 睡眠工具的跨日标记按日期差显示 `+1` / `-1`（旧站只显示时间）；
- 财税、社保、公积金页面均带“示例公式 / 以当地政策为准”提示，默认比例是常见示例。
- 踩坑：公积金可选字段原写 `balance.value.trim()`，但 `type="number"` 下 Vue 会把 `v-model` 值转成 number，`.trim` 不存在导致组件报错；改为 `String(v).trim()` 的 `optional()` 辅助并通过验收。

验收与体积：

- `pnpm verify` 全绿：i18n 1223 条 / 117 工具、typecheck、174 tests、Web 构建。
- 无头 Chrome 真实交互验收 **16/16 通过**：首页 117 张卡片（114 可用 + 3 规划）、干支 2026 丙午马 / 甲辰含 2024、生肖 2026 马 / 龙含 2024、增值税 113↔100、公积金 700/700/1400/16800 与贷款 750000/100000、五险 1050.00/2670.00/3720.00、GPA 3.88/5、鞋码 260 mm、饮水 2450→2850、睡眠 4 行与 07:00→21:46、步数 5.60 km/297 kcal、日期计算 0 天与年龄、周数 2026-W52 星期三、时区上海 12:00→UTC 04:00、千分位 1,234,567.89/123.46、单价 2.00 vs 2.50→商品 A。
- 体积：首页主包 324.6 KB（gzip 122.1 KB）；15 个工具组件各 1–3 KB，无新增依赖。

剩余（174 个）：财税其余（taxfull、bonus、otpay、courtfee、yinhuashui、qishui、cunkuan、shoufu、insure、installment、wage、leave、retire、pp 等）、农历扩展（lunar、almanac、holiday、workday、buqi、xianxing、cnnum、cnunit 等）、更多生活（bjtime、coord、timezone 扩展、sleep/steps 已做、gpa 已做、shoesize 已做、unit 扩展、odds 等）、实用小工具（lorem、slugify、roman、contrast、nato、binary、mime、emailnorm、obfuscate、eta、listconv、keycode、useragent、meta、safelink、codepoint、device、utm、findrep、token、palette、aspect、htmlstrip、wordfreq、until、worldclock、mailto、untrack、vcard、ics、pomodoro 等）、联网查询类（26+ 个，需桌面端或本地服务）、开发辅助剩余 13 个、趣味类 22 个；目录 / admin / pay 不并入。

### 3.9 批次 8 · 农历扩展、日期工具与中文小工具（v0.10.0 开发中，已完成 12 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `almanac` | almanac | 传统文化 | 万年历：月历网格（周一起始，含节气 / 节日 / 法定假休班标记）+ 点选某日查看农历、年 / 月 / 日柱、宜忌、冲煞、值神、二十八宿、纳音、胎神、月相、吉凶神煞与 13 时辰宜忌（tyme4ts） |
| `holiday` | holiday | 生活计算 | 节假日年历：内置 2025 / 2026 国务院放假与调休安排（静态数据），月历着色 + 放假清单 + 下一个假期倒计时 |
| `workday` | workday | 生活计算 | 工作日计算：区间自然日 / 工作日 / 周末 / 放假 / 调休上班统计，可选是否套用国务院安排（2026-02 全月：28 自然日 → 含法定 16 个工作日，不含 20 个） |
| `cnnum` | cnnum | 文本处理 | 中文数字 ↔ 阿拉伯数字（±1 万亿内，支持「两」与「万 / 亿」口语写法），非法输入报错 |
| `cnunit` | cnunit | 生活计算 | 市制 / 公制换算：重量（kg / g / 斤 / 两）、面积（m² / 亩 / 公顷 / km²）、长度（m / cm / km / 里 / 尺 / 寸 / 丈），1 斤 = 500 g、1 亩 = 2000/3 m² |
| `star` | star | 传统文化 | 星座生肖：按公历月日划分西洋星座，生肖按农历年（春节）切换（2026-02-16 仍为乙巳蛇、02-17 起丙午马） |
| `ics` | ics | 生活计算 | 日历事件：生成 `BEGIN:VCALENDAR` / `VEVENT` 文本（UTC 时间戳、文本转义），支持复制或下载 `event.ics` |
| `worldclock` | worldclock | 生活计算 | 世界时钟：北京时间大时钟 + 13 个时区当前当地时间（每秒刷新，不访问外部接口），提供到校时页的链接 |
| `bjtime` | bjtime | 生活计算 | 北京时间 / 校时：以本机时钟换算 Asia/Shanghai，列出 UTC / 本机时区 / 校时偏移；网络校时请求 worldtimeapi.org（6 秒超时），失败时仍显示本地换算 |
| `sanbao` | sanbao | 生活计算 | 三包 / 七日无理由时效：按规则条目与购买 / 签收日算截止日（+7 天 / +15 天 / +1 年 / +3 年），或手机常见组合 7 退 / 15 换 / 1 年修 |
| `yimiao` | yimiao | 生活计算 | 儿童免疫规划时间表：14 个月龄节点、23 剂疫苗的本地示意表，按年龄或疫苗名筛选，三语名称与备注来自数据文件 |
| `xianxing` | xianxing | 生活计算 | 尾号限行说明：北京 / 天津 / 石家庄 / 廊坊 / 成都的工作日限行尾号静态示意表与免责声明（不接实时接口） |

代码结构变化：

- `packages/culture-tools` 新增 `almanac.ts`（`getAlmanacDay`、`getCalendarMonth`、`localTodayIso`）、`holidays.ts`（`DEFAULT_HOLIDAY_YEARS`、`HOLIDAY_YEARS`、`countWorkdays`、`getHolidayMonthView`、`nextHolidayFrom`、`isWorkday`、`holidaySchedule` 等）、`cnnum.ts`、`star.ts`（`westernSign`、`starOfDate`）、`cnunit.ts`、`sanbao.ts`、`xianxing.ts`、`yimiao.ts` + `yimiao-data.json`。
- `packages/life-tools` 新增 `ics.ts`（`buildIcs`、`parseDateTimeLocal`、`formatDateTimeLocal`）。
- 新增测试 `packages/culture-tools/src/batch8.test.ts`（12 个）与 `packages/life-tools/src/ics.test.ts`（2 个）。
- `catalog.ts` 由 117 项增至 **129 项：126 个可用 + 3 个规划中**；生活计算 35 → 44 个，传统文化 4 → 6 个，文本处理 17 → 18 个。
- 三语：从旧站词典迁移 12 个工具（`almanac.h.*`、`holiday.w.*`、`cnunit.u.*`、`xianxing.c.*` / `cityNote.*`、`sanbao.i.*` 等点号键展开为嵌套对象）；zh-CN 文案 1223 → **1452 条**。
- 测试：174 → **188 个**。

与旧站实现的有意差异：

- 旧站 `holiday` / `workday` 会 `fetch("/api/holidays")` 合并后台上传的假日表；本仓库无后端，改为完全内置 2025 / 2026 静态数据，并把提示文案中「后台上传合并」改为「纯本地数据」。
- `almanac` 不再显示旧站硬编码的「年 / 月 / 大小」中文拼接与「星期 X」单字，改用 `Intl.DateTimeFormat` 按当前语言格式化月份与星期；节日行对法定假名与节日名去重（避免「春节 · 春节」）；详情补充年柱 / 月柱 / 日柱字段。
- `bjtime` 校时请求增加 6 秒超时（AbortController），失败时仍只显示本地换算的北京时间并给出提示；`worldclock` 的「打开校时页」改为 hash 路由链接。
- `ics` 生成的 `PRODID` / `UID` 由旧站 `VOMCOM` 改为 `Haoyang Toolbox`；`parseDateTimeLocal` 改为严格校验（2 月 30 日、25:00 等返回 null）。
- `sanbao` 的截止日展示改用三语模板 `deadlineValue`，不再在组件里硬编码全角括号。
- `star` 的生肖按农历年（春节）切换，与旧站 Intl 农历口径一致；`almanac` 的干支年柱仍取 tyme4ts 的立春起算口径（与旧站一致）。
- 踩坑：`cnunit` 数值输入 `type="number"` 下 `v-model` 会把值转成 number，原写的 `value.trim()` 崩溃；改为 `String(value).trim()`，与批次 7 公积金工具同类问题。

验收与体积：

- `pnpm verify` 全绿：i18n 1452 条 / 129 工具、typecheck、188 tests、Web 构建。
- 无头 Chrome 真实交互验收 **15/15 通过**：首页 129 张卡片（126 可用 + 3 规划）；万年历 2026-12-23 十一月十五 / 丙午 / 辛未 / 安床 / 13 时辰、2026-02 35 格且 17 日为正月初一春节（节日行不重复）；节假日年历 2026-02 28 格 / 9 天放假 / 2 天调休 / 3 天周末；工作日 2026-02 含法定 28/16/3/9/2、不含 28/20/8/0/0 与顺序报错；中文数字 12345 ↔ 一万二千三百四十五、-105 负一百零五、非法报错；市制 1 斤 = 0.5 kg、2 斤 = 1 kg、1 亩 = 666.66666667 m²、1 里 = 0.5 km、空值报错；星座生肖 1990-09-15 处女座 / 马、2026-02-16 水瓶座 / 蛇、02-17 水瓶座 / 马；日历事件 2026-12-25 09:00 → 01:00Z / 10:30 → 02:30Z 与 SUMMARY / LOCATION / DESCRIPTION、结束早于开始报错；世界时钟 13 行与北京时间、校时页链接；北京时间 UTC / 本机 / +0 ms、清除偏移、网络校时失败回退；三包 online7 +7 天与手机组合 7 / 15 / 365 天、非法日期报错；免疫表 14 节点、搜「乙肝」3 组、无结果提示、清空恢复；尾号限行 5 行与成都切换。
- 体积：首页主包 343.2 KB（gzip 128.8 KB）；12 个新工具组件 1.3–9.0 KB（万年历最大，另有 5.9 KB 样式）；`culture-tools` 共享按需 chunk 225.8 KB（gzip 77.8 KB，含 tyme4ts 与免疫规划示意表），不影响首页主包。

剩余（162 个）：财税其余（taxfull、bonus、otpay、courtfee、yinhuashui、qishui、cunkuan、shoufu、insure、installment、wage、leave、retire、pp 等）、农历扩展剩余（lunar 旧版、buqi 经济补偿金等）、更多生活（coord、odds、unit 扩展等）、实用小工具（lorem、slugify、roman、contrast、nato、binary、mime、emailnorm、obfuscate、eta、listconv、keycode、useragent、meta、safelink、codepoint、device、utm、findrep、token、palette、aspect、htmlstrip、wordfreq、until、mailto、untrack、vcard、pomodoro 等）、联网查询类（26+ 个，需桌面端或本地服务）、开发辅助剩余 13 个、趣味类 21 个；目录 / admin / pay 不并入。

### 3.10 批次 9 · 实用小工具、文本与 SEO 标签（v0.10.0 开发中，已完成 16 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `lorem` | lorem | 文本处理 | 占位假文：1–8 段（核心上限 12）Lorem ipsum，每段 3 句，空行分隔 |
| `slugify` | slugify | 文本处理 | 网址别名：中文先转无调拼音，去重音、小写、非字母数字折叠为 `-`，最长 180 |
| `roman` | roman | 文本处理 | 罗马数字 ↔ 整数（1–3999）；拒绝 `IIII` 这类非规范写法并区分范围 / 非法两类错误 |
| `nato` | nato | 文本处理 | 电话拼读：字母 / 数字转 NATO 音标词（Alfa、Bravo…Zero…Nine），空白显示为 `/` |
| `binary` | binary | 文件与开发 | 文本 ↔ 二进制：UTF-8 每字节 8 位，解码校验长度（8 的倍数）与严格 UTF-8 |
| `mime` | mime | 文件与开发 | 文件类型：54 条常见扩展名 ↔ MIME 表，支持按扩展名（`png` / `.png`）或类型（`image/`）查找，最多 24 条 |
| `emailnorm` | emailnorm | 文本处理 | 邮箱规范化：小写化；Gmail / Googlemail 去点、去 `+` 标签并统一为 `gmail.com` |
| `obfuscate` | obfuscate | 文本处理 | 文本打码：字母 / 数字 / 汉字连续串保留首尾、中间换 `*`（1 字 → `*`，2 字 → 首字 `*`） |
| `eta` | eta | 生活计算 | 还要多久：按总量 / 已完成 / 已用分钟算进度、速度、剩余时间与预计完成时刻；0 进度只提示无法估算 |
| `listconv` | listconv | 文件与开发 | 名单转换：逐行 / 逗号 / JSON 数组 → JSON 数组、CSV、SQL 元组、逐行（CSV / SQL 转义） |
| `keycode` | keycode | 文件与开发 | 按键码：捕获 `keydown` 显示 `key` / `code` / `keyCode` / `location` / 修饰键与连按 |
| `useragent` | useragent | 文件与开发 | 浏览器标识：规则解析浏览器与版本、系统（Windows / iOS / Android / macOS…）、设备类型 |
| `meta` | meta | SEO 与运营 | 网页分享标签：title / description / og:* / twitter:card，属性值转义，空字段跳过 |
| `codepoint` | codepoint | 文本处理 | 字符码位：按码点列出字符（空白可见化）、`U+XXXX`、十进制与 UTF-8 十六进制字节，最多 200 个 |
| `aspect` | aspect | 图片处理 | 宽高比：最简比 + 小数，5 个预设比例联动高度，按宽度等比换算 |
| `htmlstrip` | htmlstrip | 文本处理 | 去掉网页标签：移除 script / style 与标签、解码常见实体（含十进制 / 十六进制）、压缩空白 |

代码结构变化：

- 新增第 12 个公共包 `packages/seo-tools`（`@haoyang/seo-tools`，MIT，无第三方依赖）：`buildMetaTags`。
- `packages/text-tools` 新增 `misc.ts`：`loremText`、`toSlug`（复用 `pinyin-pro`）、`toRoman` / `fromRoman`、`toNato`、`normalizeEmail`、`obfuscateText`、`stripHtml`、`inspectChars`。
- `packages/file-tools` 在 `encoding.ts` 新增 `textToBinary` / `binaryToText`，并新增 `mime.ts`（`MIME_ROWS` 54 条、`lookupMime`）。
- `packages/dev-tools` 新增 `list.ts`（`parseList` / `formatList`）与 `useragent.ts`（`parseUserAgent`）。
- `packages/life-tools` 的 `misc.ts` 新增 `etaCalc`；`packages/image-tools` 的 `geometry.ts` 新增 `ASPECT_PRESETS`、`aspectFromSize`、`sizeFromAspect`。
- 新增 6 个测试文件共 23 个用例：text-tools 8、file-tools 3、dev-tools 5、life-tools 2、image-tools 2、seo-tools 3。
- `catalog.ts` 由 129 项增至 **145 项：142 个可用 + 3 个规划中**；文本处理 18 → 26，文件与开发 35 → 40，图片处理 23 → 24，生活计算 44 → 45，SEO 与运营 0 → 1（首个可用 SEO 工具）。
- 三语：迁移 16 个工具，补 `binary.encode/decode`、`mime.ext/type`、`meta.sampleTitle/sampleDescription`；zh-CN 文案 1452 → **1549 条**。
- 测试：188 → **211 个**。

与旧站实现的有意差异：

- `slugify` 沿用 `pinyin-pro` 拼音算法与旧站默认示例「汉字转拼音 Hello World!」，行为一致。
- `binary` 解码把 `TextDecoder(fatal: true)` 的异常统一包装为 `invalid`，空输入或只含非 0/1 字符仍返回空串。
- `roman` 的 `fromRoman` 增加 1–3999 范围校验，`MMMM` 等越界写法同样拒绝。
- `mime` 完整保留旧站 54 条静态表与匹配逻辑（去前导 `*`、扩展名自动补点、空查询 12 条、最多 24 条）。
- `meta` 独立成 `seo-tools` 包；属性转义在旧站 `&` / `"` / `<` 基础上补 `>`。
- `keycode` 在组件卸载时移除 `keydown` 监听，切页后不再拦截按键。
- `eta` 的 `etaCalc` 增加可选 `now` 参数便于测试；组件把空输入按非法处理。
- `aspect` 的预设与换算逻辑从旧站组件移入 `image-tools` 包，`aspectFromSize` 对四舍五入后为 0 的尺寸同样报错。
- `obfuscate` 保持旧站「单字 `*`、两字首字 `*`」规则，而非简单的首尾保留。
- 踩坑：`EtaTool` 里 `Date.toLocaleString(locale)` 用了 `useI18n()` 的 `locale`（Ref），vue-tsc 报 TS2769，改为 `locale.value`。

验收与体积：

- `pnpm verify` 全绿：i18n 1549 条 / 145 工具、typecheck、211 tests、Web 构建。
- 无头 Chrome 真实交互验收 **17/17 通过**：首页 145 张卡片（142 可用 + 3 规划）；占位假文滑块 2 → 4 段；网址别名 `han-zi-zhuan-pin-yin-hello-world` / `ni-hao-2026`；罗马数字 2026 → MMXXVI、MCMXCIV → 1994、4000 与 IIII 报错；拼读 `Alfa One / Bravo ?`；二进制 `Hi` ↔ `01001000 01101001` 与奇数位报错；MIME `json` → `.json`、`image/` 9 条均为 `image/*`、`zzz` 空态；邮箱规范化 `adalovelace@gmail.com` 与 `user.name@example.com`；打码 `张* 1*********0 a*a@e*****e.c*m`；还要多久 65 / 35.0% / 0.88 每分钟 / 约 75 分钟、0 进度与 0 总量；名单 JSON / CSV / SQL 与非法 JSON 报错；按键码真实键入 `a` → `KeyA · 65` 与 Shift+A；UA 本机 Chrome / Windows 与 iPhone UA → Safari 17.5 / iOS 17.5 / Mobile；分享标签转义与 `summary_large_image`；码位 `中` → `U+4E2D` / 20013 / `e4 b8 ad`；宽高比 16:9 / 1.7778、4:3 → 1440、1280 → 960、32:25、0 报错；去标签 `欢迎来到 昊炀开源工具箱。 打开网站` 与实体 / script。
- 体积：首页主包 355.9 KB（gzip 133.7 KB）；16 个新工具组件 1.3–3.7 KB；`seo-tools` 随 `meta` 工具按需加载。

剩余（146 个）：财税其余（taxfull、bonus、otpay、courtfee、yinhuashui、qishui、cunkuan、shoufu、insure、installment、wage、leave、retire、pp 等）、农历扩展剩余（lunar 旧版、buqi 经济补偿金等）、更多生活（coord、odds、unit 扩展等）、实用小工具（findrep、token、palette、wordfreq、until、safelink、device、utm、mailto、untrack、vcard、pomodoro 等）、联网查询类（26+ 个，需桌面端或本地服务）、开发辅助剩余 13 个、趣味类 21 个；目录 / admin / pay 不并入。

### 3.11 批次 10 · 实用小工具、链接、时间与补遗（v0.10.0 开发中，已完成 15 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `caesar` | caesar | 文本处理 | 凯撒密码：A–Z 字母按 0–25 平移（ROT13 一键），中文、数字与符号不动 |
| `wordfreq` | wordfreq | 文本处理 | 词频统计：英文词（不分大小写）与单字汉字计数，按次数降序、同频字典序，最多 80 行；按 200 词/分与 300 字/分估算阅读时间 |
| `numeronym` | numeronym | 文本处理 | 数字缩写：≥4 字母的词缩成首尾 + 中间字数（internationalization → i18n），中文词与短词原样保留 |
| `token` | token | 文件与开发 | 随机令牌：hex / base64url / alnum 三种格式，长度 8–64（核心夹取 4–128）、1–20 条批量生成（`crypto.getRandomValues`） |
| `mailto` | mailto | 文件与开发 | 邮件链接：收件人 + Cc / Bcc / 主题 / 正文生成 `mailto:`，空格按 `%20` 编码 |
| `untrack` | untrack | 文件与开发 | 去掉追踪参数：删除 utm_*、fbclid、gclid、msclkid、mc_eid、spm 等，保留业务参数与锚点 |
| `vcard` | vcard | 文件与开发 | 电子名片：vCard 3.0（CRLF、转义 `\ , ;` 与换行），可复制或下载 `contact.vcf` |
| `safelink` | safelink | 文件与开发 | 安全链接还原：从 Outlook safelinks 的 `url` / `u` / `q` 参数逐层解码（最多 3 层），只接受 http(s) |
| `device` | device | 文件与开发 | 本机概况：浏览器 / 系统 / 语言 / 时区 / 屏幕 / 窗口 / 像素比 / 核心数 / 内存 / 触控点 / Cookie / 联网状态（仅本页显示） |
| `palette` | palette | 图片处理 | 配色方案：主色 → 互补、邻近 ±30°、三角 ±120°、分裂互补 ±150°，8 个色块 + 行文本一键复制 |
| `until` | until | 生活计算 | 距某天还有多久：每秒刷新，显示还没到 / 已经过去与天 / 时 / 分 / 秒 |
| `coord` | coord | 生活计算 | 经纬度 ↔ 度分秒：`39.9042, 116.4074` 与 `39°54'15.12"N` 互转，纬度 ±90、经度 ±180，秒进位 |
| `buqi` | buqi | 生活计算 | 经济补偿金：工作年限折算 N（整年 + 余下 ≥6 月计 1 月、<6 月计 0.5 月），N / N+1，可开高收入封顶（年限 ≤12、工资 ≤3× 社平） |
| `pomodoro` | pomodoro | 生活计算 | 番茄钟：25 分钟专注 / 5 分钟短休息 / 每 4 个番茄 15 分钟长休息，rAF 计时、暂停 / 重置、到点 WebAudio 双响 |
| `utm` | utm | SEO 与运营 | UTM 推广链接：设置 / 更新 / 清除 utm_source、medium、campaign、term、content，保留原参数、锚点并补全协议 |

**未单独并入**：旧站 `findrep`（查找替换）与本仓库 v0.1.0 已有的 `text-replace`（批量替换：正则 / 忽略大小写 / 计数）功能重复，不另建工具；`docs/legacy-tools-inventory.md` 中标记为「已覆盖 → `text-replace`」。

代码结构变化：

- `packages/text-tools` 的 `misc.ts` 新增 `toNumeronym`、`wordFreq`（`WordFreqRow` / `WordFreqStats`）、`caesarShift`。
- `packages/file-tools`：`generate.ts` 新增 `randomToken` / `TokenKind`；`color.ts` 新增 `hslToHex`、`colorHarmony` / `ColorHarmony`；新增 `link.ts`（`buildMailto`、`stripTracking`、`decodeSafelink`）与 `vcard.ts`（`buildVcard`）。
- `packages/seo-tools` 新增 `utm.ts`（`buildUtm` / `UtmFields`）。
- `packages/life-tools` 新增 `coord.ts`（`decimalToDms`、`dmsToDecimal`、`formatDms`、`parseDmsText`、`parsePair`）与 `buqi.ts`（`serviceToN`、`calcBuqi`），`misc.ts` 新增 `untilParts`、`formatCountdown`。
- 新增 4 个测试文件共 24 个用例：text-tools 4、file-tools 8、seo-tools 3、life-tools 9。
- `catalog.ts` 由 145 项增至 **160 项：157 个可用 + 3 个规划中**；文本处理 26 → 29、文件与开发 40 → 46、图片处理 24 → 25、生活计算 45 → 49、SEO 与运营 1 → 2。
- 三语：迁移 15 个工具，补 `pomodoro.start/pause`、`mailto.sampleSubject/sampleBody`；zh-CN 文案 1549 → **1683 条**。
- 测试：211 → **235 个**。

与旧站实现的有意差异：

- `pomodoro` 不再借用旧站 `timer` 工具按钮文案，新增 `pomodoro.start` / `pomodoro.pause`；逻辑改为 Vue 组合式实现，卸载时取消动画帧并关闭 WebAudio。
- `token` 的 base64url 直接用 URL 安全字母表编码随机字节（不再经 `btoa` 再替换），输出等价且不依赖 `btoa`。
- `mailto`、`vcard`、`palette` 等默认示例去掉 VOMCOM 品牌；`vcard` 下载复用统一 `triggerDownload`。
- `device` 在 `onMounted` 采集一次快照、用 `computed` 生成文案，切换语言后标签即时跟随（旧站仅在挂载时按当时语言生成）。
- `palette` 颜色选择器与 HEX 输入联动，非法 HEX 时隐藏色板并提示（旧站保留上一次色板）。
- `coord` 出错时同时清空主结果（旧站保留上一次结果），避免旧值误导。
- `findrep` 未迁移（由现有 `text-replace` 覆盖）。

验收与体积：

- `pnpm verify` 全绿：i18n 1683 条 / 160 工具、typecheck、235 tests、Web 构建。
- 无头 Chrome 真实交互验收 **16/16 通过**：首页 160 张卡片（157 可用 + 3 规划）；凯撒 ROT13 默认 `Uryyb UNBLNAT 2026`、平移 1 `abc→bcd`、ROT13 按钮 `abc→nop`；词频 `go go stop 中文字` → 3 / 3 / 约 1 分钟与 `go:2`；数字缩写 `i18n l10n` 与 `h5g 中文词 H3o, W3d!`；随机令牌 5×32 hex / 2×16 base64url / 3×8 alnum；邮件链接默认参数与 `mailto:a@b.com?cc=c%40d.com&subject=Test&body=Hi`、空收件人报错；去追踪默认 `?page=2`、纯 utm → `https://example.com/`、非法网址报错；vCard 8 行、空姓名报错、`张三` + 电话且无 ORG；安全链接默认 `https://example.com/zh-CN`、缺 url 报错、嵌套编码 `https://example.org/a`；本机概况 12 行（Chrome / Windows 10 / 11 / 是 / 800 × 600）；配色 8 色块、红色 → `#00ffff` / `#00ff00` / `#0000ff` / `#007fff`、非法 HEX 报错；距某天还有多久未来 2 天 3 小时与过去 1 天 5 小时；经纬度 `39°54'15.12"N` / `116°24'26.64"E` ↔ `31.23, 121.47` 与两类非法报错；经济补偿金 6/6/¥12000.00/¥72000.00、N+1 ¥84000.00、封顶 12/¥30000.00/¥360000.00、负数年限报错；番茄钟 25:00 → 24:59 → 暂停保持 → 清空复位；UTM 默认 3 参数、更新 / 清除与空网址报错。
- 体积：首页主包 373.3 KB（gzip 140.5 KB）；15 个新工具组件 1.4–4.4 KB。

剩余（130 个待迁移，另 2 个不单独并入：`findrep` 已覆盖、`payqr` 需服务端短链）：财税与劳动（taxfull、bonus、otpay、courtfee、yinhuashui、qishui、cunkuan、shoufu、insure、installment、wage、leave、retire、gouzhishui、tqhk、nianjia、yanglao、jingye、jiaqi、shiyongqi、lunar 旧版等）、更多生活计算（houseshare、blood、heartrate、powerbill、parcel、shift、parking、lease、trip、acsize、tile、recipe、paint、curtain、wallpaper、wind、dew、heat、goal、luggage、due、kin、gas 等）、实用小工具（timer、stopwatch、emoji、typing、reaction、wheel、gradient、favicon、metro、noise、draw、sign、morse、piano、speech、lucky、hitokoto、ascii 等）、联网查询类（26+ 个，需桌面端或本地服务）、开发辅助剩余（decode、base64、json、js、css、html、filehash、chmod、urlparse、xml、jsondiff、crongen、mask、punycode 等）、趣味类 21 个；目录 / admin / pay 不并入。

### 3.12 批次 11 · 财税劳动、贷款储蓄与法律估算（v0.10.0 开发中，已完成 18 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `taxfull` | taxfull | 生活计算 | 专项附加个税：全年工资 − 6 万基本减除 − 个人社保 − 专项附加（子女 2000 / 婴幼儿 2000 / 学历 400 / 证书 3600 / 大病超 1.5 万最高 8 万 / 住房贷款 1000 或租金 1500·1100·800 / 赡养老人 3000）× 月数，七档累进 |
| `bonus` | bonus | 生活计算 | 年终奖单独计税：奖金 ÷ 12 找月度档，税额 = 奖金 × 税率 − 速算扣除数；标注 36000 等盲区 |
| `otpay` | otpay | 生活计算 | 加班费：月薪 ÷ 21.75 ÷ 8，工作日 1.5 倍、休息日 2 倍、法定节假日 3 倍 |
| `nianjia` | nianjia | 生活计算 | 带薪年假：工龄年数或入职日期（YYYY-MM-DD，按天折算）→ 满 1 年 5 天、满 10 年 10 天、满 20 年 15 天，含剩余天数 |
| `retire` | retire | 生活计算 | 渐进式退休年龄：2025-01 起每 4 个月延 1 个月（男 / 原 55 岁女，上限 63 / 58）、原 50 岁女每 2 个月延 1 个月（上限 55）；最低缴费年限 2030 年起每年 +6 个月至 20 年 |
| `wage` | wage | 生活计算 | 时薪月薪：月 / 日 / 时 / 年薪互转，默认 21.75 天 × 8 小时 |
| `insure` | insure | 生活计算 | 五险一金试算：个人与单位分项比例（默认 8/16、2/8、0.5/0.5、—/0.4、5/5）→ 个人合计、单位合计、税前到手 |
| `installment` | installment | 生活计算 | 分期付款：每期费率按月本金计费，或一次性手续费均摊；2–36 期，预设 3/6/12/24 |
| `gouzhishui` | gouzhishui | 生活计算 | 车辆购置税：含税价 ÷ 1.13 或不含税价 × 10%，标注增值税率 13% 与法定税率 10% |
| `courtfee` | courtfee | 生活计算 | 民事诉讼费：财产案件受理费十档累进，≤1 万固定 50 元，展示完整档位表 |
| `yinhuashui` | yinhuashui | 生活计算 | 印花税：买卖 / 借款 / 产权转移 / 营业账簿 / 租赁 / 建设 / 技术 / 运输 / 保险 9 个税目税率 |
| `qishui` | qishui | 生活计算 | 住房契税：首套 ≤90㎡ 1%、90–140㎡ 1.5%、>140㎡ 1.5%；二套 ≤90㎡ 1%、90–140㎡ 2%、>140㎡ 2%，随首套 / 二套切换档位表 |
| `cunkuan` | cunkuan | 生活计算 | 存款利息：单利与按月复利（`(1 + r/12)^(12 × 年)`），示例年利率 1.5% 可改 |
| `jingye` | jingye | 生活计算 | 竞业限制补偿：月工资 × 比例（默认示例 30%）× 限制月数 |
| `yanglao` | yanglao | 生活计算 | 职工养老金粗算：基础 = (社平 + 指数化月均) ÷ 2 × 年限 × 1%，个人账户 = 余额 ÷ 计发月数；40–70 岁计发月数表（表间线性插值）或自定义月数 |
| `shoufu` | shoufu | 生活计算 | 购房首付与月供：首付比例 → 贷款额，等额本息月供、还款总额与利息 |
| `tqhk` | tqhk | 生活计算 | 房贷提前还款：按原贷款额与已还期数推剩余本金（或直接填），一次还清 / 月供不变缩短期限（对数求新月数）；月供不足以覆盖利息时报错 |
| `shiyongqi` | shiyongqi | 生活计算 | 试用期上限：<3 月不得约定、3 月–1 年 1 个月、1–3 年 2 个月、≥3 年 / 无固定期限 6 个月 |

**未单独并入**：旧站 `leave`（年假天数，仅工龄年数）已被本批 `nianjia`（带薪年假计算器，支持工龄与入职日期两种口径）覆盖，不单独建工具；`docs/legacy-tools-inventory.md` 中标记为「已覆盖 → `nianjia`」。

代码结构变化：

- `packages/life-tools` 新增 `tax-extra.ts`：`calcAnnualTax`（`AnnualTaxInput` / `AnnualTaxResult` / `HousingKind` / `HOUSING_MONTHLY`）、`bonusTax`、`calcGouzhishui`（`VEHICLE_VAT_PCT` / `PURCHASE_TAX_PCT`）、`calcYinhuashui`（`YINHUASHUI_ITEMS`）、`calcQishui` / `pickQishuiBand`（`QISHUI_BANDS`）、`calcCourtFee`（`COURT_FEE_BRACKETS`）。
- `packages/life-tools` 新增 `labor.ts`：`calcOvertime`、`calcWage`、`calcInsure`、`calcInstallment`、`calcNianjia` / `yearsFromHireDate` / `NIANJIA_BRACKETS`、`calcShiyongqi` / `SHIYONGQI_BRACKETS`、`calcRetirement`、`calcJingye` / `JINGYE_DEFAULT_RATIO_PCT`。
- `packages/life-tools` 新增 `loan-extra.ts`：`calcCunkuan` / `CUNKUAN_EXAMPLE_RATE_PCT`、`calcShoufu`、`calcTqhk`、`calcYanglao` / `payoutMonthsForAge` / `YANGLAO_PAYOUT_MONTHS`。
- 新增 `packages/life-tools/src/batch11.test.ts` 共 19 个用例；`life-tools` 导出面新增约 50 个函数 / 常量 / 类型。
- `catalog.ts` 由 160 项增至 **178 项：175 个可用 + 3 个规划中**；生活计算 49 → 67，文本 / 文件 / 图片 / 传统文化 / SEO 数量不变。
- 三语：迁移 18 个工具的旧词条（脚本展开 `b.*`、`i.*` 嵌套键）；zh-CN 文案 1683 → **1998 条**。
- 测试：235 → **254 个**。

与旧站实现的有意差异：

- 旧站 `taxfull` / `tqhk` / `yanglao` 等默认示例中的旧品牌字样全部清理；错误提示按新工具结构改为统一的 `.hy-error` 区块。
- `calcAnnualTax` 在 `special` 合计处做类型化返回（`AnnualTaxResult`），旧站仅返回对象；`bonusTax` 数值与旧站一致（含 36000 盲区临界 3390.10）。
- `calcTqhk` 显式校验 `mode`；`calcCunkuan` 显式校验 `mode`；`calcQishui` / `pickQishuiBand` 对非法 `home` 抛 `invalid`；`calcAnnualTax` 住房类型用 `housing in HOUSING_MONTHLY` 校验。
- 所有组件使用 `String(value ?? "").trim()` 读取输入，避免 `type=number` 下 `v-model` 返回数字时调用 `.trim()` 崩溃。
- `nianjia` 的入职日期直接传给核心函数按当前日期计算，不再由组件预处理；`leave` 未迁移（由 `nianjia` 覆盖）。

验收与体积：

- `pnpm verify` 全绿：i18n 1998 条 / 178 工具、typecheck、254 tests、Web 构建。
- 无头 Chrome 真实交互验收 **19/19 通过**：首页 178 张卡片（175 可用 + 3 规划）；专项附加个税默认 72000 / 84000 / 5880 / 10% / 210120，自定义 152000 / 78000 / 5280 / 284720；年终奖 36000 → 1080 / 34920 / 3%，144000 → 14190，36001 → 3390.10 / 10%；加班费默认 45.98 / 689.66 / 735.63 / 0 / 1425.29，节假日 2 小时 → 275.86 / 1701.15；年假 5 年 → 5 / 5 / 5，已休 2 → 剩 3，入职 12 年前 → 12 / 10 / 10，未来日期与非法日期报错；退休 1970-01 男 → 2031-05 / 61 岁 4 个月 / 16 个月 / 16 年，1980-01 女 50 → 2032-08 / 52 岁 7 个月 / 16 年 6 个月，1939 报错；时薪月薪 8000 → 8000 / 367.82 / 45.98 / 96000，日薪 100×20 → 2000 / 100 / 12.50 / 24000；五险一金 12000 → 1860 / 3588 / 10140，20000 → 3100 / 5980 / 16900；分期 6000×12×0.6% → 536 / 36 / 432 / 6432，一次性 → 503 / 3 / 36 / 6036，自定义 9 期 → 670.67 / 4.00 / 36.00 / 6036；购置税含税 100000 → 88495.58 / 8849.56，不含税 100000 → 100000 / 10000；诉讼费 100000 → 2300，30000000 → 191800；印花税 sale 100000 → 0.03% / 30，loan → 0.005% / 5；契税首套 89㎡ → 1% / 15000，100㎡ → 1.5% / 22500，二套 100㎡ → 2% / 30000 且档位表切为 1% / 2% / 2%；存款 100000×1.5%×1 → 1500 / 101500，按月复利 → 1510.36 / 101510.36；竞业 15000×30%×24 → 4500 / 108000；养老金默认 → 139 / 2700 / 863.31 / 3563.31，自定义 200 期 → 600 / 3300，55 岁 → 170 / 1750 / 470.59 / 2220.59；首付 300 万 / 30% / 3.5% / 30 年 → 900000 / 2100000 / 9429.94 / 1294778.40 / 3394778.40 / 360；提前还款一次还清 → 4490.45 / 940354.16 / 324 / 514551.64 / 0 / 0 / 514551.64，缩短期限 10 万 → 272 / 381048.24 / 133503.40，月供不足覆盖利息报错；试用期 24 月 → 2 个月，无固定期限 → 6 个月，2 月 → 不得约定；各非法输入均显示对应错误。
- 体积：首页主包 422.1 KB（gzip 157.2 KB）；18 个新工具组件 1.5–7.4 KB（TaxFull 7.4、Insure 4.8、Tqhk 4.7），共享逻辑块 labor 4.6 / tax-extra 4.2 / loan-extra 3.9 KB。

剩余（111 个待迁移，另 2 个已覆盖：`findrep` → `text-replace`、`leave` → `nianjia`；`payqr` 需服务端短链）：更多生活计算（houseshare、blood、heartrate、powerbill、parcel、shift、parking、lease、trip、acsize、tile、recipe、heat、wind、dew、goal、curtain、wallpaper、onerm、stats、splitpct、luggage、due、kin、ovul、gas、fuel、cash、papersize、fontsize、worktime、jiaqi、contrast、passcheck、wordcount、calc、symbols、gradient）与实用小工具（timer、stopwatch、emoji、typing、reaction、wheel、favicon、metro、noise、draw、sign、ascii、piano、speech、morse、lucky、hitokoto、article、randcolor、randnum、textimg、idbg、svgph、lunar 旧版、cert、docx、payqr 等）、联网查询类 26+（需桌面端或本地服务）、开发辅助剩余（decode、base64、json、js、css、html、filehash、chmod、urlparse、xml、jsondiff、crongen、mask、punycode 等）、趣味类。目录 / admin / pay 不并入。

### 3.13 批次 12 · 生活杂项估算（v0.10.0 开发中，已完成 16 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `houseshare` | houseshare | 生活计算 | 合租分摊：房租 + 水 + 电 + 燃气 + 网费合计按人数均分（1–30 人） |
| `blood` | blood | 生活计算 | 血型遗传：父母 ABO 九种组合 → 孩子可能 ABO；Rh 双阴仅阴性，其余可能正 / 负 |
| `ovul` | ovul | 生活计算 | 排卵期：末次月经 + 周期 21–45 天 → 下次月经、排卵日（前 14 天）、易孕期（前 5 后 4 天）与经期结束日 |
| `gas` | gas | 生活计算 | 油耗计算：升 ÷ 公里 × 100；有效油价时附每公里油费与总油费，无油价显示 — |
| `powerbill` | powerbill | 生活计算 | 阶梯电费：一 / 二档上限 + 三档单价 → 各档电量与电费、合计；二档上限不得小于一档 |
| `parcel` | parcel | 生活计算 | 快递体积重：长×宽×高 ÷ 抛比（5000 / 6000 / 8000），计费重量取实重与体积重较大值 |
| `lease` | lease | 生活计算 | 租房费用：押金月数、中介月数 → 押金、中介费、入住先付与一年租金 |
| `trip` | trip | 生活计算 | 出行油费：路程 × 百公里油耗 ÷ 100 → 需升数与油费 |
| `parking` | parking | 生活计算 | 停车费：超出免费时长后按计费单位向上取整，每小时单价计费；封顶 0 表示不封顶 |
| `acsize` | acsize | 生活计算 | 空调匹数：5–120 ㎡ 按约 14 ㎡/匹取最接近档位（1 / 1.5 / 2 / 2.5 / 3 / 5），附制冷瓦与 BTU |
| `tile` | tile | 生活计算 | 瓷砖用量：房间（米）与砖（厘米）、损耗（%）→ 面积与建议片数（向上取整） |
| `recipe` | recipe | 生活计算 | 食谱缩放：材料文本数字按目标 ÷ 原份数等比改写（最多 2 位小数），可复制结果 |
| `heat` | heat | 生活计算 | 体感温度：Rothfusz 热指数回归（−20–55℃、湿度 10–100%），四档提示（注意补水 → 极热） |
| `wind` | wind | 生活计算 | 风寒指数：气温 −50–20℃、风速 0–150 km/h；温度 >10℃ 或风速 <4.8 时按气温显示 |
| `dew` | dew | 生活计算 | 露点温度：Magnus 近似（−40–50℃、湿度 10–100%） |
| `goal` | goal | 生活计算 | 存款目标：目标金额、月数、年利率（%）→ 每月定额（含按月复利）与累计存入 |

代码结构变化：

- `packages/life-tools` 新增 `life-extra.ts`：`houseShare`、`bloodChildren`（`ABO_TYPES`）、`ovulationPlan`、`fuelEconomy`、`calcPowerBill`、`calcParcel`、`calcLease`、`calcTrip`、`calcParking`、`acSize`、`tileNeed`、`scaleRecipe`、`heatIndex`、`windChill`、`dewPoint`、`monthlyGoal`。
- 新增 `packages/life-tools/src/batch12.test.ts` 共 16 个用例；`index.ts` 导出新增 16 个函数及类型。
- `catalog.ts` 由 178 项增至 **194 项：191 个可用 + 3 个规划中**；生活计算 67 → 83。
- 三语：迁移 16 个工具的旧词条；zh-CN 文案 1998 → **2164 条**。
- 测试：254 → **270 个**。

与旧站实现的有意差异：

- `bloodChildren` 显式校验 ABO / Rh 取值，非法值抛 `invalid`；`ovulationPlan` 校验 Date 有效性；`calcPowerBill` / `calcParcel` 等显式校验参数范围，旧站仅在部分入口校验。
- 通用小工具组件由同一模板生成（数字输入 + 可选下拉 + `hy-kv` 输出），统一 `String(v ?? "").trim()` 防 `type=number` 下的类型问题；`gas` 无有效油价时按 `—` 显示。
- `recipe` 使用只读输出 textarea + `CopyButton`（旧站为 DualBoxes）；`blood` / `ovul` / `heat` / `wind` 用独立组件处理下拉与文案映射。
- 演示默认值全部沿用旧站示例，无第三方依赖。

验收与体积：

- `pnpm verify` 全绿：i18n 2164 条 / 194 工具、typecheck、270 tests、Web 构建。
- 无头 Chrome 真实交互验收 **17/17 通过**：首页 194 张卡片（191 可用 + 3 规划）；合租 4960 / 1653.33 与人数 0 报错；血型 A/B +/- → A/B/AB/O + 阳性/阴性，O/O -/- → O + 阴性；排卵 2026-09-01/28 → 09-15、09-10–09-19、09-01–09-05、09-29 与周期 20 报错；油耗 500/40/8 → 8.00 / 0.64 / 320.00，油价 0 → —/—，里程 0 报错；阶梯电费 350/240/400 → 240.0·132.00 / 110.0·66.00 / 0.0·0.00 / 198.00 与上限倒置报错；体积重 40×30×20/2kg/6000 → 24000/4/2/4，抛比 5000 → 4.80，长 0 报错；租房 4500/1/1 → 4500/4500/13500/54000 与月租 50 报错；出行 320/7.5/7.8 → 24.00/187.20 与油耗 1 报错；停车 90min → 75 & 10.00，300min/rate10/unit30/cap0 → 50.00，单位 0 报错；空调 22㎡ → 1.5/3300/12100 与面积 4 报错；瓷砖 4×3.5/60×60/10% → 14.00/43，损耗 0 → 39，砖 0 报错；食谱 2→4 → 400/500/4 与份数 0.1 报错；体感 32℃/70% → 40.4 °C + 很热提示与 60℃ 报错；风寒 −5℃/25 km/h → −12.3 °C，15℃ → 15.0 °C + 跳过提示，风速 200 报错；露点 22℃/60% → 13.9 °C 与湿度 5 报错；存款目标 50000/12/1.5% → 4138.10/49657.18，利率 0 → 4166.67/50000.00，月数 0 报错。
- 体积：首页主包 443.1 KB（gzip 165.3 KB）；16 个新工具组件 1.6–3.3 KB；共享块 life-extra 3.8 KB。

剩余（95 个待迁移，另 2 个已覆盖：`findrep` → `text-replace`、`leave` → `nianjia`；`payqr` 需服务端短链）：更多生活计算（curtain、wallpaper、onerm、stats、splitpct、luggage、due、kin、heartrate、worktime、cash、papersize、fontsize、ruler、fuel、jiaqi、contrast、passcheck、wordcount、calc、symbols、gradient 等）、实用小工具（timer、stopwatch、emoji、typing、reaction、wheel、favicon、metro、noise、draw、sign、ascii、piano、speech、morse、lucky、hitokoto、article、randcolor、randnum、textimg、idbg、svgph、lunar 旧版、cert、docx 等）、联网查询类 26+（需桌面端或本地服务）、开发辅助剩余（decode、base64、json、js、css、html、filehash、chmod、urlparse、xml、jsondiff、crongen、mask、punycode 等）、趣味类。目录 / admin / pay 不并入。

### 3.14 批次 13 · 生活小工具、纸张与文本统计（v0.10.0 开发中，已完成 16 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `curtain` | curtain | 生活计算 | 窗帘布：窗宽 × 褶皱倍数 ÷ 布宽（向上取整）得幅数，每幅按帘长 + 0.2 米做边 |
| `wallpaper` | wallpaper | 生活计算 | 壁纸用量：2 × (长 + 宽) × 层高，按每卷 10 米 × 0.53 米与损耗向上取整 |
| `onerm` | onerm | 生活计算 | 一次最大力量：1–20 次 → Epley 与 Brzycki 估算（1 次即重量本身） |
| `stats` | stats | 生活计算 | 数字统计：从文本抽出数字（含负号 / 小数）→ 个数、合计、平均、中位数、最小、最大 |
| `splitpct` | splitpct | 生活计算 | 按份分钱：总金额按 3:2:1 等 2–12 个正数份数分配，显示「第 N 份 (份数)」 |
| `luggage` | luggage | 生活计算 | 行李额：免费额、实重、超重单价 → 超重公斤与估算费用 |
| `due` | due | 生活计算 | 预产期：末次月经 + 280 天，已孕周数 / 天数与距预产期天数（未来日期报错） |
| `heartrate` | heartrate | 生活计算 | 心率区间：220 − 年龄，五区 50–100%；填安静心率改用 Karvonen 储备心率 |
| `worktime` | worktime | 生活计算 | 工时统计：上班 / 下班（跨夜自动 +24h）− 休息分钟 → 每天、多天合计与超 8 小时加班 |
| `cash` | cash | 生活计算 | 钞票拆分：按分计算，100 / 50 / 20 / 10 / 5 / 1 / 0.5 / 0.1 面额张数与合计张数 |
| `papersize` | papersize | 生活计算 | 纸张尺寸：A0–A6、B4 / B5、Letter / Legal 预设或自定义，毫米 / 英寸 / DPI 像素 |
| `jiaqi` | jiaqi | 生活计算 | 法定假期天数：7 类假别国标天数 + 详情说明 + 2–3 个省份延长示例（静态数据） |
| `fuel` | fuel | 生活计算 | 油费花费：单程 / 往返里程 × 油耗 × 油价，附 5 地区 × 4 油品参考价可一键填入 |
| `wordcount` | wordcount | 生活计算 | 字数统计：字符、不含空白、按空白分词、行数、汉字数 |
| `contrast` | contrast | 生活计算 | 颜色对比度：WCAG 相对亮度对比度与 AA / AA 大号字 / AAA / AAA 大号字通过情况 + 预览 |
| `passcheck` | passcheck | 生活计算 | 密码强度：长度 / 字符种类（0–4 分，五档）+ 字符池 log2 熵（bit） |

代码结构变化：

- `packages/life-tools` 新增 `life-misc.ts`：`curtainNeed`、`wallpaperNeed`、`oneRepMax`、`numberStats`、`splitByParts`、`luggageFee`、`dueFromLmp`、`calcHeartRate`、`calcWorktime`、`splitCash`、`paperPixels` / `PAPER_SIZES`、`JIAQI_ITEMS` / `getJiaqi`、`calcFuelTrip` / `FUEL_REF_PRICES`、`wordCount`、`contrastRatio` / `wcagLabel`、`passwordStrength`。
- 新增 `packages/life-tools/src/batch13.test.ts` 共 16 个用例；`index.ts` 导出新增 16 个函数与常量 / 类型。
- `catalog.ts` 由 194 项增至 **210 项：207 个可用 + 3 个规划中**；生活计算 83 → 99。
- 三语：迁移 16 个工具的旧词条；`fuel` 的 `region.*` 与 `region`（地区标签）冲突，合并脚本将其重命名为 `regionNames.*`，组件同步使用；zh-CN 文案 2164 → **2378 条**。
- 测试：270 → **286 个**。

与旧站实现的有意差异：

- `wordcount` 的统计逻辑移入 `life-misc.ts` 的 `wordCount()`，组件只保留文本框与展示；`cash` 通过 `splitCash` 返回面额行，按「面额 元 / 张数」展示。
- `due` 在每次计算时读取当前日期；`heartrate` 安静心率留空按 0 处理；`papersize` 修改宽高后自动切到「自定义」规格。
- `contrast` 颜色输入非法时保留上次色块仅做错误提示，颜色选择器与文本框双向同步，规范化 3 位 HEX。
- `fuel` 参考价按钮使用 `regionNames.*` 标签；`jiaqi` 无省份示例时显示「地方常有延长」提示。
- 再次统一输入读取为 `String(v ?? "").trim()`，避免 `type=number` 与 `.trim()` 冲突。

验收与体积：

- `pnpm verify` 全绿：i18n 2378 条 / 210 工具、typecheck、286 tests、Web 构建。
- 无头 Chrome 真实交互验收 **17/17 通过**：首页 210 张卡片（207 可用 + 3 规划）；窗帘 2 幅 / 5.60 与窗宽 0.1 报错；壁纸 40.50 / 9 与层高 1 报错；1RM 76.0 / 74.5 与 21 次报错；数字统计两段输入与 abc 报错；按份分钱 1500 / 1000 / 500 与标签「第 1 (3)」、份数不足报错；行李 3.5 / 700.00、不超重 0.0 / 0.00、负单价报错；预产期 2026-10-08 / 50 周 + 6 天 / 已过 76 天（按运行日动态计算）与空日期报错；心率 190 与五区、安静心率 60 → 125–138…177–190、年龄 9 报错；工时 8.00/8.00/0.00、跨夜 7.50/37.50/0.00、加班 11.00/22.00/6.00 与非法时间报错；钞票 186.7 → 9 张与面额行、金额 0 报错；纸张 A4@300 → 2480×3508、DPI 96 → 794×1123、宽 0 报错；假期婚假 3 天、产假 98 天 + 北京/广东/上海示例、年假 noNational；油费 300/7.5/8 → 22.50 / ¥180.00 / ¥0.60、往返 45.00 / ¥360.00、92 号参考价 7.50 → ¥168.75、0/0 报错；字数 0 与 18/15/4/2/5；对比度 18.88 : 1 全通过、#777777 → 4.48 : 1 未通过/通过/未通过/未通过、非法颜色报错；密码强度空态提示、abc → 很弱 / 14 bits / 1、Abcdefgh1234! → 很强 / 85 bits / 4。
- 体积：首页主包 470.4 KB（gzip 176.1 KB）；16 个新工具组件 1.2–4.0 KB；共享块 life-misc 5.9 KB。

剩余（79 个待迁移，另 2 个已覆盖：`findrep` → `text-replace`、`leave` → `nianjia`；`payqr` 需服务端短链）：联网与查询类 26+（weather、ip、fx、dog、cat、bingpic、whois、dns、http、icp、phone、zip、areacode、macoui、pubdns、iptoolbox、ean、imei、onthisday、kuaidi、travelid、hotline、chengyu、fapiao、adcode、hanzi 等）、实用小工具（img64、symbols、calc、svgph、lunar 旧版、textimg、idbg、gradient、favicon、sign、eyedrop、fontsize、ruler、snapshot、shift、paint、cert、docx 等）、开发辅助（decode、base64、json、js、css、html、filehash、chmod、urlparse、xml、jsondiff、crongen、mask、punycode 等）、趣味类（stopwatch、timer、emoji、typing、reaction、wheel、metro、noise、draw、article、ascii、piano、speech、morse、lucky、hitokoto、record、randcolor、randnum 等）。目录 / admin / pay 不并入。

### 3.15 批次 14 · 字号权限、脱敏与随机小工具（v0.10.0 开发中，已完成 8 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `fontsize` | fontsize | 生活计算 | 字号换算：px / pt（1pt = 96/72 px）/ em（按根字号）互转，附实际字号预览 |
| `mask` | mask | 文件与开发 | 文本脱敏：手机号前 3 后 4、身份证前 3 后 4、银行卡前 4 后 4、邮箱保留开头 1–2 位与域名，可逐类开关 |
| `chmod` | chmod | 文件与开发 | 文件权限：三组 r/w/x 勾选 → 三位八进制与 `-rwxr-xr--` 符号，八进制输入可反向回填 |
| `urlparse` | urlparse | 文件与开发 | 网址拆解：协议、主机、端口、路径、查询串、锚点、origin 与逐项查询参数 |
| `punycode` | punycode | 文件与开发 | 域名 Punycode：IDN ↔ `xn--` 互转（逐标签处理，支持 `münchen` 等） |
| `randcolor` | randcolor | 生活计算 | 随机颜色：1–24 个 WebCrypto 随机 HEX 色值 + 色块与一键复制 |
| `randnum` | randnum | 生活计算 | 随机数：闭区间 1–200 个整数，可不重复；数量超过区间总量报错 |
| `lucky` | lucky | 生活计算 | 随机抽签：抛硬币、掷骰子、名单随机抽一项（空名单提示） |

代码结构变化：

- `packages/file-tools` 新增 `web-dev.ts`（fontUnits / chmod 系列 / parseUrlParts / randomColors / randomInts / flipCoin / rollDice / drawOne），并并入旧站 `punycode.ts` 与 `text-mask.ts`；新导出约 20 个符号。
- 新增 `packages/file-tools/src/batch14.test.ts` 共 7 个用例（测试总数 286 → 293）。
- `catalog.ts` 210 → **218 项：215 可用 + 3 规划中**；文件与开发 46 → 50、生活计算 99 → 105。
- 三语迁移 8 个工具（zh-CN 2378 → 2440 条），补充 `punycode.invalid` 文案。
- 与旧站差异：`mask` 改为输入即实时脱敏（保留四类开关）；`chmod` 八进制与勾选双向同步（旧站为受控 octal 解析）；`randcolor` / `randnum` 首次点击生成；`lucky` 合并硬币 / 骰子 / 名单为单页三项输出。

验收与体积：

- `pnpm verify` 全绿：i18n 2440 条 / 218 工具、typecheck、293 tests、Web 构建。
- 无头 Chrome E2E **9/9 通过**：首页 218 卡（215 可用 + 3 规划）；字号 16px↔12pt、1.5em@16→24px、0 报错；脱敏四类组合输出；权限 755/754/700 与符号同步；网址 9 行 + `q = hello` 与空输入报错；Punycode 例子.测试 ↔ xn--fsqu00a.xn--0zwm56d；随机颜色 8→3；随机数范围与 unique 报错；抽签硬币 / 骰子 / 名单与空名单报错。
- 体积：首页主包 477.6 KB（gzip 178.9 KB）；8 个新组件 1.8–3.2 KB；共享 web-dev 块 2.1 KB；无新增第三方依赖。

剩余 71 个：开发辅助（calc、xml、jsondiff、crongen、morse、symbols、emoji、filehash 等），图片 / 画布（svgph、gradient、favicon、textimg、idbg、sign、draw、ruler、eyedrop、snapshot、record），音频 / 互动（stopwatch、timer、typing、reaction、wheel、metro、noise、piano、speech、ascii、article），本地数据查询（areacode、zip、phone、macoui、pubdns、iptoolbox、hotline、chengyu、hanzi、adcode、fapiao、ean、imei、travelid、kuaidi 识别、cert、docx），联网 26+（桌面端 / 本地服务）；`img64`/`lunar`/`decode`/`base64`/`json`/`payqr` 待对照去重或标注已覆盖 / 不并入。

### 3.16 批次 15 · 计算器、编码与互动小工具（v0.10.0 开发中，已完成 19 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `calc` | calc | 生活计算 | 计算器：四则运算、括号、乘方、`%` 与 sqrt/abs/sin/cos/tan/ln/log/floor/ceil/round，附屏幕键盘；除以零单独提示 |
| `symbols` | symbols | 文本处理 | 特殊符号：8 组静态符号（标点 / 数学 / 箭头 / 星号 / 制表 / 货币 / 标点 / 杂项），点击追加并复制单个符号 |
| `morse` | morse | 文本处理 | 摩斯电码：英文 A–Z、数字与常用标点编解码，可 WebAudio 试听节奏 |
| `emoji` | emoji | 文本处理 | 表情符号：72 个静态表情 + 中英文关键词搜索，点击即复制 |
| `ascii` | ascii | 文本处理 | ASCII 字：5×7 点阵横幅（# 或 █ 填充，每 12 字折段）+ 全角转换（复用 `toFullWidth`） |
| `article` | article | 文本处理 | 文章生成器：本地模板按语言拼 1–8 段占位文章（zh-TW 自动简转繁），非事实或观点 |
| `xml` | xml | 文件与开发 | XML 转换：缩进整理、XML→JSON（DOMParser）、JSON→XML（`@attr` / `#text`）；非法输入统一报错 |
| `jsondiff` | jsondiff | 文件与开发 | JSON 对比：按路径逐项列出 added / removed / changed，数组按索引比较，最多 200 行 |
| `crongen` | crongen | 文件与开发 | Cron 生成：7 种频率预设 → 五段 Cron，并复用 `nextCronDates` 预览接下来 5 次执行时间 |
| `filehash` | filehash | 文件与开发 | 文件哈希：本地文件（≤20MB）计算 MD5（纯 TS）+ SHA-1/256/512（WebCrypto），不上传 |
| `gradient` | gradient | 图片处理 | 渐变色：起止色 + 0–360° 角度 → CSS 预览与文案、Canvas 下载 1200×630 PNG |
| `svgph` | svgph | 图片处理 | SVG 占位图：宽高 16–2000、背景 / 文字色、标签转义，输出自包含 `<svg>` 文本与预览 |
| `textimg` | textimg | 图片处理 | 文字转图片：Canvas 720 宽按像素折行，自适应高度 PNG 预览与下载 |
| `noise` | noise | 生活计算 | 背景噪声：白 / 粉 / 棕噪声与雨声（带通）/ 风扇（低通）滤波，WebAudio 循环播放与音量调节 |
| `typing` | typing | 生活计算 | 打字测速：对照原文实时统计 CPM / WPM / 准确率，完成后锁定输入 |
| `reaction` | reaction | 生活计算 | 反应时间：变绿再点、提前点算失败，记录最近 5 次平均（毫秒） |
| `wheel` | wheel | 生活计算 | 转盘抽签：Canvas 扇区 + 3.2 秒缓出动画，按最终角度反算中奖扇区；少于两行提示 |
| `stopwatch` | stopwatch | 生活计算 | 秒表：requestAnimationFrame 计时、暂停、记圈（保留最近 20 次）与清空 |
| `timer` | timer | 生活计算 | 倒计时：分 / 秒输入、暂停 / 继续 / 清空，到点 WebAudio 双响并显示“时间到” |

代码结构变化：

- `dev-tools` 新增 `math-eval.ts`（evalMath）、`xml.ts`（formatXml / jsonToXml / xmlToJson）、`json-diff.ts`（diffJson）、`cron-gen.ts`（buildCron / CRON_PRESETS）。
- `text-tools` 新增 `emoji.ts`（72 条静态表情 + filterEmoji）、`morse.ts`、`ascii.ts`（renderBanner）、`article.ts`（generateArticle，复用 `convertZh`）。
- `file-tools` 的 `hash.ts` 抽出 `hashBytes(Uint8Array)`，`hashText` 复用同一实现。
- `image-tools` 新增 `gradient.ts`（gradientCss / gradientPoints）、`svg.ts`（svgPlaceholder）、`text-wrap.ts`（wrapByMeasure）。
- `life-tools` 新增 `life-fun.ts`（NOISE_KINDS / fillWhite / fillPink / fillBrown / typingScore / splitNameLines / wheelIndex / easeOutCubic / WHEEL_COLORS / formatStopwatch）。
- 新增 5 个测试文件 29 个用例（测试总数 293 → 322）；19 个 Vue 组件手写（含 Canvas / WebAudio / rAF）。
- `catalog.ts` 218 → **237 项：234 可用 + 3 规划中**；文本处理 29 → 34、图片处理 25 → 28、文件与开发 51 → 55、生活计算 103 → 110。
- 三语迁移 19 个工具（zh-CN 2440 → 2580 条）；新增 `noise.start/stop`、`morse.encode/decode`、`filehash.choose`、`textimg.hint`、`symbols.hint`、`timer.done`、`stopwatch.hint`，旧文案中的 VOMCOM 占位改为 HELLO / HAOYANG。

与旧站差异：

- `calc` 键盘原站点阵由 `startsWith` 判定改为换行安全写法；`noise` 不再 `await ctx.resume()`（避免无用户手势时按钮不切换），改为状态先置并异步恢复。
- `morse` / `symbols` / `emoji` 复制改为 `navigator.clipboard` + `execCommand` 兜底；`textimg` 直接通过 data URL 预览与下载。
- `filehash` 复用新仓库 `hashBytes`（MD5 纯 TS + WebCrypto SHA），文件选择按钮使用隐藏 input 以适配统一样式。
- `typing` 使用组合式 `useI18n` 的 locale 切换自动重置；`crongen` 的星期名复用 `tools.weeknum.dow0..6`。

验收与体积：

- `pnpm verify` 全绿：i18n 2580 条 / 237 工具、typecheck、322 tests、Web 构建。
- 无头 Chrome E2E **20/20 通过**：首页 237 卡（234 可用 + 3 规划）；计算器 84 / 12 / 除零 / 键盘 7×8=56；符号追加 ©±；摩斯 HELLO ↔ 电码与空错误；表情“笑”→4 个；ASCII 方块填充与全角；文章 3 段与 2 段；XML 三种模式与非法报错；JSON diff 改动 + 新增；Cron 生成 0 9 * * * / weekly 0 8 * * 1 / min 隐藏小时；文件哈希 abc.txt 的 MD5/SHA-1/SHA-256 向量；渐变 135° 与回退色；SVG 320×180 与转义；文字转图片 720×320；噪声开始 / 停止切换；打字测速 100% 与完成；反应提前点与 79ms 记录；转盘转动与获奖；秒表暂停冻结与清零；倒计时 1 秒到点。
- 体积：首页主包 495.8 KB（gzip 185.9 KB）；19 个新组件 1.8–5.9 KB（Article 5.9、Calc 5.1、Emoji 4.8）；共享 `life-fun` 块 1.3 KB；无新增第三方依赖。

剩余 52 个：联网 / 查询 33（weather、ip、fx、dog、cat、bingpic、whois、dns、http、icp、phone、zip、areacode、macoui、pubdns、iptoolbox、ean、imei、onthisday、kuaidi、travelid、hotline、chengyu、fapiao、adcode、hanzi 等，需桌面端 / 本地服务或静态数据），画布 / 图片（img64、idbg、favicon、draw、sign、eyedrop、ruler、snapshot、shift、paint），音频 / 趣味（piano、speech、hitokoto、metro、record），开发辅助与其他（decode、base64、json、js、css、html、lunar、kin、cert、docx、payqr）；`payqr` 需服务端短链暂不并入，`decode`/`base64`/`json`/`img64`/`lunar` 待对照去重。

### 3.17 批次 16 · 编码格式、本地查询与图片小工具（v0.10.0 开发中，已完成 21 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `decode` | decode | 文件与开发 | 编码转换：URL（空格 `+`）/ HTML 实体（20 个命名 + 数字）/ Unicode（`\uXXXX`、`\u{...}`、`\xXX`）编解码 |
| `js` | js | 文件与开发 | JS 格式化 / 压缩：字符串、模板与注释感知的轻量状态机，不做语法校验 |
| `css` | css | 文件与开发 | CSS 格式化 / 压缩：去注释、按 `{ } ;` 缩进，压缩折叠空白与末尾分号 |
| `html` | html | 文件与开发 | HTML 格式化 / 压缩：识别 void 标签（br/img 等）不增缩进，压缩去注释 |
| `macoui` | macoui | 文件与开发 | MAC / OUI 厂商查询：内置 510 条 OUI（`mac-oui-data.json`），支持 6/12/16 位十六进制与分隔符 |
| `phone` | phone | 生活计算 | 手机号段：11 位 `1[3-9]` 开头号段 → 移动 / 联通 / 电信 / 广电 / 虚拟 / 未知，提示仅供参考 |
| `ean` | ean | 生活计算 | 条码校验：EAN-8 / UPC-A（12 位）/ EAN-13 的校验位计算与判断 |
| `imei` | imei | 生活计算 | IMEI 校验：15 位 Luhn 校验位 + 前 8 位 TAC 提取 |
| `travelid` | travelid | 生活计算 | 旅行证件格式：护照（1 字母+8 位 / 2 字母+7 位）、港澳通行证（C/W…）、台胞证、往来台湾通行证（L/T…） |
| `fapiao` | fapiao | 生活计算 | 发票号码格式：纸质 10/12 位代码 + 8 位号码、数电 20 位号码，输出字段明细与不匹配原因 |
| `adcode` | adcode | 生活计算 | 行政区划代码：复用身份证地区表（3219 条 GB/T 2260），代码 / 名称互查并按省市区列下级 |
| `areacode` | areacode | 生活计算 | 区号查询：350 条长途区号，支持 010 / 755 / 深圳 名称反查（`areacode-data.json`，MIT 来源 @province-city-china） |
| `zip` | zip | 生活计算 | 邮编查询：2876 条区县代表邮编，支持 6 位邮编 / 地区名反查（`postal-data.json`，MIT 来源 tombcato/china-zipcode-data） |
| `hotline` | hotline | 生活计算 | 常用服务热线：37 条（政务 / 运营商 / 银行 / 公用事业），三语名称、分类筛选、搜索与逐条复制 |
| `kin` | kin | 生活计算 | 亲戚称呼：引入 `relationship.js@1.2.9`（MIT），10 种关系串联、性别切换、对方回称与简繁输出 |
| `shift` | shift | 生活计算 | 倒班表：自定义上班 / 休息循环（1–8 天）、14 天排班网格，按周几显示 |
| `paint` | paint | 生活计算 | 涂料估算：面积 × 遍数 ×（1 + 损耗）÷ 涂布率，按每桶升数向上取整 |
| `chengyu` | chengyu | 传统文化 | 成语查询：本地精选 438 条（`chengyu-data.json`），按成语 / 首字 / 拼音 / 释义 / 例句检索 |
| `hanzi` | hanzi | 文本处理 | 汉字查询：pinyin-pro 带调与数字调拼音、Unicode 码位、UTF-8 字节（`inspectHanzi`） |
| `idbg` | idbg | 图片处理 | 证件照换底色：四角均值估背景色，像素距离 < 90 替换为白 / 蓝 / 红或自定义色；≤8MB，纯本地 Canvas |
| `favicon` | favicon | 图片处理 | 网站图标：文字（≤2 字）或上传图片生成 18% 圆角 PNG，尺寸 32/64/180/512 可选并下载 |

代码结构变化：

- `text-tools` 新增 `escape.ts`（URL/HTML/Unicode 编解码）、`chengyu.ts` + `chengyu-data.json`、`hanzi.ts`、`kin.ts` + `relationship.d.ts`；`package.json` 新增 `relationship.js@^1.2.9`。
- `dev-tools` 新增 `code-format.ts`（formatCode / minifyCode）；
- `life-tools` 新增 `codes.ts`（checkEan / checkImei / parsePhone）、`travelid.ts`、`fapiao.ts`、`adcode.ts`、`areacode.ts` + `areacode-data.json`、`postal.ts` + `postal-data.json`、`hotline.ts` + `hotline-data.json`、`plans.ts`（shiftDays / paintNeed）。
- `file-tools` 新增 `mac-oui.ts` + `mac-oui-data.json`；`image-tools` 新增 `recolor.ts`（parseHexRgb / colorDistance / replaceBackground）。
- 新增 5 个测试文件 26 个用例（测试总数 322 → 348）；21 个 Vue 组件手写。
- `catalog.ts` 237 → **258 项：255 可用 + 3 规划中**；文本处理 34 → 35、图片处理 28 → 30、文件与开发 54 → 59、生活计算 110 → 122、传统文化 6 → 7。
- 三语迁移 21 个工具（zh-CN 2580 → 2824 条）；新增 `decode.encode/decode`、`js`/`css`/`html` 的 `format/minify`；`travelid` 的 `kind.*` 分组改名 `kindNames.*` 以避开顶层 `kind` 标签键冲突。

与旧站差异：

- 旧站 `areacode` / `zip` / `macoui` / `adcode` 通过 `/api/datasets/*` 二次加载数据，新站全部改为直接打包静态 JSON（随工具异步 chunk 按需加载，离线可用）。
- 旧站 `phone` / `adcode` / `areacode` / `zip` / `macoui` / `travelid` / `fapiao` 通过「查询 / 校验」按钮触发，新站改为输入即算（computed），错误与空态即时反馈；`fapiao` 成功时显示汇总行，失败时显示 `.hy-error` 原因并保留字段明细。
- `kin` 的繁体判断改用新仓库 `convertZh`；关系按钮的 i18n 键保留中文关系名（`hop.爸爸` 等），英文界面同样有对应译名。
- `hanzi` 中 pinyin-pro 的 `toneType: "mark"` 改为当前版本支持的 `"symbol"`。
- `idbg` 图标等旧站默认示例去除；`favicon` 无改动规则，预览用 data URL 便于本地下载。

验收与体积：

- `pnpm verify` 全绿：i18n 2824 条 / 258 工具、typecheck、348 tests、Web 构建。
- 无头 Chrome E2E **19/19 通过**：首页 258 卡（255 可用 + 3 规划）；编码转换三模式与非法 URL；JS/CSS/HTML 格式化与压缩；手机号 138 / 199 / 非法；EAN-13/EAN-8/UPC-A 与错误；IMEI 通过 / 不通过；旅行证件护照 / 港澳 / 非法；发票纸质 / 不匹配 / 仅 8 位 / 20 位数电；行政区划 440300 / 深圳 / 44 列表 / 未找到；区号 010 / 深圳 / 未知；邮编 100010 / 518000 / 未知；热线 37 行 / 搜 10086 / 银行 13 行；成语 40 条 / 一心一意 / 空；汉字 汉 / 汉A / 空；亲戚 大舅 / 清空+爸爸 / 回称儿子 / 火星亲戚报错；倒班 14 格 + 切换 + 增删；涂料 8.80/2；证件照 5×5 上传后底色 [43,91,215] → 白底 [255,255,255] 且中心黑点保留；favicon 64→32 PNG。
- 体积：首页主包 525.7 KB（gzip 196.6 KB）；21 个新组件 1.6–3.9 KB，含内联数据的异步 chunk 为 ZipTool 193.4 KB（邮编 JSON）、AreaCodeTool 15.1 KB、MacOuiTool 10.6 KB；`relationship.js` 为 297 KB 独立异步共享块，仅打开亲戚称呼时加载，不进入首页。
- 新增依赖：`relationship.js@1.2.9`（MIT，约 344 KB unpacked），已登记 `docs/licensing.md`。

剩余 27 个：联网 / 查询 12（weather、ip、fx、dog、cat、bingpic、whois、dns、http、icp、pubdns、iptoolbox），画布 / 音频 / 互动 9（metro、draw、sign、piano、speech、record、eyedrop、ruler、snapshot），其他 6（cert、docx、payqr、hitokoto、onthisday、kuaidi）；`payqr` 需服务端短链不并入，联网类需桌面端 / 可选本地服务。

### 3.18 批次 17 · 画布 / 音频互动、证书与 Word（v0.10.0 开发中，已完成 14 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `metro` | metro | 生活计算 | 节拍器：40–240 BPM 滑块，每 4 拍重音方波，闪一下并响一声（WebAudio） |
| `piano` | piano | 生活计算 | 在线钢琴：C4–C6 共 25 键（15 白 10 黑，三角波包络），Z–M / Q–I 两排键盘与指针按下/抬起 |
| `speech` | speech | 生活计算 | 语音合成：Web Speech `speechSynthesis`，系统声音列表、语速 0.5–1.6 / 音调 0.5–1.8、朗读与停止 |
| `record` | record | 生活计算 | 录音：`getUserMedia` + `MediaRecorder`，开始 / 停止 / 回放 / 下载 webm，不上传 |
| `ruler` | ruler | 生活计算 | 屏幕直尺：PPI 50–800 → 每毫米像素，85.6mm 银行卡校准块 + 0–20cm 刻度 |
| `hitokoto` | hitokoto | 生活计算 | 一言：浏览器直连 `v1.hitokoto.cn`（CORS 公开接口，无密钥），可复制，失败提示 |
| `kuaidi` | kuaidi | 生活计算 | 快递单号识别：单号规则表（前缀高可信 + 纯数字启发式）输出可能承运商与备选，不查轨迹 |
| `draw` | draw | 图片处理 | 画板：720×420 白底 Canvas 手绘，颜色 / 粗细 2–28，清空与下载 PNG |
| `sign` | sign | 图片处理 | 电子签名：720×280 透明 Canvas 手写，粗细 1–10，透明底 PNG 下载 |
| `eyedrop` | eyedrop | 图片处理 | 屏幕取色：`EyeDropper`（可用时）或上传图片（≤8MB）在图上点选，输出 HEX / RGB / HSL |
| `snapshot` | snapshot | 图片处理 | 摄像头拍照：`getUserMedia` 取景、Canvas 拍 PNG、关闭释放摄像头与下载 |
| `cert` | cert | 文件与开发 | 证书查看：PEM / DER（粘贴或上传 .pem/.cer）→ ASN.1 解析持有人、颁发者、序列号与有效期，可下载 CER |
| `docx` | docx | 文件与开发 | Word 转文字：读 zip 中央目录 + `DecompressionStream("deflate-raw")` 解 `word/document.xml`，复制 / 下载 txt / 生成简易 PDF |
| `onthisday` | onthisday | 传统文化 | 历史上的今天：浏览器直连维基 REST / Wikimedia feed（zh+en 多端点回退），清洗抽稀 8 条并链回原文 |

代码结构变化：

- `life-tools` 新增 `sound.ts`（`PIANO_KEYS` / `midiToFreq` / `metronomeMs`）与 `express.ts`（`identifyExpress` / `normalizeExpressId`），`plans.ts` 增 `pxPerMm`。
- `file-tools` 新增 `cert.ts`（`pemToDer` / `derToPem` / `readCertificate`）与 `docx.ts`（`docxXmlToText` / `docxPlainText`）。
- `culture-tools` 新增 `onthisday.ts`（`plainEventText` / `pickEvenItems` / `parseOnThisDayFeed`）。
- 新增 3 个测试文件 18 个用例（life 9 / file 5 / culture 4，测试总数 348 → 366）；14 个 Vue 组件手写（WebAudio / Canvas / MediaRecorder / getUserMedia / SpeechSynthesis）。
- `catalog.ts` 258 → **272 项：269 可用 + 3 规划中**；图片处理 30 → 34、文件与开发 59 → 61、生活计算 122 → 129、传统文化 7 → 8。
- 三语迁移 14 个工具（zh-CN 2824 → 2946 条）；新增 `metro.start/stop`、`sign.size`、`record.start/stop`、`snapshot.close`、`cert.choose`、`docx.choose`，`speech.sample` 的 VOMCOM 占位改为「昊炀开源工具箱」。

与旧站差异：

- `onthisday` 旧站经 `/api/onthisday` 服务端代理并缓存；新站改为浏览器直连 `zh/en.wikipedia.org` REST 与 `api.wikimedia.org` 四个端点（12 秒超时逐个回退），区分「空结果」与「读取失败」。 mainland 网络不可达维基时显示「暂时读不到维基百科，请稍后再试。」。
- `hitokoto` 旧站已由浏览器直连，新站保持；`kuaidi` 旧站经按钮查询，新站改为输入即算（computed）。
- `cert` 上传的 DER 字节自动包成 PEM 回填，旧站仅 1MB 上限；`docx` 改为输入框可直接编辑提取出的文本。
- 旧站 `metro` 未限制 running 状态切换；新站节拍器在改变 BPM 时重建定时器且保留当前拍号，卸载关闭 AudioContext；`piano` 卸载移除键盘监听并停止全部发声。

验收与体积：

- `pnpm verify` 全绿：i18n 2946 条 / 272 工具、typecheck、366 tests、Web 构建。
- 无头 Chrome E2E **15/15 通过**（假麦克风 / 摄像头）：首页 272 卡（269 可用 + 3 规划）；节拍器 120 BPM 1.3 秒 ≥2 拍且按钮 停止、240 读数、停 → 开始；钢琴 15 白 10 黑、键盘 Z 点亮 C4 松开熄灭、指针点亮 C5；画板落笔像素 (48,49,51)，粗细 28，清空 → 白；电子签名落笔 alpha 255、清空 → 0；语音合成默认文案含「昊炀开源工具箱」、语速 1.2 标签、空文本禁用朗读、朗读 + 停止无报错；录音假麦克风 1 秒 → blob 音频与下载按钮；取色默认 #16baaa / rgb(22, 186, 170) / hsl(174, 79%, 41%)、非法 HEX 报错、#ff0000、上传 40×40 红蓝图点左/右分别得 #ff0000 / #0000ff；直尺 96 PPI → 银行卡 323.53px / 21 刻度 / 标尺 771.91px，200 PPI → 674.02px，10 → 报错；摄像头 640×480 拍照得 PNG 预览并可关闭释放流；证书上传 DER → PEM + 5 行（CN=example.test… / 1234abcd / 2026-12-23 14:39:19 UTC → 2027-12-23）；Word 上传 txt 拒绝、docx 抽出含 & 实体的多段文本、简易 PDF 生成无错；一言桩 → 引言 + 「— 作者 · 测试出处」、失败提示；历史上的今天桩 → 2 条按年份升序（1969、2020）含链接与维基署名、空日期 / 空 feed / 离线三种提示；快递单号 SF → 顺丰 · 较可信、EA → EMS · 较可信、199… → 3 家（可能 / 可能 / 存疑）、ZZ → 未能识别、abc → 报错、清空复原。
- 体积：首页主包 543.0 KB（gzip 203.4 KB）；14 个新组件 1.8–6.3 KB（Cert 6.3、Docx 4.6、Kuaidi 4.3、OnThisDay 4.2）；共享 `plans` 块 0.6 KB；无新增第三方依赖。

剩余 12 个：`weather`、`ip`、`fx`、`dog`、`cat`、`bingpic`、`whois`、`dns`、`http`、`icp`、`pubdns`、`iptoolbox`（均需第三方接口 / 服务端代理 / 非浏览器协议，留待桌面端或可选本地服务）；`payqr` 需服务端短链，不并入。

### 3.19 批次 18 · 在线查询与公开 API（v0.10.0 开发中，已完成 9 个）

| 新工具 id | 旧 slug | 分类 | 说明 / 规则 |
|---|---|---|---|
| `weather` | weather | 生活计算 | 天气预报：定位（浏览器 geolocation + BigDataCloud 反查）或搜索城市（Open-Meteo Geocoding 多候选切换），当前天气 + 6 项指标 + 24 小时 + 7 天温度区间，数据来自 Open-Meteo |
| `ip` | ip | 文件与开发 | IP 归属：GeoJS 查询任意 IP / 本机，GeoJS · ipify · ipify IPv6 · SeeIP 四来源并排，Cloudflare STUN 收集 WebRTC 候选地址，本地 Canvas 摘要 + 9 项浏览器概况 |
| `fx` | fx | 生活计算 | 汇率换算：12 个常用币种、金额校验、互换、金额 → `rate` → 结果四位小数、牌价日期与货币对行，数据来自 jsDelivr currency-api |
| `dog` | dog | 生活计算 | 随机狗图：dog.ceo 随机图片，可重复抽取、加载失败提示 |
| `cat` | cat | 生活计算 | 猫咪冷知识：catfact.ninja 随机英文冷知识，可再来一条、失败提示 |
| `whois` | whois | 文件与开发 | Whois 查询：按 IANA RDAP bootstrap 匹配注册局（域名 / IPv4），回退 `rdap.org`，输出名称、注册商、状态、NS、注册 / 到期 / 更新与 DNSSEC；只做 IP 字面量内网校验 |
| `dns` | dns | 文件与开发 | DNS 查询：AliDNS → Cloudflare → Google DoH（JSON）三级回退，支持 A / AAAA / CNAME / MX / TXT / NS / SOA / CAA / PTR，输出 `name  ttl  data` |
| `pubdns` | pubdns | 文件与开发 | 公共 DNS 列表：16 家静态 IPv4 / IPv6 地址，逐条复制 IPv4 列表 |
| `iptoolbox` | iptoolbox | 文件与开发 | IP 工具箱：IP 归属、IP 数字转换、网段计算、IP 范围转网段、IPv6 本地网段 5 个入口（router-link） |

代码结构变化：

- `net-tools` 新增 `weather.ts`（weatherIcon / weatherTheme / weatherLabelKey / windArrow）、`dns.ts`（DNS_TYPES / dohEndpoints / parseDohJson / formatDnsRecords）、`rdap.ts`（parseRdap / matchDnsBase / matchIpv4Base / ipv4InCidr / isPrivateIpLiteral 等）、`pubdns.ts`（PUB_DNS 16 条）、`ip-info.ts`（IP_SOURCES / classifyIp / IP_TOOLBOX_SLUGS）。
- `life-tools` 新增 `fx.ts`（FX_CODES / parseFxRate）；`fx` 的 fetch 失败与币种对缺失分别给出明确错误。
- 新增 2 个测试文件 12 个用例（net 9 / life 3，测试总数 366 → 378）；9 个 Vue 组件手写；无新增第三方依赖。
- `catalog.ts` 272 → **281 项：278 可用 + 3 规划中**；文件与开发 61 → 66、生活计算 129 → 133。
- 三语迁移 9 个工具（zh-CN 2946 → 3097 条）；`whois` 旧文案中用于「名称」行的键与工具标题键冲突，标题保留在 `name`、行标签改名 `labelName`；为 `whois` / `dns` 补充 `query`、`missing`、`invalid`、`private`、`notfound`、`upstream`、`type`、`failed` 错误文案。

与旧站差异：

- 旧站 `whois` / `dns` / `ip` / `fx` / `weather` / `dog` / `cat` / `onthisday` / `hitokoto` 多数已由浏览器直连公开接口或服务端代理；本批 `whois`、`dns` 从 `/api/*` 服务端路由改为浏览器直连（IANA RDAP bootstrap、RDAP 注册局、AliDNS / Cloudflare / Google DoH 均返回 CORS 头；原 `/api/dns` 的 doh.pub 因无 CORS 头被移除），`whois` 不再做 DNS 解析级内网主机判断（仅校验 IP 字面量），`dns` 域名校验与 `punycode` 复用 `file-tools` 的 `domainToAscii`。
- 旧站 `weather` 的定位、候选切换、24 小时与 7 天渲染全部保留，默认城市文案与 `dataSource` 说明不变。
- 旧站 `ip` 的 WebRTC STUN 与本地指纹保留，Canvas 文本去掉 VOMCOM；`ip` 的四来源逐个失败显示「这个来源暂时不可用」。
- `http`（任意站点状态码与响应头）、`icp`（跨域读取站点首页 HTML 抓取备案号）、`bingpic`（Bing HPImageArchive 不返回 CORS 头）受同源策略 / CORS 限制，纯静态站点无法实现，标记 **未并入（需服务端代理）**；`payqr` 仍需服务端短链，保持未并入。

验收与体积：

- `pnpm verify` 全绿：i18n 3097 条 / 281 工具、typecheck、378 tests、Web 构建。
- 无头 Chrome E2E **13/13 通过**（E2E 用 fetch / geolocation 桩验证逻辑，不依赖外网稳定性）：首页 281 卡（278 可用 + 3 规划）；天气自动定位失败后回退北京（北京 → 23°C 晴 · 体感 22°C · clear 主题 · 湿度 56% / 风 12 km/h E / 紫外线 5 / 降水 0.2 mm / 日出 07:20 / 日落 17:00 · 24 小时 · 7 天 / 今天），搜 Tokyo 得东京 + 大阪两候选并切换到大阪，未知城市与定位拒绝提示；IP 四来源（1.2.3.4 / 1.2.3.4 / 2400:3200::1 / 5.6.7.8）、本机 7 行、指纹 9 行与 Canvas 摘要，查询 8.8.8.8 得美国加州山景城 6 行，WebRTC 区域落定（列表或空提示）；汇率 100 USD → 712.3400 CNY、互换 CNY → USD 14.0400、币种对不可用 / 金额 0 / 离线三类错误；狗图 URL 与 alt、失败提示；猫冷知识文本与失败提示；Whois example.com 8 行（含 DNSSEC）、8.8.8.8 8 行、404 / 内网 / 非法 / 空四类错误；DNS A 两条、MX 一条、AliDNS 503 时回退 Cloudflare、NXDOMAIN 空记录，以及全部失败 / localhost / 非法 / 空提示；公共 DNS 16 卡 16 复制按钮（Google / Cloudflare IPv4+IPv6）；IP 工具箱 5 个链接文案与 href，点击跳到 `#/tools/ip`。
- 体积：首页主包 558.2 KB（gzip 209.1 KB）；9 个新组件 1.0–10.9 KB（Weather 10.9、Ip 6.6、Whois 4.1、Fx 3.6、Dns 3.4）；共享 `rdap` 块 2.0 KB、`ip-info` 块 0.6 KB。

剩余 0 个待迁移：`http`、`icp`、`bingpic` 需服务端代理、`payqr` 需服务端短链，共 4 个未并入；`base64` / `json` / `img64` / `lunar` / `findrep` / `leave` 等 6 个由现有工具覆盖。旧站 282 个工具已全部有明确归属。

> 后续：原 3 个规划中工具（文件批量改名 / URL 状态检测 / 字幕格式转换）已在批次 19（v0.11.0 开发中）全部实现，见 `CHANGELOG.md`。

## 4. 后续批次建议

| 批次 | 范围（旧 slug 示例） | 说明 |
|---|---|---|
| ~~2 · 开发辅助~~ ✅ 已完成 24 个 | 见 3.1、3.16、3.17 | 已并入 `json2ts`、`markdown`、`sql`、`yaml`、`cron`、`jwt`、`csv`、`lines`、`namestyle`、`textcase`、`extract`、`wrap`、`punct`、`mdtable`、`crongen`、`xml`、`decode`、`js`、`css`、`html`、`macoui`、`hanzi`、`kin`（`findrep` 由 `text-replace`、`base64` 由 `codec`、`json` 由 `json-format` 覆盖） |
| ~~3 · 编码 / 网络计算~~ ✅ 已完成 14 个 | 见 3.2 | 已并入 `aes`、`hmac`、`otp`、`ulid`、`hex`、`bytes`、`rgb`、`ipnum`、`subnet`、`iprange`、`ipv6ula`、`macgen`、`randport`、`basicauth` |
| 4 · 图片 / PDF / 媒体 ✅ 已完成 | 图片 8 个（3.3）+ 媒体 11 个（3.4）+ PDF 10 个（3.5）已完成；`textimg` 随批次 15（3.16）并入；仅剩 `payqr` | `payqr` 需服务端短链，暂不并入 |
| 5 · 生活计算 / 财税 / 农历扩展 ✅ 已完成 | 生活计算 15 个（3.6）+ 校验与节气 8 个（3.7）+ 财税与干支/生活 15 个（3.8）+ 农历扩展与中文小工具 12 个（3.9）+ 实用小工具与 SEO 标签 16 个（3.10）+ 实用小工具、链接与时间补遗 15 个（3.11，另 `findrep` 由 `text-replace` 覆盖）+ 财税劳动、贷款储蓄与法律估算 18 个（3.12，另 `leave` 由 `nianjia` 覆盖）+ 生活杂项估算 16 个（3.13）+ 生活小工具、纸张与文本统计 16 个（3.14）+ 字号权限、脱敏与随机小工具 8 个（3.15）+ 计算器、编码与互动小工具 19 个（3.16）+ 编码格式、本地查询与图片小工具 21 个（3.17）+ 画布 / 音频 / 互动 / 证书 / Word 14 个（3.18）+ 在线查询与公开 API 9 个（3.19）已完成；剩余需服务端 3 个（http、icp、bingpic） | 金融/社保/税务类必须逐项复核公式并标注“仅供参考”；农历扩展可直接复用 `culture-tools` |
| 6 · 需要执行环境改造（剩余 3 个） | http、icp、bingpic | `http` 需服务端读取任意站点状态码与响应头、`icp` 需跨域读取站点首页 HTML 抓取备案号、`bingpic` 的 Bing 壁纸接口不返回 CORS 头，纯静态站点无法直连；whois（RDAP）、dns（DoH）、weather（Open-Meteo）、ip（GeoJS 多源）、fx（currency-api）、dog、cat、onthisday、hitokoto 已在 3.14–3.19 改为浏览器直连公开且允许 CORS 的接口并保留降级提示 |
| 7 · 目录 / 后台 / 支付 | public-apis 目录（1700+ 条）、admin、pay、paylink、collect、feedback | 目录可做成独立“开发者 API 目录”页面；后台、支付、反馈与“无后台、永久免费”定位不符，**不并入** |

每批流程：读旧 `lib` 与组件 → 纯函数进对应 `packages/*` 并补测试 → 组件改写为 Vue（复用 `.hy-*` 类与 `@haoyang/ui`）→ 脚本迁移旧三语键 → `pnpm verify` → 无头 Chrome 交互/截图验收 → 更新 `docs/legacy-tools-inventory.md` 与本文件。

## 5. 来源与许可

- 旧站为本项目自有仓库（MIT），其纯函数、文案与组件设计可并入本仓库（公共包 MIT，Web 端 AGPL-3.0）。
- `zh-maps/s2t.json`、`t2s.json` 源自 OpenCC（Apache-2.0），文件内已保留出处注释。
- 新增依赖：`pinyin-pro@3.29.5`（MIT）、`tyme4ts@1.5.7`（MIT），已登记到 `docs/licensing.md`。
- 批次 2 新增依赖：`js-yaml@5.6.1`、`sql-formatter@15.10.1`、`cron-parser@5.11.0`（均 MIT），传递依赖 `luxon` / `nearley` / `moo` / `commander` / `argparse` / `railroad-diagrams` 已登记到 `docs/licensing.md`。
- 批次 3 无新增第三方依赖（AES / HMAC / TOTP 基于 WebCrypto，`packages/net-tools` 为纯 TS 实现）。
- 批次 4a（图片 8 个工具）无新增第三方依赖（使用浏览器 Canvas 2D 原生能力）。
- 批次 4b-1 新增 `uqr@0.1.3`（MIT）、`jsqr@1.4.0`（Apache-2.0）、`jsbarcode@3.12.3`（MIT）、`exifr@7.1.3`（MIT），已登记到 `docs/licensing.md`。
- 批次 4b-2 新增 `@cantoo/pdf-lib@2.11.1`（MIT）与 `pdfjs-dist@6.5.438`（Apache-2.0），均按需加载；已登记到 `docs/licensing.md`。
- 批次 5（生活计算 15 个）无新增第三方依赖（纯 TypeScript 实现）。
- 批次 6（校验与节气 8 个）无新增第三方依赖；身份证地区表 `idcard-regions.json` 来自旧站（数据源 GB/T 2260，MIT `gb-t-2260`），已登记到 `docs/licensing.md`。
- 批次 7（财税、干支生肖与生活计算 15 个）无新增第三方依赖（纯 TypeScript 实现）。
- 批次 8（农历扩展、日期与中文小工具 12 个）无新增第三方依赖：万年历复用既有 `tyme4ts`；免疫规划示意表 `yimiao-data.json` 与节假日安排均为旧站自有静态数据（MIT）。
- 批次 9（实用小工具、文本与 SEO 标签 16 个）无新增第三方依赖：`slugify` 复用既有 `pinyin-pro`；新增第 12 个公共包 `packages/seo-tools`（MIT，纯 TS）。
- 批次 10（实用小工具、链接、时间与补遗 15 个）无新增第三方依赖（纯 TypeScript；`randomToken` 使用浏览器 WebCrypto，`colorHarmony` 复用既有颜色换算）。
- 批次 11（财税劳动、贷款储蓄与法律估算 18 个）无新增第三方依赖（纯 TypeScript 数学估算）。
- 批次 12（生活杂项估算 16 个）无新增第三方依赖（纯 TypeScript 数学估算）。
- 批次 13（生活小工具、纸张与文本统计 16 个）无新增第三方依赖（纯 TypeScript）。
- 批次 14（字号权限、脱敏与随机小工具 8 个）无新增第三方依赖（纯 TypeScript / WebCrypto）。
- 批次 15（计算器、编码与互动小工具 19 个）无新增第三方依赖（纯 TypeScript / Canvas / WebAudio / WebCrypto；`emoji` 与 `symbols` 为旧站静态数据，MIT）。
- 批次 16 新增 `relationship.js@1.2.9`（MIT，亲戚称呼）；其余为纯 TypeScript / Canvas；静态数据 `areacode-data.json`、`postal-data.json`、`chengyu-data.json`、`hotline-data.json`、`mac-oui-data.json` 均来自旧站（MIT，来源注释见各模块文件头），已登记 `docs/licensing.md`。
- 批次 17（画布 / 音频互动、证书与 Word 14 个）无新增第三方依赖：WebAudio / Canvas / MediaRecorder / getUserMedia / SpeechSynthesis / DecompressionStream 均为浏览器原生能力，`cert`（ASN.1）与 `docx`（zip 解析）为纯 TypeScript，无新增静态数据文件。
- 批次 18（在线查询与公开 API 9 个）无新增第三方依赖；运行时直连公开且允许 CORS 的接口：Open-Meteo（预报 / 地理编码）、BigDataCloud（逆地理）、GeoJS / ipify / SeeIP、jsDelivr currency-api、dog.ceo、catfact.ninja、IANA RDAP bootstrap、RDAP 注册局、AliDNS / Cloudflare / Google DoH、Wikimedia REST（onthisday，批次 17）；`http`、`icp`、`bingpic` 需服务端代理未并入。
- 旧站文档里已有的 clean-room 约束（不复制 it-tools、fly63 等源码）继续沿用；后续批次引入新依赖时同步登记许可证。
- 建议：旧站仓库当前有约 246 个未提交改动，合并没有修改它；请尽快在 `E:\Cursor\public-api-tools` 执行一次提交或打包备份，避免误删。
