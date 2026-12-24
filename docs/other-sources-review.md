# 第三方源码评审：我爱工具网源码（不合并）

- 评审对象：`D:\360极速浏览器X下载\我爱工具网源码`
- 评审时间：2026-12-23
- 结论：**不合并源码**；只做功能点对照参考。该目录不进入本仓库，也不复制其中任何 PHP / HTML / JS / 样式 / 文案 / 图标 / 数据文件。
- 后续（2026-12-24）：按功能清单用 TypeScript + Vue **独立重写** 10 个工具并随 v0.12.0 发布，见第 5 节。

## 1. 盘点

| 项 | 现状 |
|---|---|
| 技术栈 | ThinkPHP 5.1（`topthink/framework 5.1.*`）+ PHP ≥ 5.6 服务端渲染；`cccyun/think-captcha` |
| 规模 | 约 20 MB；`application/index/view/index/` 下 **163 个模板**，首页导航约 **153 个工具链接**，分 9 类（JSON 工具 13、格式化转换 31、加解密编码 28、文本数字 19、网络 11、站长 13、计算 16、其他 11、对照列表 11） |
| 前端资产 | jQuery 1.12.4、Bootstrap、CodeMirror、layer、各语言代码格式化脚本（`public/static/script` 约 4.1 MB）；另有 10 MB `QQWry.dat` IP 库 |
| 后端 | 单控制器 `application/index/controller/Index.php`，含 `uuid/guid/md5/caiji/ip/favicon/gzip/checkkeyword/chameta/webstatus/whois/chaicp/lishishangdejintian/checkweixin/remotejson/camelcase` 等分支与 `api()` 接口 |
| 外部依赖 | 硬编码第三方接口，例如 `api.oick.cn`（含 `apikey` 参数）、`cgi.urlsec.qq.com`、以及指向 `pcjson.com` 的远程请求；`caiji` 等采集分支 |
| 授权/许可 | `composer.json` 只声明 ThinkPHP 框架（Apache-2.0）；业务代码（控制器、模板、脚本、样式）**没有任何作者授权、LICENSE、README 或版权声明** |

## 2. 为什么不能直接合并

1. **许可不明**：业务代码没有许可证即默认“保留所有权利”，无法合法并入以 AGPL-3.0 / GPL-3.0 / MIT 发布的仓库；下载站分发的源码还可能是二次转售或破解版本。
2. **架构不兼容**：它是 PHP 服务端渲染（每个工具一个 HTML 模板 + 部分 PHP 接口），我们是 Vue 3 + TypeScript 静态站 + Tauri 2 桌面壳、“第一阶段无后端”。把 PHP 搬进来等于另起一个后端服务，违背仓库架构与“纯本地优先”的定位。
3. **依赖陈旧且含网络/密钥风险**：jQuery 1.12（已停止维护）、服务端抓取外部站点、硬编码第三方 API Key、`caiji` 采集等，不适合并入开源产品；`QQWry.dat` 10 MB 亦无明确再分发许可。
4. **内容高度重叠、增量有限**：其工具集中在 JSON / 代码格式化 / 加解密编码 / 文本数字 / 计算 / 查询，与现有 33 个工具及旧站 282 个工具清单大量重复（JSON、SQL/HTML/JS 格式化、Base64/哈希/加密、正则、UUID、时间戳、二维码、计算器等）。真正有补充价值的是“站长/网络类”——whois、ICP、DNS、关键词/收录、URL 状态、favicon 等，属于我们规划中**需要执行环境改造（桌面端或可选本地服务）的批次**，不是把 PHP 代码搬进来。
5. **文案/素材版权**：模板里的中文说明、图标、页面结构即便功能点可参考，也不应复制；我们是三语（zh-CN / zh-TW / en-US）自写文案与自绘界面。

## 3. 可以怎么用

- 只把它的分类与工具名当作**功能点线索**，用于核对旧站 282 个工具的缺口（例如站长/SEO 类）。
- 后续如需做联网类工具（批次 6：whois / dns / icp / http / 关键词排名等），用 TypeScript 独立实现，优先使用公开、稳定、允许程序访问的接口，并在界面明确“联网”与隐私边界；桌面端实现时放在 Rust / Tauri 侧代理，避免浏览器 CORS 与把密钥打到前端。
- 如需留存，建议把该目录归档压缩后从工作盘移走，避免和本仓库混淆。

## 4. 与旧站（`E:\Cursor\public-api-tools`）的取舍区别

| 来源 | 许可 | 处理 |
|---|---|---|
| 旧工具站 `public-api-tools`（自有项目） | MIT | 源码级分批移植（见 `docs/merge-old-site.md`） |
| `我爱工具网源码`（第三方、无授权声明） | 不明 | **不复制、不合并**，仅作功能点参考 |
| it-tools / 极速箱 / OmniTools 等开源项目 | GPL-3.0 / Apache-2.0 / MIT 等 | **不复制**；只做同类对比与差异定位（见 `docs/competitive-landscape.md`） |

## 5. v0.12.0：按功能清单独立重写（未复制源码）

评审结论保持不变（不合并、不复制）。2026-12-24 按「只参考功能点」的方式，用 TypeScript + Vue 独立重写了 10 个补齐短板的工具，随 **v0.12.0** 发布：

