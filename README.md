# 昊炀开源工具箱 · HAOYANG OPEN SOURCE TOOLBOX

[![CI](https://github.com/HQYEPanel/haoyang-toolbox/actions/workflows/ci.yml/badge.svg)](https://github.com/HQYEPanel/haoyang-toolbox/actions/workflows/ci.yml)
[![Deploy Web](https://github.com/HQYEPanel/haoyang-toolbox/actions/workflows/deploy.yml/badge.svg)](https://github.com/HQYEPanel/haoyang-toolbox/actions/workflows/deploy.yml)
[![Release](https://img.shields.io/github/v/release/HQYEPanel/haoyang-toolbox)](https://github.com/HQYEPanel/haoyang-toolbox/releases)
[![License](https://img.shields.io/badge/license-AGPL--3.0%20%2F%20GPL--3.0%20%2F%20MIT-blue.svg)](#许可与品牌)

**在线使用：<https://hqyepanel.github.io/haoyang-toolbox/>**

永久免费、源码公开的实用工具平台。以「昊炀解说」为内容与个人品牌，以「昊炀开源工具箱」为长期产品：**Web + Windows + macOS、简体中文 / 繁體中文 / English、本地处理优先**。

> 当前状态：**v0.31.0**（2026-12-26 发布）—— M1 基础架构 + 工具扩充批次 1 至批次 38（含 348 个科学计算工具，其中 317 个由数据驱动公式计算器框架生成，并有 5 个交互实验室）+ 二十轮全仓审计 + 桌面端原生 HTTP 通道（M1，tauri-plugin-http）。**683 个可用工具**、无规划中卡片，三语、单元测试、CI、许可证与文档齐全。

## 当前状态

| 项 | 状态 |
|---|---|
| Monorepo（pnpm workspace） | ✅ `apps/web`、`apps/desktop`、`packages/*`（13 个公共包） |
| 前端与共享逻辑 | ✅ Vue 3.5 + TypeScript 5.9 + Vite 8，公共包为纯 TS |
| 三语框架 | ✅ zh-CN / zh-TW / en-US（zh-CN 7415 条文案）；`pnpm check:i18n` 校验键集合、禁用字符与工具目录对齐 |
| 可用工具 | ✅ **683 个**（见下表） |
| 规划中工具卡片 | ✅ 0 个（原 3 个规划工具「文件批量改名」「URL 状态检测」「字幕格式转换」已在 v0.11.0 全部上线） |
| 单元测试 | ✅ **704 个用例**（vitest），覆盖 core / text-tools / file-tools / image-tools / culture-tools / dev-tools / net-tools / pdf-tools / life-tools / science-tools / seo-tools 与 apps/web（桌面端 nativeFetch 桥接） |
| Web 构建 | ✅ `pnpm verify` 全绿（i18n 检查 + 类型检查 + 测试 + 构建） |
| Tauri 2 桌面壳 | ✅ 配置、Rust 入口、最小授权 capabilities（`core:default` + 限定 http/https 的 `http:default`）、`tauri-plugin-http` 原生 HTTP 通道（Rust 侧 reqwest，13 个联网工具在桌面端不受浏览器 CORS 与混合内容限制）、全套平台图标；已通过 GitHub Actions（`windows-latest`）在 v0.11.0 起持续构建成功，产出 `haoyang-toolbox.exe`、MSI 与 NSIS 安装包（artifact `haoyang-toolbox-windows`，见 Desktop Build 工作流；CSP 已放行在线工具所需 `connect-src https:`、`img-src https:` 与录音回放 `media-src blob:`）；本机无 Rust 工具链，本地构建仍需安装 Rust |
| 许可证与社区文件 | ✅ AGPL-3.0 / GPL-3.0 / MIT / CC BY-SA 4.0 全文，CONTRIBUTING / SECURITY / CODE_OF_CONDUCT，GitHub Actions CI |
| 后续工具包 | ⏳ `ai-tools`、`media-tools` 在对应里程碑创建（`seo-tools` 已于 v0.10.0 随「网页分享标签」创建） |

## 快速开始

环境：Node.js ≥ 22.12（Vite 8 / Vitest 5 的要求；本机 22.23.4）、pnpm 10+（仓库锁定 pnpm 11.2.2）。

```bash
pnpm install
pnpm dev          # 启动 Web 开发服务 http://localhost:5173
pnpm verify       # 三语检查 + 类型检查 + 单元测试 + Web 构建
pnpm build        # 仅构建 Web 到 apps/web/dist
pnpm preview      # 预览构建产物
```

桌面端需要另外安装 Rust stable（≥ 1.94，`tauri-plugin-http` 2.10 的要求）与平台依赖（Windows：MSVC Build Tools + WebView2；macOS：Xcode Command Line Tools）：

```bash
pnpm desktop:icon   # 已执行过；修改 assets/brand/icon-1024.png 后重新生成图标
pnpm desktop:dev    # Tauri 窗口 + Vite 开发服务
pnpm desktop:build  # 打包安装包
```

## 目录结构

```text
haoyang-toolbox/
├── apps/
│   ├── web/                  # Web 端（Vue 3 + TS + Vite；hash 路由，可部署到任意静态托管）
│   │   └── src/
│   │       ├── views/        # HomeView / ToolView / AboutView
│   │       ├── tools/        # catalog（工具目录）、components（id→组件映射）、683 个工具组件（317 个公式计算器共用 FormulaTool.vue，5 个交互实验室各有独立组件）、imageRuntime、useImageTool、qrRuntime、pdfRuntime、nativeFetch（桌面原生 HTTP / Web 回退）
│   │       ├── i18n.ts       # vue-i18n 初始化、语言检测与切换
│   │       └── router.ts
│   └── desktop/              # Tauri 2 桌面壳（加载 apps/web 构建产物；core + http 插件）
│       └── src-tauri/        # Cargo.toml / tauri.conf.json / capabilities / icons
├── packages/
│   ├── core/                 # 工具元信息、ToolRegistry、公共类型（MIT）
│   ├── ui/                   # 设计系统 styles.css + ToolCard / CopyButton / LocaleSwitcher（MIT）
│   ├── locales/              # 三语语言包：zh-CN / zh-TW / en-US × common / tools / docs（MIT）
│   ├── text-tools/           # 去重、统计、替换、大小写/命名/行处理、提取、折行、标点、简繁、拼音、Markdown、占位假文、网址别名、罗马数字、电话拼读、打码、去标签、码位、凯撒密码、词频、数字缩写、批量生成、敏感词检测、汉字注音、HTML 表格、美元金额大写（MIT）
│   ├── file-tools/           # JSON、Base64/URL、diff、正则、哈希、时间戳、随机密码、UUID/ULID、随机令牌、进制/字节、文本↔二进制、MIME 类型表、颜色 / 配色方案、邮件 / 追踪参数 / 安全链接、vCard、AES/HMAC/TOTP、ZIP 打包、改名规则、X.509 证书、DOCX 文本提取、字符串压缩、迅雷 / 旋风链接、DES / 3DES / RC4、JSON 与查询串互转、.url 快捷方式、目录树生成、SSE 解析、鼠标与屏幕测试辅助、剪贴板统计、Windows 快捷键数据、RSA 加解密（MIT）
│   ├── image-tools/          # 图片判断、字节格式化、缩放计算、宽高比、二维码矩阵、Wi-Fi 载荷、证件照、马赛克、切图 / 拼接布局、PNG 元数据与文本块编辑、GIF 拆帧、像素头像、SVG 尺寸解析（MIT）
│   ├── culture-tools/        # 公历农历、干支纪年、生肖、二十四节气、万年历、星座、三包与免疫规划、限行、成语、历史上的今天、生肖配对、历史朝代、少数民族、中文数字与单位（MIT，tyme4ts）
│   ├── dev-tools/            # JSON 转 TS / 实体类、CSV↔JSON、Markdown 表格、名单转换、JWT、YAML、SQL、Cron、User-Agent 解析、正则生成代码、.htaccess 转 Nginx、WebSocket 地址校验、PHP 格式化、Android 按键码、HTTP 速查、gzip 响应头检测、浏览器指纹哈希、UserAgent 生成、硬盘整数分区（MIT）
│   ├── net-tools/            # IPv4/网段计算、CIDR 展开、随机 MAC/端口、Basic 认证头、天气映射、DoH/RDAP 解析、公共 DNS 列表（MIT）
│   ├── pdf-tools/            # PDF 合并、拆页、旋转、页码、水印、加密、图片 / 文字转 PDF（MIT，@cantoo/pdf-lib）
│   ├── life-tools/           # 生活计算（BMI、房贷、复利、配速、PPI、财税社保、GPA、鞋码、饮水、睡眠、步数、日期、周数、时区、千分位、单价、预计完成时间、经纬度度分秒、经济补偿金、倒计时格式化）+ 本地校验 + 个税、元素周期表、世界各国首都、英语音标表、色觉检查图、食物热量、垃圾分类、口算练习、运动热量、比例分数、统计计算（MIT，无依赖）
│   ├── science-tools/        # 溶液稀释、比尔-朗伯、能斯特、布拉格、标准大气、霍曼转移、圆管流动、梁挠度、正态分布、微生物生长、药代半衰期、DNA 翻译、寡核苷酸 Tm、缓冲液 pH、阿伦尼乌斯、Scherrer、欧拉屈曲、轴功率、线性回归、二项/泊松分布 + 数据驱动公式计算器框架（317 个：轨道/火箭/生化/生物/化工/微生物/药代/力学/材料/量子/地质/农业/密码学、数论与统计、水文地质、根区水分、信号处理、生物信息与蛋白指标公式 + 5 个交互实验室（椭圆曲线、密码轮状态、零知识与格基、小整数 RSA、Shamir 阈值共享）；MIT，无依赖）
│   └── seo-tools/            # 网页分享标签（description / Open Graph / Twitter Card）、UTM 推广链接、URL 状态检测辅助、robots.txt 生成（MIT，无依赖）
├── scripts/
│   ├── check-i18n.mjs        # 三语一致性与工具目录对齐检查
│   └── gen-brand-icon.py     # 仅用标准库生成 1024px 品牌图标源图
├── assets/brand/             # 品牌图标源图
├── docs/                     # 架构、i18n、许可证、工具规划（PRD）
├── LICENSES/                 # 各许可证全文
└── .github/workflows/      # ci.yml（校验）/ deploy.yml（Pages 部署）/ desktop.yml（桌面构建）
```

## 可用工具（683 个）

| 板块 | 可用工具 | 后续规划 |
|---|---|---|
| 文本处理（43） | 文本去重、字数统计、批量替换、文本比较、正则测试、大小写转换、命名转换、文本行处理、提取邮箱和网址、按宽度折行、中英标点、表格转 Markdown、Markdown 预览、简繁转换、汉字转拼音、人民币大写、全角半角、中文数字、占位假文、网址别名、罗马数字、电话拼读、邮箱规范化、文本打码、字符码位、去掉网页标签、凯撒密码、词频统计、数字缩写、特殊符号、摩斯电码、表情符号、ASCII 字、文章生成器、汉字查询、HTML / Markdown 互转、字符串压缩与解压、文字特效与竖排、文本批量生成、敏感词检测、汉字标注拼音、HTML 表格生成、美元金额大写 | — |
| 图片处理（38） | 图片转 Base64、图片压缩、图片格式转换、颜色工具（HEX/RGB/HSL）、图片信息、图片翻转、图片旋转、图片缩放、图片裁剪、图片加边、图片圆角、图片滤镜、二维码生成、Wi-Fi 二维码、二维码识别、条形码生成、图片水印、图片 EXIF、九宫格切图、图片拼接、长图切割、图片打码、证件照尺寸、宽高比、配色方案、渐变色、SVG 占位图、文字转图片、证件照换底色、网站图标、画板、电子签名、屏幕取色、摄像头拍照、PNG 信息查看与编辑、GIF 拆帧、像素头像生成、SVG 在线预览 | — |
| 文件与开发（92） | JSON 格式化、JSON 转 TypeScript、CSV 与 JSON、JWT 查看、YAML 转换、SQL 格式化、Cron 表达式、Base64 / URL 编解码、Unix 时间戳、字符串哈希、随机密码、UUID 生成、进制转换、字节换算、AES 加解密、HMAC 签名、ULID 生成、动态口令、IP 数字转换、网段计算、IP 范围转网段、IPv6 本地网段、MAC 地址、随机端口、Basic 认证头、PDF 合并、PDF 拆页、图片转 PDF、PDF 转图片、PDF 旋转、PDF 水印、PDF 加密、文字转 PDF、PDF 提取文字、PDF 加页码、文本与二进制、文件类型 MIME、名单转换、按键码、浏览器标识、随机令牌、邮件链接、去掉追踪参数、电子名片、安全链接还原、本机概况、文本脱敏、文件权限、网址拆解、域名 Punycode、XML 转换、JSON 对比、Cron 生成、文件哈希、编码转换、JS 格式化、CSS 格式化、HTML 格式化、MAC 厂商查询、证书查看、Word 转文字、IP 归属、Whois 查询、DNS 查询、公共 DNS 列表、IP 工具箱、文件批量改名、JSON 转实体类、正则生成代码、XPath / CSS 选择器测试、在线运行代码、.htaccess 转 Nginx、WebSocket 测试、键盘按键测试、Android 按键码、迅雷 / 旋风链接加解密、DES / 3DES / RC4 加解密、JSON 与 GET 参数互转、PHP 代码格式化、HTTP 参考手册、桌面快捷方式生成、gzip 压缩检测、浏览器指纹检测、UserAgent 生成、硬盘整数分区、目录树生成、SSE 调试与解析、鼠标测试、屏幕测试、剪贴板查看器、Windows 快捷键大全、RSA 加解密 | — |
| 生活计算（143） | BMI 计算、体脂估算、基础代谢、标准体重、腰臀比、单位换算、百分比 / 折扣、年龄计算、房贷计算、复利计算、小费、AA 分账、配速计算、阅读时间、屏幕 PPI、身份证校验、银行卡校验、统一社会信用代码、车牌校验、ISBN 校验、车架号校验、个税试算、增值税、公积金粗算、五险缴存粗算、成绩 GPA、鞋码对照、饮水建议、睡眠周期、步数换算、日期计算、今年第几周、时区转换、数字千分位、单价比较、节假日年历、工作日计算、市制/公制换算、日历事件、世界时钟、北京时间校时、三包 / 七日无理由时效、儿童免疫规划时间表、尾号限行说明、预计完成时间、距某天还有多久、经纬度 / 度分秒、经济补偿金、番茄钟、专项附加个税、年终奖个税、加班费、带薪年假计算器、退休年龄、时薪月薪、五险一金试算、分期付款、车辆购置税、民事诉讼费估算、印花税、住房契税粗算、存款利息、竞业限制补偿、职工养老金粗算、购房首付与月供、房贷提前还款、试用期上限、合租分摊、血型遗传、排卵期、油耗计算、阶梯电费、快递体积重、租房费用、出行油费、停车费、空调匹数、瓷砖用量、食谱缩放、体感温度、风寒指数、露点温度、存款目标、窗帘布、壁纸用量、一次最大力量、数字统计、按份分钱、行李额、预产期、心率区间、工时统计、钞票拆分、纸张尺寸、法定假期天数、油费花费、字数统计、颜色对比度、密码强度、字号换算、随机颜色、随机数、随机抽签、计算器、背景噪声、打字测速、反应时间、转盘抽签、秒表、倒计时、手机号段、EAN/UPC 校验、IMEI 校验、旅行证件校验、发票格式校验、行政区划代码、区号查询、邮编查询、常用服务热线、亲戚称呼、倒班表、涂料估算、节拍器、在线钢琴、语音合成、录音、屏幕直尺、一言、快递单号识别、天气预报、汇率换算、随机狗图、猫咪冷知识、化学元素周期表、世界各国首都查询、英语音标表、色盲色弱测试、食物热量查询、垃圾分类查询、口算练习与乘法口诀、运动热量消耗计算、比例与分数计算、统计计算器 | 更多生活计算（PRD 待排期） |
| 科学计算（348） | 溶液稀释与配液计算、比尔-朗伯定律、能斯特方程、布拉格衍射与晶面间距、标准大气（ISA 0–11 km）、霍曼转移轨道、圆管流量与压降、梁挠度与弯曲应力、正态分布概率与分位数、微生物生长与倍增时间、药代清除率与半衰期、DNA 翻译与读码框、寡核苷酸 Tm 与分子量、pH 与缓冲液计算、阿伦尼乌斯速率温度换算、Scherrer 晶粒尺寸、欧拉压杆屈曲、轴功率与扭矩换算、线性回归与相关、二项与泊松分布、圆轨道与逃逸速度、轨道周期、火箭速度增量、椭圆轨道瞬时速度、自由能与平衡常数、Hill 配体结合、稀溶液渗透压、Phred 质量与错误率、汉明距离、测序深度与总碱基、核苷酸组成统计、对数平均温差 LMTD、理想气体状态换算、泵轴功率、一级反应转化率（CSTR / PFR）、热灭活 D/z 模型、微生物对数减少、Monod 底物限制生长、静脉推注浓度时程、负荷量与维持剂量、多次给药蓄积与达稳态时间、受体占有率与 Emax 效应、圆截面惯性矩与扭转剪应力、弹簧串并联刚度、带传动欧拉公式、飞轮储能、光子能量与频率、德布罗意波长、氢样能级与跃迁波长、无限深势阱能级、近拱点与远拱点半径、会合周期、希尔球半径、轨道平面变轨速度增量、结合自由能、弱酸解离度与 pH、缓冲容量、范特霍夫温度修正、k-mer 计数、同聚核苷酸连续段、CpG 观测期望比、正向完整 ORF 扫描、换热面积估算、芬斯克最少理论级数、理想二元泡点压力、反应器平均停留时间、普朗特数、恒化器稀释率、Pirt 维持底物消耗、菌落计数浓度、氧传递速率 OTR、剂量与暴露量 AUC、浓度降至目标时间、恒速输注达稳态、器官提取率与清除率、肾小球滤过清除率、口服达峰时间、轴向正应力、杆件轴向伸长、平面应力莫尔圆、轴承基本额定寿命、薄壁圆筒应力、单自由度振动与阻尼、离心力、线性热膨胀、晶胞理论密度、复合材料模量上下界、立方晶体晶面间距、位置动量不确定度下界、氢样离子轨道半径、康普顿波长位移、光电效应最大初动能、阿尔奇含水饱和度、放射性定年年龄、地温梯度与大地热流、静岩压力与静水压力、有效应力、折射临界角、电磁趋肤深度、温纳视电阻率、斯托克斯沉降速度、地震震级与能量、饱和水汽压差 VPD、有效积温 GDD、土壤含水量换算、灌溉需水量、光量子通量 DLI、露点温度、风寒指数、SCS-CN 径流估算、谐振子能级、势阱跃迁波长、拉比振荡概率、拉莫尔频率、逆流换热器 ε-NTU、二元理想溶液露点压力、Langmuir 吸附、两股物料绝热混合、绝对生物利用度、平均滞留时间 MRT、稳态平均血药浓度、霍尔-佩奇细晶强化、杠杆定律、方块电阻、扩散特征长度、GC 含量与偏斜、序列基序查找、蛋白消光系数与浓度、密码子使用统计、动压计算、马赫数与声速、总温计算、布格板校正、岩石孔隙度（密度法）、达西流速与渗流速度、无限边坡安全系数、含水层导水系数、折射地震界面深度、弹性波速度与泊松比、地温随深度估算、Kozeny-Carman 渗透率估算、地震矩与矩震级、空气绝对湿度、种植密度换算、播种量估算、复合肥用量与养分供给、蒸发皿换算参考蒸散、土壤水分亏缺与灌水定额、Q10 温度响应、积温折算生育期天数、Avrami 相变分数、Drude 自由电子电导率、霍尔效应载流子浓度、热扩散率、Griffith 断裂应力、Schmid 分切应力、基因组组装 N50、限制酶位点查找、DNA 序列信息熵、Hardy-Weinberg 等位基因频率、蛋白净电荷与等电点、阅读框内密码子计数、施密特数、佩克莱数、Damköhler 数与 CSTR 转化率、显热负荷计算、稳态分布容积 Vss、AUC 末端外推、相对生物利用度、热德布罗意波长、矩形势垒隧穿概率、费米能与费米温度、法向入射反射与透射系数、探地雷达深度换算、摩尔-库仑抗剪强度、朗肯主动土压力系数、朗肯被动土压力系数、地热传导热流、稳定同位素 δ 值、轨道比机械能与速度、轨道比角动量、自由空间链路预算、机翼升力、平飞失速速度、火箭推进剂质量流率、平均剪应力、矩形梁弯曲正应力、实心圆轴扭转剪应力、悬臂梁自由端挠度、简支梁跨中挠度、完全约束热应力、吉布斯-汤姆孙熔点降低、平衡空位分数、扩散系数阿伦尼乌斯关系、布氏硬度、密度法理论孔隙率、短引物 Wallace 熔点、蛋白芳香族残基比例、氨基酸类别组成、药代动力学异速缩放、游离血药浓度、稳态谷峰比与蓄积因子、肝良搅拌模型清除率、单比特旋转跃迁概率、单比特纯态保真度、Bell–CHSH 关联量、量子谐振子零点能、CSTR 一级反应转化率、PFR 一级反应转化率、相变潜热负荷、Cheng–Prusoff 抑制常数、蛋白纯化倍数、布洛赫向量半径与纯度、布洛赫半径求冯诺依曼熵、自旋热平衡极化度、失谐拉比振荡最大概率、量子比特 T1 能量弛豫、量子比特 T2 退相干、由波长求光子频率、由频率求光子波长、加速电压下电子德布罗意波长、吸光度与透光率换算、由吸光度反算浓度、酶转换数 kcat、催化效率 kcat/Km、竞争性抑制相对活性与抑制率、竞争性抑制表观 Km、酶比活力、缓冲液碱酸比、摩尔浓度法配制质量、逆流换热器有效度、圆管层流压降、两股物流混合质量分数、理想二元溶液露点压力、水的安托万饱和蒸气压、恒相对挥发度平衡气相组成、逻辑斯谛生长曲线、逐级稀释总倍数、OD600 换算生物量、热灭活存活分数、D 值、D 值温度修正、Monod 方程反解底物浓度、体积耗氧速率 OUR、细胞体积生产率、生物量产率系数、X 射线光子能量、I 型应力强度因子、线应变与微应变、平板导热热阻、模幂运算、扩展欧几里得与模逆、凯撒移位加密、维吉尼亚密码、仿射密码、Atbash 字母镜像、栅栏换位、字母重合指数、字节比特汉明距离、CRC-32 数据校验、AES 有限域乘法、中国剩余定理求解、整数素性检验、欧拉 φ 函数、模乘法阶、PKCS#7 填充长度、字节经验熵、饱和水汽压、实际水汽压与露点、饱和水汽压曲线斜率、海拔大气压估算、作物需水量 ETc、根区净灌水量、毛灌水量与输水损失、灌溉用水体积、土壤孔隙度、土壤水填充孔隙比例、叶面积指数与冠层截获、圆轨道速度与周期、近拱点半径与高度、远拱点半径与高度、卫星地平线覆盖范围、理想气体声速、速度转马赫数、气动阻力、弹道系数与截面密度、J2 轨道进动、微生物世代数与倍增时间、两点比生长速率、指数生物量预测、等效致死量与等效时间、泊松零检出概率、线性方程组求解、实对称矩阵谱分解、多项式求根（含复根）、多项式积分与面积、样本分位数与四分位、皮尔逊相关系数与回归直线、斯皮尔曼秩相关、单样本 t 检验、均值 t 置信区间、数值直方图、移动平均平滑、离散数据梯形积分、离散数据求导、多项式最小二乘拟合、样本自相关、2×2 矩阵奇异值与行列式、矩阵行列式、指数分布等待时间概率、标准正态分位数、二元贝叶斯概率更新、双序列全局比对、晶面间距转衍射角、半无限体扩散浓度剖面、双线性应力应变、实心圆截面惯性矩、实心圆极惯性矩、丝杆直线速度、干湿表常数、达稳态比例所需时间、停止输注后浓度、接种体积物料衡算、取样至少一次检出率、UTF-8 字节编码（Hex 与 Base64）、字母频率分析、地层静水孔隙压力、含水层导水系数、泰斯降深与井函数、根区土壤储水、根区可利用水 TAW 与 RAW、保形三次插值 PCHIP、离散傅里叶频谱、SHAKE256 可变长摘要、文本 SHA 哈希摘要、SHA-256 雪崩效应演示、HMAC 消息认证码、PBKDF2 口令密钥派生、DNA 最近邻熔点、组装 N50 与 L50、蛋白不稳定指数、密码子使用频数、scrypt 测试向量、椭圆曲线探索、密码轮状态工作台、零知识与格基演示、小整数 RSA 实验、Shamir 阈值共享演示 | — |
| 传统文化（11） | 公历农历互转（干支 / 生肖 / 节气）、二十四节气、干支纪年、生肖年份、万年历、星座生肖、成语查询、历史上的今天、生肖配对、中国历史朝代顺序表、少数民族分布表 | — |
| SEO 与运营（6） | 网页分享标签（Meta / Open Graph / Twitter Card）、UTM 推广链接、URL 状态检测、关键词密度检测、Meta 标签优化分析、robots.txt 生成 | — |
| 自媒体创作（2） | 字幕格式转换、文章自动排版 | — |

- 首批 20 个工具规划与验收标准：`docs/prd/batch-1-tools.md`。
- 架构与国际化：`docs/architecture.md`、`docs/i18n.md`；许可证与依赖清单：`docs/licensing.md`。

## 新增一个工具（五步）

1. 在对应 `packages/<board>-tools/src/` 写纯函数并配 `*.test.ts`（不依赖 DOM）。
2. 在 `apps/web/src/tools/catalog.ts` 登记 `ToolMeta`（id、分类、状态、标签、搜索关键词）。
3. 在三语 `tools.json` 中补齐 `tools.<id>.name` / `description` 及工具内文案（键集合必须一致）。
4. 在 `apps/web/src/tools/` 写 Vue 组件（复用 `@haoyang/ui` 与 `.hy-*` 样式），并注册到 `components.ts`。
5. `pnpm verify`，全绿后提交。

## 三语与本地化

- 首发语言：`zh-CN`（默认）、`zh-TW`、`en-US`；首次访问按浏览器语言检测，结果存入 `localStorage("hy-locale")`。
- 繁体中文使用台湾用语习惯（檔案、貼上、複製、搜尋、正規表達式…），不是简单字形转换。
- 工具的处理逻辑与数据结构不随语言变化；注意“简繁转换”工具本身是字符级转换（非地区用词转换）。
- 细节见 `docs/i18n.md`。

## 许可与品牌

| 组件 | 许可证 |
|---|---|
| `apps/web`（Web 与未来在线服务） | AGPL-3.0-only |
| `apps/desktop`（桌面端） | GPL-3.0-only |
| `packages/*`（公共库） | MIT |
| `docs/` 与教程 | CC BY-SA 4.0 |
| 名称「昊炀」「昊炀解说」「昊炀开源工具箱」、Logo 与品牌素材 | 独立保留 |

详见 `LICENSE`、`LICENSES/`、`docs/licensing.md`。

## 路线图对照

| 档案阶段 | 本仓库现状 |
|---|---|
| 第 1 个月：架构、UI、国际化、仓库规范 | ✅ 已完成（桌面壳已由 GitHub Actions Windows 构建验证；本地构建需装 Rust） |
| 第 2 个月：首批约 20 个基础工具 | ✅ 683 个已上线，规划中 0 个 |
| 第 3 个月：Windows / macOS 桌面端 | 🚧 Windows 安装包（exe / MSI / NSIS）已由 CI 产出，v0.18.0 起具备原生 HTTP 能力；本地文件能力、代码签名与 macOS 构建待补 |
| 第 4–5 个月：SEO / AI / 自媒体 / 传统文化 | ⏳ 传统文化、SEO 与自媒体字幕转换已上线；AI 目录已预留分类 |
| 第 6 个月：测试、签名、发布 1.0 | ⏳ 待办 |

## 参与共建

欢迎 Issue / Pull Request。提交前请阅读 `CONTRIBUTING.md` 并运行 `pnpm verify`；安全问题请按 `SECURITY.md` 私下报告。
