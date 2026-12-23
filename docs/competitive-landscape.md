# 同类开源项目与差异定位

- 数据时间：2026-12-23（GitHub API 实时查询；星标数与最近推送时间会继续变化）
- 用途：新增工具前确认是否已有成熟实现、写清楚的差异化叙事、避免商标/代码/素材层面的重复。

## 1. 同类项目（按 Star 排序）

| 项目 | 技术 / 平台 | Stars | 许可证 | 最近推送 | 定位与特点 |
|---|---|---:|---|---|---|
| [CorentinTh/it-tools](https://github.com/CorentinTh/it-tools) | Vue 3 / Web | 41,558 | GPL-3.0 | 2026-12-19 | 开发者在线工具集，约 90 个工具，含中文界面；生态最大 |
| [gchq/CyberChef](https://github.com/gchq/CyberChef) | JS / Web | 36,837 | Apache-2.0 | 2026-12-21 | 英国 GCHQ 出品；加解密、编码、数据分析 |
| [DevToys-app/DevToys](https://github.com/DevToys-app/DevToys) | C# / Windows·macOS·Linux | 32,427 | MIT | 2026-09-29 | 桌面开发工具箱，Fluent UI，多语言 |
| [iib0011/omni-tools](https://github.com/iib0011/omni-tools) | React / TS / Web | 10,977 | MIT | 2026-12-07 | 自托管工具集；图片、PDF、视频、JSON |
| [rubickCenter/rubick](https://github.com/rubickCenter/rubick) | Electron / 桌面 | 10,067 | MIT | — | uTools 的开源替代，插件式启动器 |
| [Ice-Hazymoon/MikuTools](https://github.com/Ice-Hazymoon/MikuTools) | JS / Web | 4,418 | — | — | 中文作者的轻量在线工具集合 |
| [work7z/MDGJX 秒达工具箱](https://github.com/work7z/MDGJX) | TS / 桌面 + Web | 872 | AGPL-3.0 | 2025-02-03 | 中文优先、插件化，曾集成 it-tools 汉化；已停更 |
| [star7th/jisuxiang 极速箱](https://github.com/star7th/jisuxiang) | Next.js / Web | 497 | Apache-2.0 | 2026-12-06 | 中文优先的 35 个开发工具，Docker 自托管 |
| [willjayyyy/next-tools](https://github.com/willjayyyy/next-tools) | Vue 3 / Web | 29 | GPL-3.0 | 2026-08-27 | it-tools 的中文重写分支，120+ 工具、10 种语言 |
| [YouRen1320/youren-tools](https://github.com/YouRen1320/youren-tools) | Astro + React / Web | 0 | MIT | 2026-12-02 | 中文优先、本地处理，约 21 个工具（PDF / 图片 / 文本） |

闭源但争抢同一批搜索流量：tool.lu、json.cn、bejson、uTools、He3 等。

## 2. 与我们的重叠

| 我们的工具 | 重叠程度 | 说明 |
|---|---|---|
| 文本去重/统计/替换/比较、正则、JSON 格式化、Base64/URL、时间戳、哈希、密码、UUID、图片压缩/转换、CSV/JSON、YAML、SQL、JWT、Cron、Markdown | **高度重叠** | it-tools、极速箱、MikuTools、omni-tools 等基本都有，且工具数量更多（it-tools 约 90 个） |
| 大小写、命名转换、行处理、折行、标点、表格转 Markdown、文本提取 | 部分重叠 | 中文场景（标点、全半角、拼音、简繁）是其中文竞品的相对空白，但仍非独占 |
| 简繁转换、汉字转拼音、人民币大写、公历农历互转（干支/生肖/节气/闰月） | **基本不重复** | 大型开发者工具箱普遍不做或很浅；传统文化工具是现成差异点 |
| 旧站待迁的长尾（生活计算、财税、社保、字幕、自媒体、SEO/站长、联网查询） | **差异化最大** | it-tools 类开发者工具箱基本不碰；需要独立实现与合规接口 |

一句话：**做“又一个 JSON/Base64 工具箱”是重复的，且很难超过 it-tools；做“面向中文站长、自媒体与传统文化爱好者的开源工具箱”没有直接对手。**

## 3. 差异定位（建议对外的说法）

1. **站长线（最核心）**：采集 + WordPress / Z-Blog / 帝国 CMS 等发布能力（工作区已有 Python 原型 `cms-collect-publisher/`，规划在桌面端阶段以 TS/Rust 或 sidecar 方式接入）；SEO / 站点运维工具。
2. **传统文化线**：农历、干支、节气、生肖（已上线），后续古籍/节气扩展。
3. **自媒体创作线**：字幕 SRT/VTT、口播分段、封面、标题评分，与“昊炀解说”短视频 IP 协同。
4. **三端 + 三语 + 永久免费**：Web + Windows + macOS；zh-CN / zh-TW（台湾用语本地化）/ en-US；不设付费墙、无遥测、本地处理优先、全部源码公开。it-tools 无桌面端，DevToys 无 Web 端，同时做到三端同源的项目很少。
5. **把通用工具当入口，不当卖点**：保留并继续补全，但不以“工具数量多”宣传，避免与 it-tools 比数量。

## 4. 合规边界

- 不复制上述任何项目的代码、文案、图标、Logo、模板与数据文件；功能相似不构成著作权侵权，但代码/素材直接照搬会。
- 项目名、Logo、中文名保持自有（「昊炀开源工具箱 / HAOYANG OPEN SOURCE TOOLBOX」），商标按档案路线单独处理。
- 新增依赖只用宽松/兼容许可（MIT / Apache-2.0 / BSD / ISC 等），逐项登记到 `docs/licensing.md`；GPL/AGPL 项目代码不复制。
- README 中公开对比并按事实署名（链接 + 许可证），不使用贬损性表述。

## 5. 维护方式

- 每季度复查一次本表数据（Star、最近推送、工具数、许可变化）。
- 每迁入一个旧站工具前：在 it-tools、极速箱目录里确认是否已有同名同功能；有则记录差异点（中文特色、本地化、三端等）。
- 若发现与本仓库工具列表高度一致的开源项目，优先“对齐 + 差异化”，不做重复造轮子式投入。
