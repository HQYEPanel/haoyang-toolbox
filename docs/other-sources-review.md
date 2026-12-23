# 第三方源码评审：我爱工具网源码（不合并）

- 评审对象：`D:\360极速浏览器X下载\我爱工具网源码`
- 评审时间：2026-12-23
- 结论：**不合并源码**；只做功能点对照参考。该目录不进入本仓库，也不复制其中任何 PHP / HTML / JS / 样式 / 文案 / 图标 / 数据文件。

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