| 工具 | 分类 | 对应功能点 | 独立实现要点 |
|---|---|---|---|
| 文章自动排版 `article-format` | 自媒体 | 文章自动排版 | 文本行状态机：代码围栏、标题 / 列表 / 引用、普通段落（软换行合并、全角缩进、中英文空格、中文标点） |
| 关键词密度检测 `keyword-density` | SEO | 关键词密度 | 目标词计数与密度；中文 2–4 字滑窗 + 英文单词，停用词与覆盖短词过滤 |
| Meta 标签优化分析 `meta-audit` | SEO | Meta 标签分析 | 本地正则解析 HTML，11 项检查 + 0–100 评分（无 DOM、无网络） |
| JSON 转实体类 `json-entity` | 文件与开发 | JSON 生成 C# / Java / Go 实体 | 自研 schema 推断（数组合并字段、可选性、int / double）与三语言代码生成 |
| 正则生成代码 `regex-code` | 文件与开发 | 正则生成代码 | 五语言片段生成、分隔符与引号转义、flags 校验 |
| XPath / CSS 选择器 `xpath` | 文件与开发 | XPath 工具 | 浏览器 DOMParser + XPathEvaluator 求值，支持属性 / 文本 / 函数返回值与 CSS 模式 |
| HTML / Markdown 互转 `html-markdown` | 文本处理 | HTML 与 Markdown 互转 | 自研容错 HTML 解析器 → Markdown；反向复用安全 Markdown 渲染 |
| 在线运行代码 `run-code` | 文件与开发 | 运行 JS / HTML / CSS | `sandbox` iframe（无同源权限）+ console / error / unhandledrejection 拦截回传 |
| 字符串压缩与解压 `string-compress` | 文本处理 | 字符串压缩 | `CompressionStream("deflate-raw")` + Base64URL，流式解压限额 4 MB |
| 文字特效与竖排 `text-effects` | 文本处理 | 文字竖排 / 翻转 / 特效 | Unicode 数学字母与组合符映射、倒序 / 上下翻转、竖排矩阵（从右到左） |

未复刻的项与原因：

- **JS 加密 / 混淆类**（`endecodejs`、`confundirjs`）：`eval` 混淆属于反面模式，不复刻；
- **服务端抓取 / 第三方接口类**（文章采集、Gzip / 响应头检测、ICP 备案、微信域名检测）：浏览器 CORS 与第三方接口限制，计划放到桌面端本地服务或不再并入；
- **JSON 上下 / 左右视图、定时刷新**：属界面花样或过时做法，现有工具已覆盖核心需求。

这些工具的实现均为全新代码，未复制该目录的任何 PHP / HTML / 模板 / CSS / JS 文案 / 图标 / 数据文件；三语文案自写，纯函数均有单元测试（`packages/*/src/batch20.test.ts`，26 个用例），端到端由 `.work/e2e_batch20.mjs` 覆盖。

## 6. gongjux.com 对照（2026-12-24）

- 对照对象：<https://gongjux.com/> 首页列出的 27 个在线工具。
- 比对结果：23 个功能已由现有工具覆盖；4 个缺失功能（gzip 在线检测、浏览器指纹检测、UserAgent 生成、硬盘整数分区）按公开功能描述独立实现，随 v0.14.0 发布。
- 合规：未复制该站的 PHP / JS / HTML / CSS / 文案 / 图标 / 数据文件；分区计算按公开的柱面与经验公式实现，参考站仅用于核对 1–200 GB 的数值结果。

## 7. toolshu.com 对照（2026-12-24）

- 对照对象：<https://toolshu.com/> 首页与 7 个分类页（生活日常 38、办公学习 60、游戏娱乐 17、视频处理 6、音频处理 8、图像处理 31、编程开发 29，共约 189 个在线工具）。
- 比对结果：绝大多数工具已由现有工具覆盖（PDF 全套、图像压缩 / 裁剪 / 转换 / EXIF / 水印 / 二维码 / 条形码 / 九宫格 / 拼图 / ICO / 占位图、日期 / 生肖 / 个税 / 单位 / 黄历 / 抽签 / 密码 / 转盘 / 按键、文本替换 / 标点 / 字数 / 简繁 / 拼音 / 成语、PDF / 进制 / UUID / WebSocket / XML / JS / CSS 格式化等）；10 个缺失且可纯本地实现的功能按公开功能描述独立实现，随 v0.15.0 发布：PNG 信息查看与编辑、GIF 拆帧、像素头像生成、SVG 在线预览、目录树生成、SSE 调试与解析、化学元素周期表、世界各国首都查询、英语音标表、色盲色弱测试。
- 未复刻：视频 / 音频处理（需 FFmpeg 或重编码）、OCR / 图形验证码识别 / 条码识别 / DICOM、录屏 / 局域网互传 / 安卓投屏 / 大模型对话 / M3U8 播放器（需原生能力、外部服务或大体积依赖）、优惠券聚合、依赖第三方接口的 QQ 群 / QQ 头像，以及 17 个网页小游戏（不属于工具属性）。
- 合规：未复制该站的 HTML / CSS / JS / 文案 / 图标 / 数据文件；元素周期表、首都、音标、点阵数字、调色板与色块生成算法均为自行整理或独立编写，参考站仅用于核对功能范围。
