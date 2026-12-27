## [Unreleased]

（暂无）

## [0.42.0] - 2026-12-27

### 新增：批次 49 · 交互实验室 6 个（MOSFET 放大器、反应谱振型分解、液液萃取、运输问题、卡尔曼滤波、受弯截面设计）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`mosfet-lab.ts`（分压偏置 NMOS 共源级，二分求解含饱和/三极管/截止区的直流工作点、沟道长度调制 λ、gm/ro/增益/输入输出电阻/源增益/最大摆幅、交直流负载线与平方律转移特性）、`spectra-lab.ts`（三层剪切框架三对角刚度矩阵 Jacobi 特征分解、自振周期与振型、含阻尼调整的分段设计反应谱 α(T)、振型参与系数与有效模态质量、SRSS 组合楼层作用/层剪力/位移/层间位移角/基底倾覆力矩）、`extraction-lab.ts`（稀溶液线性平衡逆流 Kremser 与错流逐级递推、各级出口浓度、合并萃取液组成、萃取率/脱除率/提取量、操作线端点与 McCabe–Thiele 阶梯坐标）、`transport-lab.ts`（产销不平衡自动虚拟产地/销地、Vogel 近似初始解、补零基变量成树、位势法（MODI）与闭回路调整迭代、调运矩阵、位势与检验数）、`kalman-lab.ts`（恒速模型一维卡尔曼滤波、过程/测量噪声协方差、位置与速度估计、增益与新息、NIS、滤波前后 RMSE、协方差迭代稳态增益）、`rc-lab.ts`（单筋矩形截面受弯、界限相对受压区高度 ξb 与最小/最大配筋率、由弯矩反算受压区高度/As/内力臂/Mu、适筋/低于最小配筋率/超筋判定、M–ρ 曲线）；并从 `index.ts` 导出。
- 新增 6 个交互实验室组件（科学计算 408 → 414，工具总数 743 → 749）：
  - MOSFET 共源放大器实验室 `mosfet-lab`：四组预设；绘制输出特性平面上的直流/交流负载线与 Q 点、平方律转移特性曲线与 Q 点；输出工作区徽标、静态各极电位/电压/电流、gm/ro/Av/Ri/Ro/Avs/最大摆幅/交流负载电阻；三极管区与截止时提示并隐藏小信号指标。
  - 三层剪切框架振型分解反应谱实验室 `spectra-lab`：四组预设；绘制设计反应谱 α(T) 曲线与前三阶周期标记，以及三层框架楼层地震作用箭头与 SRSS 位移折线；输出各阶周期/α/参与系数/有效模态质量占比/振型、SRSS 楼层作用与位移、层间位移角、底部剪力、基底倾覆力矩与总重力荷载代表值。
  - 液液萃取理论级实验室 `extraction-lab`：逆流/错流模式切换与四组预设；逆流模式绘制 McCabe–Thiele 平衡线/操作线/理论级阶梯与各级出口点，错流模式绘制各级萃余相与萃取相浓度曲线；输出最终萃余相、合并萃取液组成、总/每级萃取因子、萃取率、脱除率、提取量、溶剂流量与各级出口浓度表。
  - 运输问题 Vogel 法与位势法实验室 `transport-lab`：五个维度的文本框编辑（供应量、需求量、运价矩阵）与四组预设；绘制产地到销地调运流向图（线宽表示运量、虚线为虚拟调运）；输出结果徽标、产销平衡说明、最优/初始成本、迭代次数、基变量数、位势与运价-运量运输表。
  - 一维卡尔曼滤波跟踪实验室 `kalman-lab`：四组预设与随机种子；绘制真实/量测/滤波位置对比曲线与真实/估计速度曲线；输出量测与滤波 RMSE、速度 RMSE、RMSE 降低百分比、平均 NIS、末步与稳态增益、位置标准差、最终状态估计与样本数。
  - 钢筋混凝土单筋矩形截面受弯实验室 `rc-lab`：四组预设；绘制截面等效矩形应力块、受拉钢筋、x 与 z 尺寸标注示意，以及 M–ρ 曲线（设计弯矩线、最小/界限配筋率线与设计点）；输出截面参数、配筋与承载力指标与利用率；超筋与低于最小配筋率时给出说明。
- 三语词条：zh-CN 9648 → 9934 条文案（工具 743 → 749）；zh-TW 补充半导体/结构术语映射（閘極、汲極、汲源、追蹤、歐姆區、共源極）并统一异体字；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs49.test.ts`（37 个用例：MOSFET 饱和工作点/小信号/去旁路/λ=0/三极管区/截止与校验；反应谱三阶周期/振型/参与系数/模态力/SRSS 组合/三组预设/谱曲线分段与校验；萃取逆流三级/阶梯坐标/E=1/五级/错流与校验；运输问题 Vogel 至最优/对偶可行/虚拟销地/退化/转置与校验；卡尔曼滤波四组预设误差/增益/NIS/稳态与校验；RC 适筋/最小配筋/超筋/αs≥0.5/高强材料与校验）；全仓 953 → 990 用例 / 104 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 44/44 通过；上一批次 E2E 回归 42/42 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.41.0] - 2026-12-27

### 新增：批次 48 · 交互实验室 6 个（挡土墙与边坡稳定、填料吸收塔、相干检测与 ROC、SPC 与过程能力、共射放大器、两自由度剪切框架）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`slope-lab.ts`（重力式挡土墙 Rankine 主动/被动土压力、黏聚力张裂隙截断、压力分布与合力作用点解析积分、抗倾覆/抗滑移安全系数、基底偏心距与最大/最小基底压力；无限边坡干坡与沿坡渗流安全系数及随深度曲线）、`absorber-lab.ts`（线性平衡稀溶液吸收、最小与操作液气比、吸收因子、塔顶/塔底推动力、对数平均推动力、NOG/NOL、HOG 与填料高度、沿塔高组成解析分布）、`detection-lab.ts`（相干积累处理增益与检测指数、门限与 Pd、90% 检测所需信噪比、143 点 ROC 与梯形积分 AUC、81 点 Pd–SNR 曲线）、`spc-lab.ts`（X̄–R 控制图系数与上下限、可复现 25 组子组抽样、后 10 组均值漂移演示、Cp/Cpu/Cpl/Cpk/Cpm、偏离系数、σ 水平、PPM 与合格率、过程与抽样分布密度）、`bjt-lab.ts`（分压偏置共射放大电路直流工作点与放大/饱和/截止判别、gm/rπ/r_e、旁路与未旁路电压增益、输入/输出电阻、源增益、电流增益、最大不失真摆幅、交直流负载线、β 灵敏度曲线）、`mdof-lab.ts`（两自由度剪切框架特征值解析解、自振频率/周期/振型/质量归一化/有效模态质量、比例阻尼模态叠加自由振动时程、层间位移与基底剪力）；并从 `index.ts` 导出。
- 新增 6 个交互实验室组件（科学计算 402 → 408，工具总数 737 → 743）：
  - 挡土墙土压力与边坡稳定实验室 `slope-lab`：挡土墙/无限边坡模式切换、四组预设；挡土墙模式绘制主动土压力沿深度分布（含合力作用点虚线）与三项稳定校核徽标、基底压力与偏心距读数、基底拉应力提示；边坡模式绘制安全系数随深度曲线（含 FS=1、允许值 1.3 参考线与当前深度标记）与坡体应力读数。
  - 填料吸收塔传质单元实验室 `absorber-lab`：进塔气/液组成、回收率、相平衡斜率、气量、液气比倍数、体积传质系数与塔截面积输入及四组预设；绘制 x–y 操作线与平衡线（含塔顶/塔底推动力虚线）及沿塔高气相组成与平衡线分布；输出出塔组成、液气比、吸收因子、推动力、NOG/NOL、HOG 与填料层高度。
  - 相干检测性能与 ROC 实验室 `detection-lab`：单脉冲 E/N0、相干积累脉冲数与虚警概率输入及四组预设；绘制 ROC 曲线（含对角线与工作点）与 Pd–SNR 曲线（含 90% 参考线、所需信噪比点与当前工作点）；输出处理增益、阵列信噪比、检测指数、门限、Pfa/Pd/漏警概率、90% 所需 E/N0、AUC 与检测概率评级。
  - 统计过程控制与过程能力实验室 `spc-lab`：均值、组内标准差、子组容量、USL/LSL 与后 10 组均值漂移输入及四组预设；绘制 X̄ 图、R 图（25 组子组、控制限与失控红点）及过程分布与规格限曲线（超规格尾部阴影、规格线、均值线）；输出控制限、失控点数、Cp/Cpk/Cpm、偏离系数、σ 水平、PPM 与合格率。
  - 分压偏置共射放大器实验室 `bjt-lab`：Vcc、偏置电阻、Rc/Re、旁路选择、β、V_BE、Rs/RL 输入及四组预设；绘制输出特性平面上的直流/交流负载线与静态工作点、β 灵敏度曲线；输出工作区徽标、Q 点各电压电流、gm/rπ/r_e、Av/Ri/Ro/Avs/Ai、最大不失真摆幅与负载线截距；饱和与未旁路时给出提示。
  - 两自由度剪切型结构动力学实验室 `mdof-lab`：两层质量/刚度、模态阻尼比与初始层位移输入及四组预设；绘制自由振动位移时程（两层位移）与两阶振型示意（楼层偏移按比例放大）；输出各阶圆频率、自振频率、周期、振型比、有效模态质量占比及最大位移/层间位移/基底剪力。
- 三语词条：zh-CN 9349 → 9648 条文案（工具 737 → 743）；zh-TW 统一异体字与术语（乾坡、統計製程管制、全距、不良率、品質特性、射極/集極、偏壓等）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs48.test.ts`（34 个用例：挡土墙砂土/黏土/窄基底/纯黏土零推力与无限边坡干坡/渗流/无黏性土解析解；吸收塔标准/高液气比/低浓度/难溶气体与物料衡算单调性；检测雷达/弱信号/相干积累/强信号/AUC 与 ROC 端点；SPC 能力/临界/偏中心/均值漂移 6 个失控点与校验；BJT 标准/去旁路/饱和/高增益/β 曲线与饱和钳位；两自由度对称/非对称/软弱底层/频率靠近与正交性、初始条件、衰减）；全仓 919 → 953 用例 / 103 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 42/42 通过；上一批次 E2E 回归 40/40 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.40.0] - 2026-12-27

### 新增：批次 47 · 交互实验室 6 个（系统可靠度、FIR 滤波器、寡头市场、泵工况点、热力循环、明渠渐变流）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`reliability-lab.ts`（Weibull 部件可靠度、串联/并联/k-out-of-n 表决系统可靠度、4000 段 Simpson 数值积分 MTTF 与可靠度曲线）、`fir-lab.ts`（矩形/Hann/Hamming/Blackman 窗函数法设计低通/高通/带通 FIR、单位冲激响应、401 点幅频响应、理论过渡带与阻带衰减、−3 dB 边界、实测阻带衰减与通带纹波）、`oligopoly-lab.ts`（古诺 n 企业、斯塔克伯格 1 领导者 + n−1 追随者与卡特尔合谋均衡，价格/产量/利润/消费者剩余/福利/无谓损失/HHI/勒纳指数）、`pump-lab.ts`（过额定点的二次泵曲线、管路阻力曲线、工况点解析求解、效率抛物线、水力/轴功率、无流量与超流量识别）、`cycle-lab.ts`（Brayton/Otto/Diesel 空气标准循环四状态点、吸放热、净功、压缩/膨胀功、背功比、热效率与 p–v、T–s 路径采样）、`gvf-lab.ts`（矩形/梯形断面 Manning 正常水深与临界水深二分、临界比能、缓/陡/临界坡分类、M/S 型水面线判别、RK4 渐变流积分与提前临界终止）。
- 新增 6 个交互实验室组件（科学计算 396 → 402，工具总数 731 → 737）：
  - 系统可靠度与冗余设计实验室 `reliability-lab`：串联/并联/k-out-of-n 切换、部件数、k、Weibull 形状与尺度、任务时间输入及四组预设；绘制元件与系统可靠度曲线、任务时间标记与可靠度对比条；输出部件/系统可靠度、失效概率、可靠度比与 MTTF。
  - FIR 数字滤波器与窗函数实验室 `fir-lab`：窗函数、低通/高通/带通、抽头数、截止/上下限频率输入及四组预设；绘制幅频响应（含截止线与 −100 dB 截断）与单位冲激响应抽头图；输出理论过渡带、理论/实测阻带衰减、群时延、−3 dB 上下边界、通带增益与纹波。
  - 寡头市场结构实验室 `oligopoly-lab`：古诺/斯塔克伯格/卡特尔切换、企业数、需求截距与斜率、边际成本输入及四组预设；绘制反需求曲线与均衡点、各企业产量柱图（领导者高亮）；输出价格、总产量、总利润、消费者剩余、福利、无谓损失、HHI、勒纳指数、产量份额、企业明细与三模式对比表。
  - 泵与管路系统工况点实验室 `pump-lab`：关死扬程、额定流量/扬程、静扬程、设计流量/损失、最高效率、转速比与密度输入及四组预设；绘制 H–Q 泵与管路曲线及效率曲线；输出工况流量/扬程、管路损失、流量比、效率、水力/轴功率与调速后关死扬程；无流量与超流量红色告警。
  - 热力学空气标准循环实验室 `cycle-lab`：Brayton/Otto/Diesel 切换与四组预设，压缩比、压比、截止比、最高温度、入口状态、γ 与 cp 输入；绘制 p–v 与 T–s 图（四个状态点标注）；输出热效率、净功、吸放热、压缩/膨胀功、背功比与状态点表。
  - 明渠渐变流水面线实验室 `gvf-lab`：矩形/梯形断面、底宽、边坡系数、Manning 糙率、底坡、流量、控制水深、积分方向与长度输入及四组预设；绘制纵断面（渠底、水面线、正常/临界水深线、控制点）与比能曲线（临界点、控制点）；输出正常水深、临界水深、临界比能、控制 Fr、流速、比能、实际积分长度与剖面类型。
- 三语词条：zh-CN 9075 → 9349 条文案（工具 731 → 737）；zh-TW 统一异体字与术语（備援、脈衝響應、回功比、窗函式、頻寬、羣→群等）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs47.test.ts`（25 个用例：可靠度串联/并联/表决/老化与校验；FIR 四组窗与类型、线性相位对称性、−3 dB 与校验；寡头三模式与 HHI/DWL/校验；泵工况、变频、大流量、无流量/超流量与校验；循环四预设、柴油机 4→1 等容压力、校验；明渠四类剖面、特征水深、积分与校验）；全仓 894 → 919 用例 / 102 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 40/40 通过；上一批次 E2E 回归 39/39 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.39.0] - 2026-12-27

### 新增：批次 46 · 交互实验室 6 个（地震反应谱、数字调制眼图、夹点分析、指派问题、断裂力学、捕食者–猎物）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`response-lab.ts`（合成地震动归一化到目标 PGA、Newmark 平均加速度法积分单自由度体系、对数分布周期反应谱与目标周期精确谱值、位移时程与 PGV/PGD）、`digitalmod-lab.ts`（BPSK/QPSK/8PSK/16QAM 格雷映射星座、理论 BER/SER、2000 符号蒙特卡罗仿真与 EVM、64 段 2T 升余弦眼图）、`pinch-lab.ts`（移位温度问题表算法、最小加热/冷却公用工程、最大热回收、夹点温度、冷热组合曲线与总组合曲线、多点夹点检测）、`hungarian-lab.ts`（带对偶势的 O(n³) 匈牙利算法、最小成本/最大收益、对偶变量与 3–6 阶方阵校验）、`fracture-lab.ts`（有限宽度中心裂纹 √sec 与单边裂纹五次多项式修正、应力强度因子、临界裂纹二分、临界应力、Paris 公式裂纹扩展积分与 N–a 曲线）、`lotka-lab.ts`（经典 Lotka–Volterra 与逻辑斯蒂猎物模型、固定步长 RK4、守恒量漂移、共存平衡点与捕食者灭绝判定）。
- 新增 6 个交互实验室组件（科学计算 390 → 396，工具总数 725 → 731）：
  - 地震反应谱与单自由度时程分析实验室 `response-lab`：峰值加速度、阻尼比、场地特征周期、持时与结构自振周期输入及四组预设；绘制对数周期反应谱（含结构周期点与谱峰标记）和结构相对位移时程；输出 PGV、PGD、谱峰值周期/Sa/Sv/Sd、结构 Sa/绝对加速度/Sd 与时程最大位移。
  - 数字调制星座与眼图实验室 `digitalmod-lab`：BPSK/QPSK/8PSK/16QAM 切换、Eb/N0 与随机种子输入及四组预设；绘制含噪星座散点、理想星座点与错误点标记，以及 I/Q 两路升余弦眼图；输出 Es/N0、理论 BER/SER、频谱效率、误比特/误符号计数、仿真 BER/SER、EVM 与滚降系数。
  - 换热网络夹点分析实验室 `pinch-lab`：热/冷流股文本在线编辑、最小传热温差与四组预设；绘制冷热组合曲线（含热/冷夹点温度线）和总组合曲线；输出最小加热/冷却公用工程、最大热回收、热/冷总负荷、热侧/冷侧夹点温度与温度区间数。
  - 指派问题匈牙利算法实验室 `hungarian-lab`：3–6 阶方阵在线编辑、最小/最大化切换与四组预设；选中元素高亮并列出指派方案与选中数值表；输出目标函数、最优目标值与行→列指派。
  - 断裂力学与 Paris 裂纹扩展实验室 `fracture-lab`：裂纹几何（中心/单边）、裂纹尺寸、板宽、工作应力、断裂韧度、应力范围与 Paris 系数/指数输入及四组预设；绘制 K_I(a) 曲线（含 K_IC 线、当前裂纹点与临界点）及裂纹扩展 a–N 曲线；输出几何因子、K_I、安全系数、安全/危险状态、临界裂纹尺寸、临界应力、ΔK、da/dN 与疲劳寿命。
  - 捕食者–猎物动力学实验室 `lotka-lab`：α/β/γ/δ、初始种群、时长与环境容纳量输入及四组预设；绘制种群时间序列与相平面轨线（标出初始点、终了点与共存平衡点）；输出平衡点、猎物种群极值与捕食者极值、终了种群、守恒量相对漂移与灭绝/共存状态。
- 三语词条：zh-CN 8851 → 9075 条文案（工具 725 → 731）；zh-TW 统一异体字与术语（數位調變、邏輯斯諦、蒙地卡羅、正規化、模擬、演算法、繪製等）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs46.test.ts`（30 个用例：反应谱关系与预设/输入校验；数字调制四模式理论值、仿真误码、眼图与确定性；夹点四组预设与解析校验；匈牙利四组矩阵与最大化；断裂边/中心裂纹、脆断、长寿命、无根与校验；捕食者-猎物守恒量、逻辑斯蒂、灭绝、大振幅与校验）；全仓 864 → 894 用例 / 101 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 39/39 通过；上一批次 E2E 回归 42/42 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.38.0] - 2026-12-27

### 新增：批次 45 · 交互实验室 6 个（瞬态导热、疲劳损伤、光伏电池、最大流最小割、电路暂态、传染病 SIR）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`thermal-lab.ts`（一维平板瞬态导热全隐式向后欧拉有限差分、Thomas 三对角求解、Dirichlet/绝热边界与单侧/双侧组合、温度剖面快照、稳态分布与表面热流）、`fatigue-lab.ts`（Basquin S–N 关系与疲劳极限、变幅载荷谱寿命与 Miner 累积损伤、剩余寿命与可承受谱块数）、`solar-lab.ts`（光伏单二极管模型隐式方程二分求解、温度修正的饱和电流与光生电流、短路电流/开路电压/最大功率点、扫描加三分细化、填充因子）、`networkflow-lab.ts`（Edmonds–Karp 增广路最大流、残余网络最小割与割边明细、分层布局、流守恒校验）、`transient-lab.ts`（RC/RL 一阶与串联 RLC 二阶直流阶跃解析解、欠阻尼/临界/过阻尼判定、超调量与峰值时间、自动仿真时长）、`epidemic-lab.ts`（SIR 四阶龙格–库塔积分、疫苗接种与医疗容量、有效再生数、群体免疫阈值、峰值与最终感染规模）。
- 新增 6 个交互实验室组件（科学计算 384 → 390，工具总数 719 → 725）：
  - 一维瞬态热传导实验室 `thermal-lab`：物性、厚度、初温、边界温度与边界类型、时长与节点数输入及四组预设；绘制多时刻温度剖面、终了剖面与稳态线；输出热扩散率、傅里叶数、网格傅里叶数、步数、网格间距、中心/最低/最高温度与左右表面热流。
  - 材料疲劳实验室：S–N 曲线与 Miner 累积损伤 `fatigue-lab`：参考疲劳强度、斜率、疲劳极限与可变数量载荷谱在线编辑；绘制 S–N 曲线、疲劳极限线与载荷谱点；输出各块寿命与损伤、总损伤、安全状态、剩余寿命与可承受谱块数。
  - 光伏电池单二极管模型实验室 `solar-lab`：辐照度、温度、串联片数、理想因子、光生电流、饱和电流、串联与并联电阻输入及四组预设；绘制 I–V 与 P–V 曲线并标注最大功率点；输出短路电流、开路电压、Vmp、Imp、Pmax、填充因子、温度修正后的光生/饱和电流与热电压。
  - 最大流与最小割实验室 `networkflow-lab`：节点数、源点、汇点与有向边列表在线编辑及四组预设；绘制分层网络图、流量/容量标签与割边高亮；输出最大流、最小割容量、割边、源侧/汇侧节点、增广次数与割边明细。
  - 一阶与二阶电路直流阶跃暂态实验室 `transient-lab`：切换 RC/RL/RLC 与电阻、电感、电容、电压输入及五组预设；绘制电容/电阻/电感电压与电流曲线；输出时间常数、阻尼状态、衰减系数、固有频率、阻尼比、时长、稳态值、峰值电流、超调量与峰值时间。
  - 传染病 SIR 动力学实验室 `epidemic-lab`：人口、初始感染、R0、传染期、接种人数、天数与医疗容量输入及四组预设；绘制 S/I/R 曲线、医疗容量线、峰值点与有效再生数 Rt 曲线（阈值 1）；输出有效再生数、群体免疫阈值、传播率、康复率、峰值与峰值日、累计感染、感染率、终了易感人数与容量超限提示。
- 三语词条：zh-CN 8635 → 8851 条文案（工具 719 → 725）；zh-TW 统一规范异体字与术语（二極體、暫態、階躍、網路、演算法、模擬、傅立葉等）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs45.test.ts`（31 个用例：瞬态导热隐式稳态/绝热/低扩散率/冷却与输入校验；Basquin 寿命、疲劳极限、Miner 损伤、无疲劳极限与校验；光伏 STC、辐照度/温度/寄生电阻影响与校验；最大流最小割、六节点网络、瓶颈、菱形、反向平行边与校验；RC/RL 解析解、RLC 欠阻尼/临界/过阻尼与校验；SIR 标准疫情、接种、低 R0、麻疹、R0 ≤ 1 与校验）；全仓 833 → 864 用例 / 100 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 42/42 通过；上一批次 E2E 回归 48/48 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.37.0] - 2026-12-26

### 新增：批次 44 · 交互实验室 6 个（模拟调制、湿空气焓湿图、库存模型、线性规划图解法、异步电机特性、马尔可夫链）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`modulation-lab.ts`（AM / DSB-SC / FM 时域波形、包络与功率，贝塞尔函数 Jn(β) 边带谱，Carson 带宽，过调制判定）、`psychro-lab.ts`（ASHRAE 饱和蒸汽压分段拟合，含湿量/焓/比容/密度，露点与绝热饱和湿球温度数值求根，焓湿图曲线族与等焓线）、`inventory-lab.ts`（基本与允许缺货 EOQ、年成本曲线，报童模型临界比/最优订货量/期望利润与利润曲线，安全库存与再订货点）、`lp-lab.ts`（二维线性规划顶点枚举与最优化，不可行/无界方向检测，可行域凸包，约束文本解析）、`motor-lab.ts`（三相异步电机每相等效电路、转矩–转差与电流特性、戴维南峰值转矩/临界转差率、二分法工作点求解）、`markov-lab.ts`（分布迭代，线性方程组求平稳分布并判断唯一性，不可约/周期判定，总变差收敛步数与平均返回时间）。
- 新增 6 个交互实验室组件（科学计算 378 → 384，工具总数 713 → 719）：
  - 模拟调制实验室 AM / DSB / FM `modulation-lab`：调制方式切换与载波/消息幅度、频率、峰值频偏输入；绘制调制波形、包络与限幅线、幅度频谱；输出调制度、带宽、峰值频偏、总功率/载波/边带功率与边带功率占比，并提示过调制。
  - 湿空气焓湿图实验室 `psychro-lab`：干球温度、相对湿度与大气压力输入与四组预设；焓湿图绘制饱和线、10%–90% 相对湿度曲线、等焓线、当前状态点与露点过程线；输出含湿量、饱和含湿量、饱和度、水蒸气分压、饱和蒸汽压、焓、比容、密度、露点与湿球温度。
  - 库存管理实验室：EOQ、报童模型与再订货点 `inventory-lab`：EOQ（允许缺货）成本曲线与报童模型期望利润曲线，四组预设；输出最优批量、最大缺货量、年成本构成、安全库存与再订货点，或临界比、分位数、期望销量/缺货/剩余与最优服务水平。
  - 线性规划二维图解法实验室 `lp-lab`：目标函数与约束列表在线编辑及四组预设（产品组合、配料成本、不可行、无界）；绘制约束边界、可行域凸多边形、目标等值线与最优顶点；输出最优解、紧约束与可行顶点列表。
  - 三相异步电动机特性实验室 `motor-lab`：线电压、频率、极对数、等效电路参数与负载转矩输入及四组预设；绘制转矩–转速曲线、负载线、峰值点与定子电流曲线；输出最大转矩、临界转差率、起动转矩/电流及工作点转差率、转速、电流、效率、功率因数与功率。
  - 马尔可夫链稳态与分布演化实验室 `markov-lab`：转移矩阵与初始分布在线编辑、五组预设；绘制状态分布演化曲线与平稳虚线、终止步分布柱状图；输出平稳分布、不可约性、周期、收敛步数、平均返回时间与逐状态分布表。
- 三语词条：zh-CN 8394 → 8635 条文案（工具 713 → 719）；zh-TW 统一规范异体字与术语（調變、馬可夫、非同步、頻寬、正規化、標註等）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs44.test.ts`（6 组 23 个用例：调幅/双边带/调频的调制度、边带功率、贝塞尔系数、Carson 带宽与频谱对称；湿空气状态参数、露点/湿球顺序与焓湿图曲线范围；EOQ/缺货 EOQ/成本曲线、再订货点、报童临界比/期望利润/利润曲线与确定性退化；线性规划最优/不可行/无界/多最优/等式约束与约束文本解析；异步电机峰值转矩自洽、工作点、转子电阻与电压缩放；马尔可夫链平稳分布、周期链、吸收链、四状态游走、收敛步数与输入校验）；全仓 810 → 833 用例 / 99 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 48/48 通过；上一批次 E2E 回归 32/32 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.36.0] - 2026-12-26

### 新增：批次 43 · 交互实验室 6 个（凸轮机构、换热器、期权定价、采样混叠、群体遗传、关键路径）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`cam-lab.ts`（简谐/摆线/等加速等减速从动件运动规律、对心直动滚子盘形凸轮理论廓线与内法线偏置实际廓线、压力角、理论廓线曲率半径与根切/30° 压力角校核）、`hx-lab.ts`（逆流/顺流 ε-NTU 效能、换热量、出口温度、LMTD 交叉校验、沿程温度剖面与效能–NTU 曲线）、`option-lab.ts`（Black–Scholes 欧式看涨看跌定价、Delta/Gamma/Vega/Theta/Rho、风险中性实值概率、盈亏平衡与到期损益曲线）、`sampling-lab.ts`（奈奎斯特频率、混叠折叠、带符号折叠频率、Hann 窗 DFT 频谱、均匀中升量化与实测/理论信噪比）、`genetics-lab.ts`（Hardy–Weinberg 基因型频率、生存力选择、超显性/隐性致死平衡、mulberry32 可复现二项抽样遗传漂变与固定代数）、`cpm-lab.ts`（单代号网络 Kahn 拓扑排序与环检测、正逆推 ES/EF/LS/LF、总时差/自由时差、关键活动与关键边、三套项目预设与紧前文本解析）。
- 新增 6 个交互实验室组件（科学计算 372 → 378，工具总数 707 → 713）：
  - 凸轮机构运动规律与轮廓设计 `cam-lab`：三种运动规律切换与基圆/滚子/行程/各段转角输入；反转法 SVG 轮廓、基圆、理论廓线、滚子与推杆；0–360° 角度滑块与播放动画；位移/速度/加速度曲线；压力角、最小曲率半径与根切/压力角校核提示。
  - 换热器 ε-NTU 与温度剖面实验室 `hx-lab`：逆流/顺流切换与三组预设，输出效能、NTU、Cr、换热量、最大换热量、进出口温度、LMTD 与校验值；绘制冷热流体沿程温度剖面与当前 Cr 的效能–NTU 双曲线对比，并标注温度交叉。
  - Black–Scholes 期权定价与希腊字母 `option-lab`：看涨/看跌切换与现价、行权价、波动率、利率、股息率、期限输入；输出价格、内在/时间价值、d1/d2、实值概率、盈亏平衡与希腊字母；绘制理论价值、到期内在价值与到期损益曲线。
  - 采样定理、量化与混叠实验室 `sampling-lab`：三组预设与频率/采样率/位数/点数输入；波形窗口展示原始信号、采样杆、量化点、量化误差与混叠重构波形，附 0–fs/2 归一化频谱与峰值标注；输出奈奎斯特频率、混叠频率、频谱峰值、量化步长、误差有效值与理论/实测信噪比。
  - 群体遗传学：选择、漂变与 Hardy–Weinberg `genetics-lab`：四组预设与初始频率、三种基因型适应度、代数、Ne、种子输入；绘制实际与确定性期望轨迹、基因型堆叠条；输出终止频率、期望频率、平均适应度、杂合度、首代选择增量与固定状态。
  - 关键路径法（CPM）项目网络计划 `cpm-lab`：三套项目预设与工期/紧前活动在线编辑；单代号网络图、含时差条的甘特图与结果表；输出总工期、关键路径与关键活动数量，循环依赖或非法参数给出提示且保留编辑区。
- 三语词条：zh-CN 8180 → 8394 条文案（工具 707 → 713）；zh-TW 统一规范异体字与术语（正規化、訊噪比、取樣等）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs43.test.ts`（6 组 20 个用例：凸轮三规律位移/速度/加速度、轮廓内偏置与根切/压力角校核、逆流/顺流效能与 LMTD 一致性、Black–Scholes 价格与希腊字母及看涨看跌平价、混叠折叠/量化误差/DFT 峰值/信噪比、选择增量与超显性/欠显性平衡/漂变复现与固定、关键路径/菱形网络时差/三预设/环检测与解析）；全仓 790 → 810 用例 / 97 → 98 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 32/32 通过；上一批次 E2E 回归 31/31 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.35.0] - 2026-12-26

### 新增：批次 42 · 交互实验室 6 个（时序状态机、行星齿轮系、梁内力挠度、模拟滤波器、酸碱滴定、排队系统）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`digital-lab.ts`（4 个同步 Moore 状态机预设：1011 可重叠序列检测、3 位二进制计数、模 3 计数与约翰逊计数器；位串解析、逐拍轨迹、可达状态图与定义校验）、`gear-lab.ts`（行星齿轮系 Willis 关系、齿圈固定/太阳轮固定/行星架固定三模式转速与传动比、行星轮自转与相对转速、均布装配条件判断）、`beam-lab.ts`（简支梁与悬臂梁叠加法解析解、集中力与满跨均布荷载、剪力/弯矩左右极限采样、挠度与极值）、`filter-lab.ts`（Butterworth/Chebyshev I/Bessel 1–4 阶原型极点、低通/高通变换、复频响应、连续相位展开、数值群时延、−3 dB 截止频率二分与阻带衰减）、`titration-lab.ts`（强酸/一元/二元弱酸电荷平衡二分求 pH、计量点与半计量点、曲线在计量点附近加密与差商斜率、物种分布、三种指示剂颜色插值）、`queue-lab.ts`（M/M/c Erlang C 等待概率、Lq/Wq/L/W、空闲概率、顾客数分布与到达率扫描曲线、ρ ≥ 1 不稳定检测）。
- 新增 6 个交互实验室组件（科学计算 366 → 372，工具总数 701 → 707）：
  - 同步时序逻辑与状态机实验室 `digital-lab`：4 个状态机预设与 0/1 输入位串编辑；可达状态转移图（自环、反向边偏移与输入标注）、逐拍轨迹表与同步时序波形（时钟上升沿前后状态、Moore 输出）。
  - 行星齿轮系运动学与动画 `gear-lab`：输入太阳轮/行星轮齿数、固定构件与输入转速，输出内齿圈齿数、各构件绝对转速、传动比、转向、Willis 转化比与行星轮相对转速；SVG 齿轮齿形与齿圈内齿绘制，按转速累积动画并支持播放/暂停与角度归零。
  - 梁内力图与挠度实验室 `beam-lab`：简支梁/悬臂梁与四个工程预设，输入 L、EI、P、a、w；绘制受力简图与放大挠曲线、剪力图与弯矩图（含集中力处突变），输出支座反力、固端弯矩与最大剪力/弯矩/挠度及位置。
  - 模拟滤波器设计实验室 `filter-lab`：Butterworth、Chebyshev I（波纹可调）与 Bessel 原型，阶数 1–4、低通/高通与特征频率可调；绘制幅频（−100 dB 截断）、相频与归一化零极点图，给出实测 −3 dB 截止频率、阻带衰减、截止处相位与群时延、通带波纹。
  - 酸碱滴定曲线与指示剂实验室 `titration-lab`：强酸、一元弱酸（默认乙酸 pKa 4.76）与二元弱酸预设，可调浓度/体积/pKa/指示剂与滴定体积滑块；绘制带指示剂变色带的 pH 曲线与当前点十字线，输出计量点、半计量点、采样最大斜率、物种分布百分比与实时指示剂颜色。
  - M/M/c 排队系统实验室 `queue-lab`：输入 λ、μ、服务台数 c（1–16）；输出到达强度、利用率、空闲概率、等待概率、Lq/Wq/L/W 与总服务能力，绘制等待时间随到达率变化曲线（当前点标记）与系统中顾客数概率分布柱状图（N ≥ c 高亮）。
- 三语词条：zh-CN 7973 → 8180 条文案（工具 701 → 707）；zh-TW 统一规范异体字与术语（標註、模擬、正規化、時脈、位元串、漣波、當量點等）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs42.test.ts`（6 组 19 个用例：位串解析/计数器与序列检测轨迹/状态图与校验、三模式行星齿轮与 Willis 恒等式/节圆半径、简支梁与悬臂梁解析反力弯矩挠度/集中力剪力突变/参数校验、Butterworth/Chebyshev 解析幅频与群时延/Bessel 时延归一/高通零点、强酸与一元弱酸及二元弱酸滴定计量点/物种分数/指示剂颜色、M/M/1 与 M/M/2 指标/分布尾概率/稳定性与曲线扫描）；全仓 771 → 790 用例 / 96 → 97 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 31/31 通过；上一批次 E2E 回归 28/28 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.34.0] - 2026-12-26

### 新增：批次 41 · 交互实验室 6 个（布尔逻辑化简、PID 控制、RLC 谐振、平面桁架、CSTR、干涉衍射）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`logic-lab.ts`（2–4 变量最小项解析、Quine–McCluskey 质蕴涵项合并、穷举最小覆盖、最简与或式与文字数/门电路计数、格雷码卡诺图与真值表）、`control-lab.ts`（二阶对象 PID 开环伯德图、相位裕度与增益裕度、Routh–Hurwitz 闭环稳定性、可控标准型 RK4 阶跃响应与超调/上升/调节时间）、`rlc-lab.ts`（串联 RLC 谐振频率、特性阻抗、品质因数、半功率带宽与截止频率、频域阻抗/电流/相位与电感电容电压放大扫描）、`truss-lab.ts`（平面桁架直接刚度法：三预设桁架、单元刚度装配、列主元高斯消元、节点位移、杆件轴力与应力、支座反力与机构奇异性检测）、`cstr-lab.ts`（一级不可逆放热 CSTR 物料与能量衡算、Arrhenius 速率、稳态温度扫描二分求根、放热与移热操作曲线、RK4 动态积分与发散保护）、`optics-lab.ts`（双缝干涉 sinc² 包络与 cos² 条纹、光栅多缝衍射因子与主极大注入采样、级次表、角色散与分辨本领、波长转 RGB）。
- 新增 6 个交互实验室组件（科学计算 360 → 366，工具总数 695 → 701）：
  - 布尔逻辑化简与卡诺图 `logic-lab`：2–4 变量最小项输入与多数表决、奇偶校验、四位多数表决预设；输出最简与或式、文字数与门电路数量，卡诺图按格雷码排布并高亮每个乘积项覆盖格，附与或门级连线示意与完整真值表。
  - 二阶系统 PID 控制与伯德图 `control-lab`：输入对象 K、ωn、ζ 与 Kp、Ki、Kd 及 P/PI/PID 预设；绘制幅频与相频曲线并标出穿越频率虚线，给出相位裕度、增益裕度、Routh–Hurwitz 稳定性与阶跃响应超调量、上升时间、调节时间；闭环不稳定时给出提示。
  - 串联 RLC 谐振与频率响应 `rlc-lab`：输入 R、L、C、V 与观察频率比，输出谐振频率、特性阻抗、品质因数、带宽、截止频率、阻尼状态与观察点的阻抗、电流、相位及三元件电压；绘制归一化电流曲线与电感/电容电压放大曲线，条纹带滑块实时定位观察点。
  - 平面桁架有限元分析 `truss-lab`：内置简支三角形、华伦式与悬臂桁架，可调 E、A 与荷载缩放；绘制原始构形虚线、按轴力着色的变形图、支座与荷载箭头，附节点最大位移、最大拉压力与应力、支座反力表与杆件内力表。
  - 连续搅拌釜反应器动态与稳态 `cstr-lab`：12 个参数输入与默认/多稳态两个预设；输出全部稳态操作点、放热与移热操作图、温度与转化率时程曲线及终止/最高温度，支持从低温操作点切换到高温操作点的动态演示。
  - 双缝干涉与光栅衍射实验室 `optics-lab`：双缝与光栅两种模式，可调波长、缝距、缝宽、缝数、屏距与屏幕半宽；绘制归一化光强曲线与按波长着色的模拟条纹带（canvas），给出条纹间距、包络零点、最高级次、第一级衍射角与位置、屏内可见级次、角色散与分辨本领。
- 三语词条：zh-CN 7769 → 7973 条文案（工具 695 → 701）；zh-TW 统一规范异体字与惯用译法；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs41.test.ts`（6 组 19 个用例：最少项解析/多数表决与卡诺图/任意项/四变量校验、解析相位裕度与二阶阶跃超调/不稳定判据/纯积分控制器、谐振参数与半功率点/扫描对称/阻尼分类、三角形桁架解析解/三预设节点平衡与应变能/机构奇异性、稳态残差/动态趋稳/多稳态三解/操作曲线范围、双缝条纹间距与包络零点/光栅级次与色散/峰值与分辨本领）；全仓 752 → 771 用例 / 95 → 96 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 28/28 通过；上一批次 E2E 回归 21/21 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.33.0] - 2026-12-26

### 新增：批次 40 · 交互实验室 6 个（量子线路、精馏、四连杆、测井、质粒图谱、受迫振动）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`quantum-circuit.ts`（1–3 比特状态向量模拟、单比特门 H/X/Y/Z/S/T/Rx/Ry/Rz、CNOT、测量概率、约化密度矩阵与 Bloch 矢量、5 个预设线路与校验）、`distillation.ts`（McCabe–Thiele 图解法：平衡线与 q 线交点、最小回流比、精馏/提馏操作线、逐级梯级段与夹点判断）、`linkage.ts`（平面四连杆圆交点装配、Grashof 分类、传动角、连杆点与摇杆摆角范围、整周曲柄轨迹采样）、`well-log.ts`（2000–2100 m 合成五段岩性剖面 GR/密度/中子/电阻率曲线、分层统计与密度–中子交会图矿物线）、`plasmid-map.ts`（FASTA/纯文本 DNA 规范化、环状双链限制酶位点扫描、注释解析与错误行号、跨原点注释、重叠检测与图谱布局）、`vibration-lab.ts`（单自由度受迫振动放大系数、相位、传递率、共振峰、阻尼固有频率、品质因数与稳态时程）。
- 新增 6 个交互实验室组件（科学计算 354 → 360，工具总数 689 → 695）：
  - 量子线路与 Bloch 球 `quantum-circuit`：预设线路（贝尔态、GHZ、|+⟩、S 相位、T 相位）逐步上一步/下一步查看幅度与概率表；单比特约化 Bloch 矢量与 SVG 球体；自定义线路可追加 H/X/Y/Z/S/T/Rx/Ry/Rz 与 CNOT 并随时清空。
  - 精馏塔理论板数（McCabe–Thiele）`distillation`：输入相对挥发度、进料/塔顶/塔底组成、进料热状况 q 与回流比 R，输出理论板数、进料板位置、最小回流比与 R/Rmin、夹点坐标及操作线斜率截距，并绘制平衡线、q 线、操作线与梯级图。
  - 四连杆机构运动学 `linkage`：输入曲柄/连杆/摇杆/机架长度、曲柄转角、装配支路与连杆点坐标，输出 Grashof 类型、铰点 A/B/P 坐标、连杆角、摇杆角、传动角与摆角范围，含 SVG 机构图与连杆点轨迹；无法装配时给出提示。
  - 测井曲线与交会图 `well-log`：可调起始/终止深度与步长（2000–2100 m、0.1–10 m、≤5000 点），四道曲线（GR、RHOB、NPHI、RT）共享深度轴并标出岩层边界，附曲线统计表、岩性分层计数与密度–中子交会图。
  - 质粒图谱绘制 `plasmid-map`：内置 2400 bp 示例质粒与 4 条注释，扫描 EcoRI、BamHI、HindIII、XhoI 等常用酶切位点（含跨原点与负链报位），绘制带方向箭头的环状图谱、酶切位点标签、特征表与重叠提示；支持自定义序列（10–100000 bp）与注释行错误定位。
  - 受迫振动响应实验 `vibration-lab`：输入固有频率、阻尼比、频率比、质量与激振力，输出放大系数、相位滞后、传递率、激励圆频率、稳态幅值与静位移、刚度、阻尼系数、阻尼固有频率、品质因数、半功率带宽与共振峰，绘制幅频、相频与稳态时程曲线。
- 三语词条：zh-CN 7561 → 7769 条文案（工具 689 → 695）；zh-TW 统一规范异体字（爲→為、巖→岩、蕩→盪、溼→濕）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs40.test.ts`（6 组 25 个用例：贝尔/GHZ 态与 Bloch 矢量、门校验与纯函数性、McCabe–Thiele 13 级与 q=0/1.5 及夹点错误、Grashof 分类与开式/交叉装配及轨迹采样、测井剖面统计与步长/范围校验、质粒规范化/双链酶切/注释错误行号/重叠、受迫响应共振与参数校验）；全仓 727 → 752 用例 / 94 → 95 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 21/21 通过；上一批次 E2E 回归通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.32.0] - 2026-12-26

### 新增：批次 39 · 交互实验室 6 个（混沌分形、偏微分方程、高维几何、晶体结构、相图、倒易空间）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`chaos-lab.ts`（Lorenz 自适应 RK4、Mandelbrot 逃逸时间场）、`pde-lab.ts`（周期热/波/黏性 Burgers 显式步、Gray–Scott 二维）、`geometry-lab.ts`（四维超立方体旋转/透视投影/w 切片、三维环面与水平截线）、`crystal-lab.ts`（晶胞矩阵、POSCAR 与 CIF 子集解析、对称操作展开、超胞、距离/键角/二面角）、`phase-lab.ts`（二元对称规则溶液旋节线/双节线、三元 Hessian 稳定性）、`reciprocal-lab.ts`（倒易点阵、d 间距、布拉格角、反射列表、Wigner–Seitz 第一布里渊区）。
- 新增 6 个交互实验室组件（科学计算 348 → 354，工具总数 683 → 689）：
  - 混沌与分形探索 `chaos`：Lorenz 吸引子步长加倍自适应积分（接受/拒绝步数、终点与 x 最大绝对值，x–z 投影轨迹）；Mandelbrot 集 400×280 画布渲染与逃逸/未逃逸像素统计。
  - 偏微分方程实验室 `pde`：一维周期热传导（r ≤ 0.5）、波动（C ≤ 1）、黏性 Burgers（CFL ≤ 1 且 ν·dt/dx² ≤ 0.5）显式格式与 80×80 Gray–Scott 反应扩散，含播放/单步/重置与稳定性错误提示。
  - 高维几何与切片 `geometry`：四维超立方体 XW/YZ 平面旋转、四维透视投影与 w = 常数超平面切片（16 顶点/32 棱/截面顶点）；三维环面线框与水平截线（两条圆/相切圆/无交线）、体积与表面积。
  - 晶体结构工作台 `crystal`：POSCAR（Direct/Cartesian、可选 Selective dynamics、单值或三方向缩放）与 CIF 子集（晶胞、对称操作展开去重、位点与占有）解析，超胞 1–4 倍与 512 原子上限，点击原子按 2/3/4 个测量距离、键角与二面角。
  - 二元与三元相图 `phase`：二元对称规则溶液 G(x)/RT 曲线、旋节区阴影、公切线、双节线/旋节线与 T–x 相图；三元单相规则溶液 Hessian 稳定性三角图与当前组成标记。
  - 倒易空间与衍射 `reciprocal`：一般三斜晶胞倒易点阵、d(hkl)、布拉格 2θ、几何峰位表（按 2θ 升序并对相同 d 去重）与第一布里渊区 Wigner–Seitz 面/顶点/体积及三维线框。
- 三语词条：zh-CN 7415 → 7561 条文案（工具 683 → 689）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs39.test.ts`（6 组 23 个用例：Lorenz 参考解与步长上限、Mandelbrot 逃逸与场统计、热/波/Burgers 解析步与不稳定条件、Gray–Scott 单点解析校验、四维旋转投影与切片、环面截线、POSCAR/CIF 解析与超胞及几何测量、二元旋节/双节线与三元 Hessian、倒易晶格/峰位/立方与三斜布里渊区体积）；全仓 704 → 727 用例 / 93 → 94 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 42/42 通过；上一批次 E2E 回归 29/29 通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.31.0] - 2026-12-26

### 新增：批次 38 · 交互实验室 5 个（椭圆曲线、密码轮、零知识与格基、RSA、Shamir）

- 新增 `science-tools` 纯函数模块（可单元测试、无第三方依赖）：`ecc-lab.ts`（实数域与有限域点加/倍点/标量乘、点集枚举与阶）、`block-cipher-lab.ts`（AES-128 逐轮轨迹与 ChaCha20 块函数）、`proof-lattice.ts`（Schnorr 教学 transcript、二维 Lagrange–Gauss 约简轨迹）、`rsa-lab.ts`（小整数 RSA 参数与加解密一致性）、`shamir-lab.ts`（F_257 阈值份额与拉格朗日插值项）。
- 新增 5 个交互实验室组件（科学计算 343 → 348，工具总数 678 → 683）：
  - 椭圆曲线探索 `ecc`：实数域显示 y² = x³ + ax + b 曲线与 P、Q、P+Q、2P（割线与切线法）；有限域模式限定 p ≤ 97 的素数，绘制完整点集并给出 P+Q、2P、kP、P 的阶与 #E(F_p)。
  - 密码轮状态工作台 `cipher`：AES-128 输入明文与密钥十六进制，共 40 个步骤（初始 AddRoundKey、每轮 SubBytes/ShiftRows/MixColumns/AddRoundKey，末轮无 MixColumns），可上一步/下一步或滑块查看 4×4 状态与轮密钥；ChaCha20 输入 32 字节密钥、12 字节 nonce、计数器与双轮 1–10，显示双轮状态、加初始状态后的最终状态与 64 字节密钥流块。
  - 零知识与格基演示 `proof-lattice`：Schnorr 使用固定小群 p=23、q=11、g=2，给出 y、t、s 与等式两边并支持篡改响应演示验证失败；二维格输入整数基向量，输出约简基、行列式绝对值、最短向量平方长度、逐步记录与基向量图示（原基虚线、约简基实线）。
  - 小整数 RSA 实验 `rsa-lab`：由 p、q、e 计算 n、φ(n)、d 并对消息 m 加解密校验一致性；p、q 须为不超过 1000000 的不同素数，e 须与 φ(n) 互素，逐项错误码本地化提示。
  - Shamir 阈值共享演示 `shamir-lab`：F_257 上固定公开系数构造教学多项式，生成 x=1..n 的份额；勾选任意份额组合用拉格朗日插值在 x=0 重建秘密，展示权重、贡献与曲线图，少于阈值时明确提示结果无意义。
- 三语词条：zh-CN 7282 → 7415 条文案（工具 678 → 683）；`pnpm check:i18n` 通过。
- 测试：新增 `science-labs38.test.ts`（6 组 15 个用例：实数/有限域点运算、AES S 盒与 FIPS-197 向量、RFC 8439 ChaCha20 向量、Schnorr 验证与篡改、Gauss 约简轨迹、RSA 参数与错误码、Shamir 份额与重建）；全仓 689 → 704 用例 / 92 → 93 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 29/29 通过；上一批次 E2E 回归通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.30.0] - 2026-12-26

### 新增：批次 37 · 生物信息与密钥派生 5 个工具

- 沿用 `FormulaSpec` 框架新增 3 个公式计算器，注册表由 314 个扩展到 **317 个**（科学计算 338 → 343，工具总数 673 → 678）：`formulas-biology.ts` 新增 `oligo-nearest-tm`、`assembly-n50`、`protein-instability`。
- 新增 5 个工具：
  - DNA 最近邻熔点 `oligo-nearest-tm`：SantaLucia 1998 统一最近邻参数，含起始项、末端 A·T 罚分、自互补对称校正（−1.4 cal/(mol·K) 并用 CT 替代 CT/4）与单价盐校正 0.368·(N−1)·ln[Na⁺]；输入序列 8–200 nt 与 Na⁺（mM）、总链浓度（nM），输出 Tm、ΔH、校正后 ΔS、GC% 与长度。
  - 组装 N50 与 L50 `assembly-n50`：按 contig 长度降序累计，以整数比较（`累积×100 ≥ 总长×阈值`）避免 0.9 倍总长的浮点误差，输出片段数、总长、最长/最短、N50/L50、N90/L90，总长上限 1e13 防溢出。
  - 蛋白不稳定指数 `protein-instability`：内置 Guruprasad 1990 的 20×20 二肽不稳定权重表（400 个权重按行字符串存储并在加载时校验尺寸），II = 10·Σ(DIWV)/残基数，II < 40 判为稳定；序列须为 20 种标准氨基酸单字母、至少 2 个残基。
  - 密码子使用频数 `codon-count`（独立组件 `CodonCountTool.vue`）：固定 +1 阅读框统计 64 种密码子，4×4 分组网格（首碱基列 × 次碱基行 × 第三碱基格）高亮非零项并标注氨基酸单字母；空白数字忽略、U 按 T 处理，末尾 1–2 个碱基单独提示，支持复制频数与载入示例。
  - scrypt 测试向量 `scrypt-vector`（独立组件 `ScryptTool.vue`）：纯 TypeScript 同步实现 SHA-256、HMAC-SHA256、PBKDF2-HMAC-SHA256、Salsa20/8、BlockMix 与 ROMix，通过 RFC 7914 三组测试向量；内置向量 1/2/3 一键载入，输出十六进制、Base64、字节数、位数与 V 表内存；资源上限 N ≤ 65536、r ≤ 32、p ≤ 16、dkLen ≤ 256、128·N·r ≤ 32 MiB、N·r·p ≤ 1048576。
- 三语词条：zh-CN 7214 → 7282 条文案（工具 673 → 678）；`pnpm check:i18n` 通过。
- 测试：新增 `science-formulas37.test.ts`（4 组 9 个用例，含蛋白权重定位与密码子表顺序校验）与 `batch37.test.ts`（4 组 7 个用例，SHA-256/HMAC/PBKDF2 标准向量与 RFC 7914 scrypt 向量 1–3、参数上限校验）；`science-formulas.test.ts` 的注册数量断言 314 → 317；全仓 673 → 689 用例 / 90 → 92 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验 24/24 通过（含 3 个公式工具默认值、密码子网格 64 格与计数、scrypt 三组向量与错误恢复）；上一批次 E2E 回归通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.29.0] - 2026-12-26

### 新增：批次 36 · 地球水文、农业水分、信号统计与哈希工具 12 个

- 沿用 `FormulaSpec` 框架新增 8 个公式计算器，注册表由 306 个扩展到 **314 个**（科学计算 326 → 338，工具总数 661 → 673）：`formulas-geology.ts` 3 个、`formulas-agronomy.ts` 2 个、`formulas-statistics.ts` 2 个、`formulas-cryptography.ts` 1 个。
- 新增 12 个工具：
  - 地球与水文（3 个）：地层静水孔隙压力 `hydrostatic-pore-pressure`、含水层导水系数 `hydraulic-transmissivity`、泰斯降深与井函数 `theis-drawdown`（u 小于 1 用级数 E1，否则用连分式）。
  - 农业与微气候（2 个）：根区土壤储水 `soil-water-storage`、根区可利用水量 `available-water`（TAW 与 RAW）。
  - 数学与统计（2 个）：保形三次插值 PCHIP `pchip-interpolation`（Fritsch–Carlson 单调斜率）、离散傅里叶频谱 `fft-spectrum`（单边幅度谱，≤64 点）。
  - 密码学（1 个）：SHAKE256 可变长摘要 `shake256-xof`（同步实现 Keccak-f[1600] 海绵结构，支持任意输出字节长度）。
  - 哈希工具组件（4 个，共用 `HashLabTool.vue`，走浏览器 WebCrypto）：文本哈希摘要 `hash-digest`（SHA-256 / SHA-384 / SHA-512 / SHA-1，十六进制与字节数/位数）、SHA-256 雪崩效应演示 `hash-avalanche`（翻转最后一位统计差异比特与比例）、HMAC 消息认证码 `hmac-test`（RFC 4231 测试向量）、PBKDF2 口令密钥派生 `pbkdf2-vector`（迭代 1–5000000、派生 1–128 字节，输出十六进制与 Base64）。
- 组件与交互：`HashLabTool.vue` 按路由 id 复用同一界面，异步计算带自增序号丢弃过期结果，算法下拉与输入实时计算，空输入与参数越界给出本地化提示，`hash-avalanche` 同时展示原文摘要、翻转后摘要、差异比特数与差异百分比。
- 三语词条：zh-CN 7100 → 7214 条文案（工具 661 → 673）；`pnpm check:i18n` 通过。
- 测试：新增 `science-formulas36.test.ts`（4 组 4 个用例），`science-formulas.test.ts` 的注册数量断言 306 → 314；全仓 669 → 673 用例 / 89 → 90 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.28.0] - 2026-12-26

### 新增：批次 35 · 第八批 34 个数据驱动公式计算器（数学统计与交叉学科）

- 沿用 `FormulaSpec` 框架，新建 `formulas-statistics.ts`（20 个数学与统计公式），并在 7 个既有模块追加 14 个：`formulas-biology.ts` 1、`formulas-materials.ts` 3、`formulas-mechanics.ts` 3、`formulas-agronomy.ts` 1、`formulas-pharmacology.ts` 2、`formulas-microbiology.ts` 2、`formulas-cryptography.ts` 2；`formula-specs.ts` 注册表由 272 个扩展到 **306 个**公式工具（科学计算 292 → 326，工具总数 627 → 661）。
- 新增 34 个工具：
  - 数学与统计（20 个）：线性方程组求解 `linear-system`、实对称矩阵谱分解 `eigen-spectrum`、多项式求根（含复根）`polynomial-roots`、多项式积分与面积 `polynomial-integral`、样本分位数与四分位 `sample-quantiles`、皮尔逊相关系数与回归直线 `pearson-correlation`、斯皮尔曼秩相关 `spearman-correlation`、单样本 t 检验 `one-sample-t`、均值 t 置信区间 `mean-confidence`、数值直方图 `histogram`、移动平均平滑 `moving-average`、离散数据梯形积分 `trapezoid-integral`、离散数据求导 `numeric-derivative`、多项式最小二乘拟合 `polynomial-fit`、样本自相关 `autocorrelation`、2×2 矩阵奇异值与行列式 `singular-values`、矩阵行列式 `matrix-determinant`、指数分布等待时间概率 `exponential-cdf`、标准正态分位数 `normal-quantile`、二元贝叶斯概率更新 `bayesian-binary`。
  - 结构生物学（1 个）：双序列全局比对 `sequence-alignment`（Needleman–Wunsch）。
  - 材料与晶体（3 个）：晶面间距转衍射角 `bragg-angle`、半无限体扩散浓度剖面 `diffusion-profile`、双线性应力应变 `stress-strain`。
  - 机械工程（3 个）：实心圆截面惯性矩 `circular-inertia`、实心圆极惯性矩 `polar-inertia`、丝杆直线速度 `screw-lead-speed`。
  - 农业与微气候（1 个）：干湿表常数 `psychrometric-constant`。
  - 药代动力学（2 个）：达稳态比例所需时间 `pk-steady-state-time`、停止输注后浓度 `pk-infusion-stop`。
  - 微生物（2 个）：接种体积物料衡算 `inoculum-balance`、取样至少一次检出率 `sampling-detection`。
  - 密码学（2 个）：UTF-8 字节编码（Hex 与 Base64）`byte-encoding`、字母频率分析 `letter-frequency`。
- 框架说明：列表类输入沿用文本输入框（逗号、空格或分号分隔；矩阵用分号分行），输出支持数值与多行文本（解向量、多项式系数、平滑序列等）；新增 Student t 分布不完全 Beta 反解用于单样本 t 检验与均值置信区间，Durand–Kerner 迭代求复根，Abramowitz–Stegun 误差函数近似用于扩散剖面。
- 三语词条：zh-CN 6820 → 7100 条文案（工具 627 → 661）；`pnpm check:i18n` 通过。
- 测试：新增 `science-formulas35.test.ts`（7 组 9 个用例），`science-formulas.test.ts` 的注册数量断言 272 → 306；全仓 660 → 669 用例 / 88 → 89 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.27.0] - 2026-12-26

### 新增：批次 34 · 第七批 40 个数据驱动公式计算器

- 沿用 `FormulaSpec` 框架，在 4 个既有公式模块追加 40 个 spec：`formulas-cryptography.ts` 15 个、`formulas-agronomy.ts` 11 个、`formulas-aerospace.ts` 9 个、`formulas-microbiology.ts` 5 个；`formula-specs.ts` 注册表由 232 个扩展到 **272 个**公式工具（科学计算 252 → 292，工具总数 587 → 627）。
- 新增 40 个工具：
  - 密码学（15 个）：凯撒移位加密 `caesar-cipher`、维吉尼亚密码 `vigenere-cipher`、仿射密码 `affine-cipher`、Atbash 字母镜像 `atbash-cipher`、栅栏换位 `rail-fence`、字母重合指数 `index-coincidence`、字节比特汉明距离 `bit-hamming`、CRC-32 数据校验 `crc32-checksum`、AES 有限域乘法 `gf256-multiply`、中国剩余定理求解 `chinese-remainder`、整数素性检验 `prime-check`、欧拉 φ 函数 `euler-totient`、模乘法阶 `multiplicative-order`、PKCS#7 填充长度 `pkcs7-padding`、字节经验熵 `byte-entropy`。
  - 农业与微气候（11 个）：饱和水汽压 `saturation-vapor-pressure`、实际水汽压与露点 `actual-vapor-pressure`、饱和水汽压曲线斜率 `saturation-slope`、海拔大气压估算 `altitude-air-pressure`、作物需水量 ETc `crop-evapotranspiration`、根区净灌水量 `net-irrigation`、毛灌水量与输水损失 `gross-irrigation`、灌溉用水体积 `irrigation-volume`、土壤孔隙度 `soil-porosity`、土壤水填充孔隙比例 `soil-water-filled`、叶面积指数与冠层截获 `leaf-area-index`。
  - 航空航天（9 个）：圆轨道速度与周期 `circular-speed`、近拱点半径与高度 `periapsis-radius`、远拱点半径与高度 `apoapsis-radius`、卫星地平线覆盖范围 `horizon-footprint`、理想气体声速 `speed-of-sound`、速度转马赫数 `mach-conversion`、气动阻力 `aerodynamic-drag`、弹道系数与截面密度 `ballistic-coefficient`、J2 轨道进动 `j2-precession`。
  - 微生物（5 个）：微生物世代数与倍增时间 `growth-generations`、两点比生长速率 `growth-specific-rate`、指数生物量预测 `growth-exponential`、等效致死量与等效时间 `equivalent-lethality`、泊松零检出概率 `poisson-zero`。
- 三语词条：zh-CN 6527 → 6820 条文案（工具 587 → 627）；`pnpm check:i18n` 通过。
- 测试：新增 `science-formulas34.test.ts`（7 组 7 个用例），`science-formulas.test.ts` 的注册数量断言 232 → 272；全仓 653 → 660 用例 / 87 → 88 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.26.0] - 2026-12-26

### 新增：批次 33 · 第六批 40 个数据驱动公式计算器

- 沿用 `FormulaSpec` 框架，在 5 个既有公式模块追加 38 个 spec 并新建 `formulas-cryptography.ts`（2 个），`formula-specs.ts` 注册表由 192 个扩展到 **232 个**公式工具（科学计算 212 → 252）。
- 新增 40 个工具：
  - 量子物理（9 个）：布洛赫向量半径与纯度 `qubit-purity-radius`、布洛赫半径求冯诺依曼熵 `qubit-entropy-radius`、自旋热平衡极化度 `spin-thermal-polarization`、失谐拉比振荡最大概率 `detuned-rabi`、量子比特 T1 能量弛豫 `qubit-t1`、量子比特 T2 退相干 `qubit-t2`、由波长求光子频率 `photon-frequency`、由频率求光子波长 `photon-wavelength`、加速电压下电子德布罗意波长 `electron-wavelength`。
  - 生物化学（9 个）：吸光度与透光率换算 `absorbance-transmission`、由吸光度反算浓度 `absorbance-concentration`、酶转换数 kcat `enzyme-turnover`、催化效率 kcat/Km `catalytic-efficiency`、竞争性抑制相对活性与抑制率 `competitive-inhibition`、竞争性抑制表观 Km `competitive-apparent-km`、酶比活力 `enzyme-specific-activity`、缓冲液碱酸比 `buffer-ratio`、摩尔浓度法配制质量 `molarity-mass`。
  - 化学工程（6 个）：逆流换热器有效度 `counterflow-effectiveness`、圆管层流压降 `laminar-pipe-loss`、两股物流混合质量分数 `mass-fraction-mixing`、理想二元溶液露点压力 `raoult-dew-pressure`、水的安托万饱和蒸气压 `antoine-water`、恒相对挥发度平衡气相组成 `relative-volatility-y`。
  - 微生物（10 个）：逻辑斯谛生长曲线 `growth-logistic`、逐级稀释总倍数 `dilution-factor`、OD600 换算生物量 `od-biomass`、热灭活存活分数 `survival-fraction`、D 值 `decimal-reduction-time`、D 值温度修正 `thermal-z-correction`、Monod 方程反解底物浓度 `monod-substrate`、体积耗氧速率 OUR `oxygen-uptake`、细胞体积生产率 `cell-productivity`、生物量产率系数 `biomass-yield`。
  - 材料（4 个）：X 射线光子能量 `xray-photon-energy`、I 型应力强度因子 `stress-intensity`、线应变与微应变 `linear-microstrain`、平板导热热阻 `thermal-resistance-slab`。
  - 密码学（2 个）：模幂运算 `modular-power`、扩展欧几里得与模逆 `extended-euclid`（新建 `formulas-cryptography.ts`，用 BigInt 实现平方-乘快速幂与扩展欧几里得，涉及大整数模运算）。
- 三语词条：zh-CN 6231 → 6527 条文案（工具 547 → 587）；`pnpm check:i18n` 通过。
- 测试：新增 `science-formulas33.test.ts`（7 组 10 个用例），`science-formulas.test.ts` 的注册数量断言 192 → 232；全仓 643 → 653 用例 / 86 → 87 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.25.0] - 2026-12-26

### 新增：批次 32 · 第五批 40 个数据驱动公式计算器

- 沿用 `FormulaSpec` 框架，在 9 个公式模块中追加 40 个 spec（地质 7、航空航天 6、机械 6、材料 5、生物 3、药代 4、量子 4、化工 3、生化 2）；`formula-specs.ts` 注册表由 152 个扩展到 **192 个**公式工具（科学计算 172 → 212）。
- 新增 40 个工具：
  - 地球与地质：法向入射反射与透射系数 `seismic-reflection`、探地雷达深度换算 `gpr-depth`、摩尔-库仑抗剪强度 `mohr-coulomb-strength`、朗肯主动土压力系数 `rankine-active`、朗肯被动土压力系数 `rankine-passive`、地热传导热流 `geothermal-flux`、稳定同位素 δ 值 `isotope-delta`。
  - 航空航天：轨道比机械能与速度 `orbital-energy`、轨道比角动量 `orbital-angular-momentum`、自由空间链路预算 `link-budget`、机翼升力 `aerodynamic-lift`、平飞失速速度 `stall-speed`、火箭推进剂质量流率 `rocket-mass-flow`。
  - 机械工程：平均剪应力 `shear-stress`、矩形梁弯曲正应力 `bending-stress`、实心圆轴扭转剪应力 `torsional-stress`、悬臂梁自由端挠度 `cantilever-tip`、简支梁跨中挠度 `simply-supported-point`、完全约束热应力 `thermal-constraint`。
  - 材料：吉布斯-汤姆孙熔点降低 `gibbs-thomson`、平衡空位分数 `vacancy-fraction`、扩散系数阿伦尼乌斯关系 `diffusion-arrhenius`、布氏硬度 `brinell-hardness`、密度法理论孔隙率 `theoretical-porosity`。
  - 生物：短引物 Wallace 熔点 `oligo-wallace-tm`、蛋白芳香族残基比例 `protein-aromaticity`、氨基酸类别组成 `amino-acid-groups`。
  - 药代：药代动力学异速缩放 `allometric-pk`、游离血药浓度 `pk-unbound-concentration`、稳态谷峰比与蓄积因子 `pk-trough-ratio`、肝良搅拌模型清除率 `pk-well-stirred`。
  - 量子：单比特旋转跃迁概率 `qubit-rotation`、单比特纯态保真度 `quantum-fidelity`、Bell–CHSH 关联量 `bell-chsh`、量子谐振子零点能 `oscillator-zero-point`。
  - 化工：一级反应 CSTR 转化率 `cstr-first-order`、一级反应 PFR 转化率 `pfr-first-order`、相变潜热负荷 `latent-heat`。
  - 生化：Cheng–Prusoff 抑制常数 `cheng-prusoff`、蛋白纯化倍数 `purification-fold`。
- 三语词条：zh-CN 5913 → 6231 条文案（工具 507 → 547）；`pnpm check:i18n` 通过。
- 测试：新增 `science-formulas32.test.ts`（9 组 13 个用例），`science-formulas.test.ts` 的注册数量断言 152 → 192；全仓 630 → 643 用例 / 85 → 86 个测试文件。
- 验证：`pnpm verify` 全绿；无头 Chrome 端到端校验通过；CI / Deploy Web / Desktop Build 工作流通过。

## [0.24.0] - 2026-12-25

### 新增：批次 31 · 第四批 40 个数据驱动公式计算器

- 沿用 `FormulaSpec` 框架，在既有 9 个公式模块中追加 40 个 spec（地质、农业各 +10 / +8，材料 +6，生物 +6，化工 +4，药代 +3，量子 +3）；`formula-specs.ts` 注册表由 112 个扩展到 **152 个**公式工具（科学计算 132 → 172），全部共用 `FormulaTool.vue`。
- 新增 40 个工具：
  - 地球与地质：布格板校正 `bouguer-slab`、岩石孔隙度（密度法）`porosity-density`、达西流速与渗流速度 `darcy-velocity`、无限边坡安全系数 `slope-factor`、含水层导水系数 `hydraulic-conductivity`、折射地震界面深度 `refraction-depth`、弹性波速度与泊松比 `pwave-velocity`、地温随深度估算 `geotherm-temperature`、Kozeny-Carman 渗透率估算 `kozeny-permeability`、地震矩与矩震级 `seismic-moment`。
  - 农业与微气候：空气绝对湿度 `absolute-humidity`、种植密度换算 `plant-density`、播种量估算 `seed-rate`、复合肥用量与养分供给 `fertilizer-npk`、蒸发皿换算参考蒸散 `evaporation-pan`、土壤水分亏缺与灌水定额 `soil-water-deficit`、Q10 温度响应 `respiration-q10`、积温折算生育期天数 `gdd-stage-days`。
  - 材料：Avrami 相变分数 `avrami-fraction`、Drude 自由电子电导率 `drude-conductivity`、霍尔效应载流子浓度 `hall-carrier-density`、热扩散率 `thermal-diffusivity`、Griffith 断裂应力 `griffith-stress`、Schmid 分切应力 `resolved-shear-stress`。
  - 生物学：基因组组装 N50 `n50-contig`、限制酶位点查找 `restriction-site`、DNA 序列信息熵 `sequence-entropy`、Hardy-Weinberg 等位基因频率 `hardy-weinberg`、蛋白净电荷与等电点 `protein-charge`、阅读框内密码子计数 `codon-frame-count`。
  - 化学工程：施密特数 `schmidt-number`、佩克莱数 `peclet-number`、Damköhler 数与 CSTR 转化率 `damkohler-number`、显热负荷计算 `sensible-heat`。
  - 药代动力学：稳态分布容积 Vss `pk-vss`、AUC 末端外推 `pk-auc-extrapolated`、相对生物利用度 `pk-relative-bioavailability`。
  - 量子物理：热德布罗意波长 `thermal-wavelength`、矩形势垒隧穿概率 `tunneling-transmission`、费米能与费米温度 `fermi-energy`。
- 测试：新增 `science-formulas31.test.ts`（11 组用例），覆盖 40 个公式的默认值、边界与错误态；累计 630 用例 / 85 文件。
- 词条：三语新增约 310 条（zh-CN 5603 → 5913）；蛋白净电荷采用常用近似 pKa（N 端 7.5、C 端 3.55，H 归入碱性残基），等电点在 pH 0–14 上二分求解。

### 验证

- `pnpm verify` 全绿（**507 工具 / 5913 条 zh-CN 文案 / 630 用例 / 85 文件**）。
- E2E：`e2e_batch31.mjs` **9/9 通过**（首页 507 卡、科学计算 172 个、40 个新工具默认输出与标签、15 组代表值精确匹配、边坡 / 复合肥 / 限制酶 / 蛋白电荷 / 热波长交互与错误态）；批次 29、30 回归通过。
- CI / Deploy Web / Desktop Build 全绿，线上 hash 与本地一致；版本号同步为 0.24.0。

## [0.23.0] - 2026-12-25

### 新增：批次 30 · 第三批 40 个数据驱动公式计算器

- 沿用 `FormulaSpec` 框架，新增 `formulas-geology.ts`、`formulas-agronomy.ts` 两个模块，并在航空航天、生物学、化学工程、材料、药代动力学、量子物理模块追加 40 个 spec；`formula-specs.ts` 注册表由 72 个扩展到 **112 个**公式工具（科学计算 92 → 132），全部共用 `FormulaTool.vue`。地质与农业为本次新覆盖的领域。
- 新增 40 个工具：
  - 地球与地质：阿尔奇含水饱和度 `archie-water-saturation`、放射性定年年龄 `decay-age`、地温梯度与大地热流 `geothermal-gradient`、静岩压力与静水压力 `lithostatic-pressure`、有效应力 `effective-stress`、折射临界角 `critical-angle`、电磁趋肤深度 `seismic-skin-depth`、温纳视电阻率 `wenner-resistivity`、斯托克斯沉降速度 `stokes-settling`、地震震级与能量 `magnitude-energy`。
  - 农业与微气候：饱和水汽压差 VPD `vpd`、有效积温 GDD `gdd`、土壤含水量换算 `soil-moisture`、灌溉需水量 `irrigation-water`、光量子通量 DLI `par-dli`、露点温度 `dew-point`、风寒指数 `wind-chill`、SCS-CN 径流估算 `runoff-cn`。
  - 量子物理：谐振子能级 `harmonic-oscillator`、势阱跃迁波长 `square-well-transition`、拉比振荡概率 `rabi-oscillation`、拉莫尔频率 `larmor-frequency`。
  - 化学工程：逆流换热器 ε-NTU `effectiveness-ntu`、二元理想溶液露点压力 `dew-pressure`、Langmuir 吸附 `langmuir-adsorption`、两股物料绝热混合 `mixing-streams`。
  - 药代动力学：绝对生物利用度 `pk-bioavailability`、平均滞留时间 MRT `pk-mrt`、稳态平均血药浓度 `pk-average-concentration`。
  - 材料：霍尔-佩奇细晶强化 `hall-petch`、杠杆定律 `lever-rule`、方块电阻 `sheet-resistance`、扩散特征长度 `diffusion-length`。
  - 生物学：GC 含量与偏斜 `gc-skew`、序列基序查找 `motif-search`、蛋白消光系数与浓度 `protein-extinction`、密码子使用统计 `codon-usage`。
  - 航空航天：动压计算 `dynamic-pressure`、马赫数与声速 `mach-number`、总温计算 `stagnation-temperature`。
- 测试：新增 `science-formulas30.test.ts`（13 组用例），覆盖 40 个公式的默认值、边界与错误态；累计 619 用例 / 84 文件。
- 词条：三语新增约 308 条（zh-CN 5295 → 5603），zh-TW 由繁简映射与术语表生成，并将「爲 / 巖 / 蕩 / 溼」统一规范为「為 / 岩 / 盪 / 濕」。

### 验证

- `pnpm verify` 全绿（**467 工具 / 5603 条 zh-CN 文案 / 619 用例 / 84 文件**）。
- E2E：`e2e_batch30.mjs` **9/9 通过**（首页 467 卡、科学计算 132 个、40 个新工具默认输出与标签、14 个代表值精确匹配、阿尔奇 / 径流 / ε-NTU / 基序 / 方块电阻交互与错误态）；批次 28、29 回归通过。
- CI / Deploy Web / Desktop Build 全绿，线上 hash 与本地一致；版本号同步为 0.23.0。

## [0.22.0] - 2026-12-25

### 新增：批次 29 · 第二批 42 个数据驱动公式计算器

- 沿用 `FormulaSpec` 框架，在原有 8 个公式模块中追加 42 个 spec，并新增 `formulas-materials.ts`；`formula-specs.ts` 注册表由 30 个扩展到 **72 个**公式工具（科学计算 50 → 92），全部共用 `FormulaTool.vue`。
- 新增 42 个工具：
  - 航空航天：近拱点与远拱点半径 `periapsis-apoapsis`、会合周期 `synodic-period`、希尔球半径 `hill-radius`、轨道平面变轨速度增量 `plane-change`。
  - 生物化学：结合自由能 `binding-free-energy`、弱酸解离度与 pH `weak-acid-ionization`、缓冲容量 `buffer-capacity`、范特霍夫温度修正 `vanthoff-temperature`。
  - 生物信息：k-mer 计数 `kmer-count`、同聚核苷酸连续段 `homopolymer-runs`、CpG 观测期望比 `cpg-ratio`、正向完整 ORF 扫描 `orf-scan`。
  - 化学工程：换热面积估算 `heat-transfer-area`、芬斯克最少理论级数 `fenske-minimum-stages`、理想二元泡点压力 `raoult-bubble`、反应器平均停留时间 `residence-time`、普朗特数 `prandtl-number`。
  - 微生物：恒化器稀释率 `chemostat-dilution`、Pirt 维持底物消耗 `pirt-maintenance`、菌落计数浓度 `colony-count`、氧传递速率 OTR `oxygen-transfer`。
  - 药代动力学：剂量与暴露量 AUC `pk-dose-auc`、浓度降至目标时间 `pk-time-target`、恒速输注达稳态 `constant-infusion`、器官提取率与清除率 `extraction-clearance`、肾小球滤过清除率 `pk-renal-filtration`、口服达峰时间 `oral-tmax`。
  - 机械工程：轴向正应力 `axial-stress`、杆件轴向伸长 `axial-extension`、平面应力莫尔圆 `mohr-circle`、轴承基本额定寿命 `bearing-life`、薄壁圆筒应力 `pressure-vessel-hoop`、单自由度振动与阻尼 `vibration-damping`、离心力 `centrifugal-force`。
  - 材料与晶体：线性热膨胀 `thermal-expansion`、晶胞理论密度 `crystal-density`、复合材料模量上下界 `rule-mixtures`、立方晶体晶面间距 `cubic-spacing`。
  - 量子与原子：位置动量不确定度下界 `uncertainty-momentum`、氢样离子轨道半径 `bohr-radius-state`、康普顿波长位移 `compton-shift`、光电效应最大初动能 `photoelectric-energy`。
- 测试：新增 `science-formulas29.test.ts`（9 组用例），覆盖 42 个公式的默认值、边界与错误态；累计 606 用例 / 83 文件。
- 细节：会合周期默认示例改为地球与火星公转周期（天）以匹配天单位；相关提示避开 i18n 禁用字符；氢样轨道半径、光电阈值等边界给出明确输入错误提示。

### 验证

- `pnpm verify` 全绿（**427 工具 / 5295 条 zh-CN 文案 / 606 用例 / 83 文件**）。
- E2E：`e2e_batch29.mjs` **8/8 通过**（首页 427 卡、科学计算 92 个、42 个新工具默认输出与标签、11 个代表值精确匹配、k-mer/会合周期/光电效应/晶面间距交互）；批次 27、28 回归通过。
- CI / Deploy Web / Desktop Build 全绿，线上 hash 与本地一致；版本号同步为 0.22.0。

## [0.21.0] - 2026-12-25

### 新增：批次 28 · 数据驱动公式计算器框架与 30 个科学计算工具

- 公式框架：`packages/science-tools/src/formula-core.ts` 定义 `FormulaSpec` / `FormulaField` / `FormulaOutput` 与统一输入解析、有限性校验；`formula-specs.ts` 按 id 注册 30 个 spec；`apps/web/src/tools/FormulaTool.vue` 按路由 id 动态渲染字段与结果，30 个工具共用同一组件，新增公式只需写 spec 与三语词条。
- 新增 8 组公式模块：`formulas-aerospace.ts`、`formulas-biochem.ts`、`formulas-biology.ts`、`formulas-chemical.ts`、`formulas-microbiology.ts`、`formulas-pharmacology.ts`、`formulas-mechanics.ts`、`formulas-quantum.ts`；`science-formulas.test.ts` 含 9 组测试用例，覆盖默认值、边界与错误态。
- 新增 30 个工具（科学计算 20 → 50）：
  - 航空航天：圆轨道与逃逸速度 `escape-speed`、轨道周期 `orbital-period`、火箭速度增量 `rocket-delta-v`、椭圆轨道瞬时速度 `vis-viva`。
  - 生物化学：自由能与平衡常数 `gibbs-equilibrium`、Hill 配体结合 `hill-binding`、稀溶液渗透压 `osmotic-pressure`。
  - 生物与测序：Phred 质量与错误率 `phred-error`、汉明距离 `hamming-distance`、测序深度与总碱基 `sequencing-coverage`、核苷酸组成统计 `nucleotide-count`。
  - 化学工程：对数平均温差 LMTD `lmtd`、理想气体状态换算 `ideal-gas-state`、泵轴功率 `pump-power`、一级反应转化率（CSTR / PFR）`cstr-pfr-conversion`。
  - 微生物：热灭活 D/z 模型 `thermal-inactivation`、微生物对数减少 `log-reduction`、Monod 底物限制生长 `monod-growth`。
  - 药代动力学：静脉推注浓度时程 `pk-bolus-decay`、负荷量与维持剂量 `pk-loading-maintenance`、多次给药蓄积与达稳态时间 `pk-accumulation`、受体占有率与 Emax 效应 `pk-receptor-occupancy`。
  - 机械工程：圆截面惯性矩与扭转剪应力 `circular-section`、弹簧串并联刚度 `spring-combination`、带传动欧拉公式 `belt-capstan`、飞轮储能 `flywheel-energy`。
  - 量子与原子：光子能量与频率 `photon-energy`、德布罗意波长 `debroglie-wavelength`、氢样能级与跃迁波长 `hydrogen-energy`、无限深势阱能级 `particle-box-energy`。
- 工程整理：移除 `apps/web/package.json` 中重复的 `@haoyang/science-tools` 依赖行；LMTD 改用对数相减，避免两端温差量级悬殊时比值溢出得到错误结果；公式结果与单位之间增加间距并弱化单位样式。

### 验证

- `pnpm verify` 全绿（**385 工具 / 4982 条 zh-CN 文案 / 597 用例 / 82 文件**）；`common.formula.errInput / errToolarge` 三语文案同步。
- E2E：`e2e_batch28.mjs` **9/9 通过**（首页 385 卡、科学计算 50 个、30 个公式工具默认输出、代表值精确匹配、输入更新/错误态/文本字段）；批次 24–27 回归通过。
- CI / Deploy Web / Desktop Build 全绿，线上 hash 与本地一致；版本号同步为 0.21.0。

## [0.20.1] - 2026-12-25

### 审计修复：第二十轮（批次 27 代码）

- `pk.ts`：`eliminationParams` 在极小清除率下 `t½ = ln2 / k` 会溢出为 `Infinity`（界面只显示 “—”）；改为结果非有限时抛 `"input"`。
- `oligo.ts`：`molesFromMass` 只校验 `nmol`，质量极大时 `pmol = nmol × 1000` 溢出为 `Infinity`；改为同时校验两者。
- `kinetics.ts`：`arrheniusRate` 在 `k₂/k₁` 仍可表示但 `k₂` 下溢为 0 时静默返回 0；改为与 `ratio === 0` 一致抛 `"toolarge"`。
- `buckling.ts`：`end in BUCKLING_EFFECTIVE_LENGTH` 会把原型链键（如 `constructor`）当作合法端部约束；改用 `Object.hasOwn`；同时校验 `inertiaMm4`（mm⁴）不溢出。
- `shaft.ts`：`powerFromTorque` / `torqueFromPower` 未校验 `powerHp` 是否溢出为 `Infinity`；补校验。
- `regression.ts`：相关系数 `r = sxy / sqrt(sxx·syy)` 在 x、y 量级较大时乘积溢出导致 `r` 静默变 0；改为分两步除法并将结果夹在 [−1, 1]；方差/协方差本身溢出时抛 `"input"`；`parsePointText` 兼容全角数字、全角小数点与全角负号。
- `distributions.ts`：`lgamma` 在极大输入下返回 `Infinity`；非有限结果抛 `"input"`。
- 测试：批次 27 单测补充溢出、原型键、大数相关系数与全角输入等断言（全仓 588 用例 / 81 文件）。

### 文档整理

- 仓库不再保留历史合并说明、工具迁移清单、第三方评审与同类项目对比文档，相关内容改存本地开发文档目录（不同步仓库）；同步清理 README、CHANGELOG、i18n / licensing / PRD / architecture 文档与源码注释中的历史合并及外部站点对照信息。后续仓库文件与 GitHub Releases 不再出现其他站点信息。
- 顺带修正文档过期内容：可用工具 335 → 355；工具包 9 → 10（补 `science-tools`）；桌面壳权限描述与工具算法库清单补全；PRD 进展改为通用表述。

### 验证

- `pnpm verify` 全绿（355 工具 / 4740 条 zh-CN 文案 / 588 用例 / 81 文件）。
- 批次 27 与批次 24–26 的 E2E 回归通过；CI、Deploy Web、Desktop Build 全绿，线上产物 hash 与本地一致。
- 版本号同步为 0.20.1。

## [0.20.0] - 2026-12-25

### 审计修复：第十九轮（批次 26 代码）

- **溢出保护**：`solution.ts`（`dilutionPlan` / `soluteMass`）、`spectroscopy.ts`（`beerAbsorbance` / `beerConcentration`）、`orbital.ts`（`hohmannTransfer`）、`fluid.ts`（`pipeFlow` 压降与水头损失）在极端输入下原本会返回 `Infinity` / `NaN`（界面显示 “—” 而非错误）；改为结果非有限时抛 `"input"`，补对应回归测试。
- `crystallography.ts`：`braggAngle` 在 nλ = 2d（掠射极限 θ = 90°）时浮点比值可能为 `1.0000000000000002` 被误判无解，改为 `1e-12` 容差并夹紧为 1；`maxOrder` 加相对容差，修复 `2×0.15 / 0.1 = 2.9999999999999996` 少算 1 级的问题。
- `MicrobialGrowthTool.vue`：「两点法」与「指数预测」原来各自维护初始生物量 N₀（切换 Tab 需重填），改为共用同一 N₀；新增「填入两点法 μ」按钮，把两点法算出的比生长速率（6 位有效数字）一键写入预测的 μ 输入框。
- `SolutionDilutionTool.vue`：结果显示固定带 `mL` 单位，而提示写「体积单位与 V₂ 一致即可」自相矛盾；三语 `unitNote` 改为「体积按 mL 输入，结果也以 mL 显示」。
- `scienceFormat.ts`：移除未使用的 `formatInt`。

### 新增：批次 27 · 科学计算续补 10 个工具（药代 / 核酸 / 生化 / 材料 / 力学 / 数学）

接续批次 26，再独立实现 10 个可纯本地计算、通用性强的科学工具：**工具 345 → 355**（科学计算 10 → 20），zh-CN 文案 4548 → 4740，单元测试 576 → 588（80 → 81 个文件）。

- **药代清除率与半衰期**（`pk-half-life`）：一级消除 k = CL/Vd、t½ = ln2/k；由半衰期与 Vd 反推清除率 CL = (ln2/t½)·Vd。
- **DNA 翻译与读码框**（`dna-translation`）：序列归一化（U 按 T、忽略空白数字）、反向互补、正反链 6 个读码框按标准遗传密码翻译（* 为终止密码子），附长度与 GC%。
- **寡核苷酸 Tm 与分子量**（`oligo-tm`）：碱基计数、GC%、Wallace Tm = 2(A+T)+4(G+C)、单链分子量 313.21A+304.2T+329.21G+289.18C−61.96，质量（ng）↔ nmol/pmol。
- **pH 与缓冲液计算**（`buffer-ph`）：Henderson–Hasselbalch（pH = pKa + log10([A⁻]/[HA])）、碱酸比，pH ↔ [H⁺] 双向换算。
- **阿伦尼乌斯速率温度换算**（`arrhenius`）：ln(k₂/k₁) = −(Ea/R)(1/T₂ − 1/T₁)，输出倍率、k₂ 与热力学温度。
- **Scherrer 晶粒尺寸**（`scherrer`）：D = Kλ/(β cosθ)，β 由度换算为弧度，输出 nm 与 Å。
- **欧拉压杆屈曲**（`buckling`）：四种端部约束 K（1 / 0.5 / 0.699 / 2），矩形截面取最弱主轴惯性矩，Pcr = π²EI_min/(KL)²。
- **轴功率与扭矩换算**（`shaft-power`）：P = T·2πn/60、T = 9549.2966·P/n，含公制马力换算。
- **线性回归与相关**（`linear-regression`）：成对数值逐行解析（报告并忽略无效行）、最小二乘斜率/截距、皮尔逊 r、R²、残差平方和 SSE 与预测 ŷ。
- **二项与泊松分布**（`binomial-poisson`）：Lanczos lgamma；二项 B(n,p) 与泊松 Poisson(λ) 的 P(X=k)、P(X≤k)、均值与方差（对数伽马 + 邻项递推求和，大参数稳定）。

新增模块：`pk.ts`、`dna.ts`、`oligo.ts`、`buffer.ts`、`kinetics.ts`、`scherrer.ts`、`buckling.ts`、`shaft.ts`、`regression.ts`、`distributions.ts` 与 `science-batch27.test.ts`（12 个用例）。未实现：各数值实验室（PK 模拟、PCoA、代谢通路与反应网络、精馏与流程模拟、相图/倒易空间/晶体结构、连杆/齿轮/振动、FFT/SVD/PDE/混沌/几何/矩阵分解等）与更多专科公式。

### 工程与验证

- `@haoyang/science-tools` 新增 10 个模块与测试；新增组件 `PkHalfLifeTool`、`DnaTranslationTool`、`OligoTmTool`、`BufferPhTool`、`ArrheniusTool`、`ScherrerTool`、`BucklingTool`、`ShaftPowerTool`、`LinearRegressionTool`、`BinomialPoissonTool`，注册到 `catalog.ts`（`science` 分类，addedIn 0.20.0）与 `components.ts`。
- 三语：新增 zh-CN 文案 192 条（含 `microbial-growth.useMu`），zh-TW 由简繁映射与术语表生成、en-US 同步；`pnpm check:i18n` 通过（4740 条 / 355 工具）。
- 测试：全仓 588 用例 / 81 文件；`pnpm verify` 全绿。
- E2E：新增 `.work/e2e_batch27.mjs` **13/13 通过**（含科学计算分类 20 个、10 个新工具结果/Tab/错误、microbial-growth 共享 N₀ 与「填入两点法 μ」）；`e2e_batch26`（分类计数改 ≥10）、`e2e_batch24`、`e2e_batch25` 回归通过。
- 版本号同步为 0.20.0。

## [0.19.0] - 2026-12-24

### 新增：批次 26 · 新增「科学计算」分类与 10 个工具

按公开功能描述用 TypeScript + Vue 独立实现 10 个通用性最强、可纯本地计算的科学计算功能，并新增 **科学计算** 分类：**工具 335 → 345**（科学计算 10 个），zh-CN 文案 4328 → 4548，单元测试 564 → 576（79 → 80 个文件），公共包 12 → 13。

- **溶液稀释与配液计算**（`solution-dilution`）：C₁V₁ = C₂V₂ 求母液体积、补加溶剂与稀释倍数（目标浓度高于母液时提示）；另可按 m = c·V·M 由摩尔浓度、体积与摩尔质量换算溶质质量（g 与 mg）。
- **比尔-朗伯定律**（`beer-lambert`）：A = ε·c·l 与 T = 10^(−A)，支持由浓度求吸光度 / 透光率与由吸光度反算浓度，ε、光程两种模式共用。
- **能斯特方程**（`nernst`）：E = E° − (RT/nF)·ln Q，按输入温度计算电极电位、能斯特斜率（V/decade）与热力学温度（25 ℃ 时 n = 1 约 59.16 mV/decade）。
- **布拉格衍射与晶面间距**（`bragg`）：nλ = 2d·sinθ 求 θ、2θ 与最大可观测级数（nλ > 2d 时明确提示无解），或由 θ 反推 d。
- **标准大气（ISA 0–11 km）**（`standard-atmosphere`）：由海拔求对流层温度、气压、气压比、空气密度与声速，范围外给出提示。
- **霍曼转移轨道**（`hohmann`）：地球 / 月球 / 火星 / 太阳四中心天体，输入两圆轨道半径求两次点火 Δv、总 Δv、转移时间及四条轨道速度。
- **圆管流量与压降**（`pipe-flow`）：由管径、流量、密度、黏度、管长与粗糙度求流速、雷诺数、流态（层流 / 过渡流 / 湍流）、达西摩擦因子（层流 64/Re，湍流 Swamee–Jain 显式近似）、沿程压降与水头损失。
- **梁挠度与弯曲应力**（`beam-deflection`）：矩形截面悬臂梁（自由端载荷）δ = FL³/(3EI)、M = FL，简支梁跨中载荷 δ = FL³/(48EI)、M = FL/4，并给出 I = bh³/12 与最大弯曲应力 σ = M·(h/2)/I。
- **正态分布概率与分位数**（`normal-distribution`）：由 x 求 z、概率密度、P(X ≤ x) 与上尾概率；由累积概率 p 反查分位数与 z（erfc 数值近似，分位数用 Acklam 近似 + 一步 Halley 修正）。
- **微生物生长与倍增时间**（`microbial-growth`）：两点法求 μ = ln(N₁/N₀)/Δt、倍增时间 ln2/μ 与世代数 log₂(N₁/N₀)；指数预测 N(t) = N₀·e^(μt)。

新增 `@haoyang/science-tools`（纯 TS、无依赖）承载 10 个模块与 12 个单测；`ToolCategory` 增加 `science`，首页分类筛选、`common.categories.science` 三语（科学计算 / 科學計算 / Science）与 README 分类表同步。未实现：2D/3D 电阻率反演、RNA 折叠、蛋白结构查看、质粒图谱、密度矩阵 / Bloch 球 / 量子线路、精馏 McCabe–Thiele、流程模拟、相图、晶体结构、FFT / SVD / 线性方程组、ODE 与混沌可视化等数值实验室，以及各学科的大量专科公式（可按需在后续批次继续选取）。

### 工程与验证

- 新增 `packages/science-tools`（`solution.ts`、`spectroscopy.ts`、`electrochem.ts`、`crystallography.ts`、`atmosphere.ts`、`orbital.ts`、`fluid.ts`、`beam.ts`、`statistics.ts`、`microbiology.ts`、`index.ts`、`science.test.ts`）。
- 组件：`SolutionDilutionTool`、`BeerLambertTool`、`NernstTool`、`BraggTool`、`StandardAtmosphereTool`、`HohmannTool`、`PipeFlowTool`、`BeamDeflectionTool`、`NormalDistributionTool`、`MicrobialGrowthTool`，共用 `scienceFormat.ts`（readNumber / formatSci / formatInt）。
- 三语：新增 zh-CN 文案 220 条，zh-TW 由简繁映射与术语表生成、en-US 同步；`pnpm check:i18n` 通过（4548 条 / 345 工具）。
- 测试：`science.test.ts` 12 个用例（含类目边界、无解与参数校验）；全仓 564 → 576 用例 / 79 → 80 文件；`pnpm verify` 全绿。
- E2E：新增 `.work/e2e_batch26.mjs` **12/12 通过**（首页 345 卡片、科学计算分类 10 个、10 个工具默认结果 / 切换 Tab / 错误提示）；`e2e_batch24`、`e2e_batch25` 回归通过。
- 版本号同步为 0.19.0。

## [0.18.1] - 2026-12-24

### 审计修复：第十八轮（桌面端 M1 代码）

- `apps/web/src/tools/nativeFetch.ts`：桌面端请求此前不带连接超时，插件未传 `connectTimeout` 时由 reqwest 默认值决定；对没有 `AbortSignal` 的调用（如 `IpTool` 的归属地查询）目标主机不可达时可能长时间挂起。现在桌面端默认合并 `connectTimeout: 15000`（可被 `init.connectTimeout` 或 `createAppFetch({ connectTimeoutMs })` 覆盖），并且始终新建合并对象，保证调用方 `init` 不被插件就地删除扩展字段。
- `GzipCheckTool.vue` / `UrlStatusTool.vue`：桌面端隐藏仅描述浏览器限制的旧文案（`gzip-check.hint` 与 `url-status.note`），仅显示新的桌面端说明，避免同屏出现「浏览器跨域读不到」与「桌面端不受限制」的自相矛盾提示。
- `apps/web/package.json`：`@tauri-apps/plugin-http` 版本写法由固定 `2.10.0` 改为 `^2.10.0`，与其他依赖一致（锁文件实际仍解析 2.10.0）。
- 测试：`nativeFetch.test.ts` 新增「桌面端默认连接超时与调用方覆盖」用例（6 例）；全仓 563 → 564 用例 / 79 文件。Rust 侧无改动。

## [0.18.0] - 2026-12-24

### 新增：桌面端 M1 · 原生 HTTP 通道（tauri-plugin-http）

桌面壳此前只有 `core:default` 权限，13 个联网工具与浏览器版一样受同源策略与混合内容限制：gzip 响应头读不到、任意站点状态码只能靠不透明请求猜、http 目标被拦截。本版把网络请求下沉到 Rust 侧，桌面端成为真正的「网页版 + 原生能力」双形态。

- Rust：`apps/desktop/src-tauri/Cargo.toml` 增加 `tauri-plugin-http = "2"`（解析到 2.10.0，要求 Rust ≥ 1.94，`rust-version` 同步由 1.77.2 提到 1.94）；`src/lib.rs` 注册 `.plugin(tauri_plugin_http::init())`；`capabilities/default.json` 在 `core:default` 之外增加 `http:default`，URL 范围仅放行 `http://*` 与 `https://*`；`Cargo.lock` 由 CI 构建产物回写更新。
- Web 桥接：新增 `apps/web/src/tools/nativeFetch.ts`——`isDesktopApp()` 以 `window.__TAURI_INTERNALS__` 判断桌面环境；`createAppFetch` 在桌面端懒加载 `@tauri-apps/plugin-http` 的 `fetch`（Rust 侧 reqwest，IPC 通道，非本地端口），加载结果与失败后重试逻辑收在闭包里，传入 `init` 浅拷贝避免插件就地删除扩展字段；普通浏览器直接回退 `window.fetch`，行为与之前一致；导出单例 `appFetch`。
- 接入工具（13 个）：gzip 压缩检测、URL 状态检测、Whois 查询、DNS 查询、IP 工具箱、SSE 调试与解析、天气预报、汇率换算、北京时间校时、猫咪冷知识、随机狗图、一言、历史上的今天——全部把 `fetch` 换成 `appFetch`。
- 桌面提示：`common.json` 三语新增 `desktop.netNote`；GzipCheckTool 与 UrlStatusTool 在桌面端显示「网络请求由本地原生通道发出，不受浏览器跨域（CORS）与混合内容限制」；Web 端不显示。
- 测试：新增 `apps/web/src/tools/nativeFetch.test.ts`（5 例：桌面检测、Web 回退不加载插件、桌面走原生 fetch 且加载器只调用一次、`init` 不被篡改、加载失败可重试与原生错误冒泡）；`vitest.config.mts` 的 include 增加 `apps/web/src/**/*.test.ts`；全仓 558 → 563 用例 / 78 → 79 文件。
- 三语：zh-CN 文案 4327 → 4328，zh-TW / en-US 同步。
- 验证：`pnpm verify` 全绿；`e2e_batch22` 7/7（gzip 探测经 Web 回退 + 模拟 `window.fetch`）、`e2e_p2c` 4/4（天气 / 北京时间取消语义）、`e2e_batch24` 11/11、`e2e_batch25` 11/11；先以 `workflow_dispatch` 在 main 上跑通 Desktop Build（51606608115）确认 Rust 依赖可编译并取回 `Cargo.lock`，随后发布 v0.18.0 触发 CI / Deploy Web / Desktop Build 全量验证。
- 设计取舍：没有自建 axum 本地 HTTP 服务（不开放 localhost 端口、无 token / CORS / DNS rebinding 面），直接采用 Tauri 官方 HTTP 插件经 IPC 调 Rust 侧 reqwest，权限由 capabilities 的 URL scope 约束；后续本地文件、SQLite 文章库与采集发布同样走 Tauri 插件 / command，不额外起端口。

## [0.17.1] - 2026-12-24

### 审计修复：第十七轮（批次 25 代码二轮审计）

- `text-tools/html-table.ts`：分隔符自动识别只看首行是否「包含」逗号 / 分号，首行带引号字段时误判（如 `"a,b";c` 分号分隔文件被当成逗号分隔、切出多余列）；改为先去掉双引号内的内容再判断。`parseDelimited` 的 `delimiter` 参数限定为单字符，多字符或空串回退自动识别。
- `RobotsTxtTool.vue`：Crawl-delay 原先把任意正数（如 `0.5`、`1.9`）都当作有效值，但 `buildRobotsTxt` 会向下取整并至少写 1，导致输入 `0.5` 静默输出 `Crawl-delay: 1`，与页面提示「应为大于 0 的整数，当前值不会写入结果」不符；改为仅接受 ≥ 1 的整数，小数按提示警告且不写入结果。
- `life-tools/ratio-fraction.ts`：`fractionToDecimal` 传入 `NaN` / `Infinity` 精度时回退为默认 8 位；`parseRatio` 与 `decimalToFraction` 兼容全角数字与全角小数点（如 `２：３`、`０.５`）。
- `life-tools/stat-calc.ts`：`parseNumberList` 兼容全角数字（如 `１２，１５；３．５`），避免中文输入法下整段数字被判为无效。
- `text-tools/usd-words.ts`：`parseAmount` 接受省略整数位或小数位的常见写法（`.5`、`1.`），此前一律报「金额格式无效」；单独一个 `.` 仍报错。
- `RsaCryptTool.vue`：解密结果原以 `v-if="decryptOut"` 判断，原文为空字符串时误显示「解密成功后在此显示原文」提示；改为记录解密是否完成（`decryptDone`），空结果时显示新增提示「（原文为空字符串）」（三语同步，zh-CN 文案 4326 → 4327）。
- 测试：`batch25.test.ts` 补充引号内分隔符、单字符分隔符、`.5` / `1.`、全角数字、非有限精度等断言；全仓 558 用例 / 78 文件保持全绿。

## [0.17.0] - 2026-12-24

### 审计修复：第十五轮（批次 24 代码）与第十六轮（批次 25 代码）

**第十五轮 · 批次 24**

- `text-tools/sensitive.ts`：`findSensitiveHits` 原来先把整段文本 `toLowerCase()` 再按小写长度推进下标，遇到小写后码元长度变化的字符（如土耳其语 `İ` → `i̇`）会下标错位、命中区间切错原文；改为按原词长度截取原文再比较小写，并补回归测试。
- `TextBatchTool.vue`：起始序号清空时 `Number("")` 得到 0 而非默认值 1；改为空值传 `undefined` 走默认从 1 开始；模板为空时不再执行生成，避免显示「超出上限」之类的误导错误。

**第十六轮 · 批次 25**

- `text-tools/usd-words.ts`：`integerToWords` 对 `NaN` / `Infinity` 会抛 `RangeError`、对 `-0.5` 会返回 `ZERO`，改为统一抛 `amount`；`parseAmount` 把前导零计入 15 位上限（`0000000000000001` 被误判为超限），先去前导零再校验。
- `text-tools/html-table.ts`：`buildHtmlTable` 用展开参数逐行压入输出行，大 CSV（如 20 万行）会因参数过多栈溢出；改为循环 push 并补 20 万行用例。
- `life-tools/ratio-fraction.ts`：`simplifyFraction` 只校验 `Number.isInteger`（允许超过 2^53 的不安全整数）、`fractionToDecimal` 在数值 ≥ 1e21 时 `toFixed` 返回指数形式、`splitByRatio` 未拦截超出安全整数的合计分值；统一改为 `Number.isSafeInteger` / 范围校验并抛 `fraction` / `total`。
- `file-tools/rsa.ts`：`generateRsaKeyPair` 运行时未校验模数位数，传入 1024 等非法值会交给 WebCrypto；增加 2048 / 3072 / 4096 白名单校验，否则抛 `bits`。
- `UsdWordsTool.vue`：清空金额时不再显示「金额无效」，改为空状态提示；`RatioFractionTool.vue` 分子分母改用 `Number.isSafeInteger` 校验。
- `RobotsTxtTool.vue`：Crawl-delay 与 Sitemap 原用 `hy-form-row`（`align-items: flex-end`）导致 Crawl-delay 掉到 Sitemap 左下角，改用两列网格 `form-row-2`。

### 新增：批次 25 · 补全的 10 个工具

补齐 10 个可纯本地实现的缺失项（均按公开功能描述用 TypeScript + Vue 独立实现）：**工具 325 → 335**（文本处理 41 → 43，文件与开发 91 → 92，生活计算 140 → 143，传统文化 8 → 11，SEO 与运营 5 → 6），zh-CN 文案 4109 → 4326，单元测试 540 → 558（73 → 78 个文件）。

- **robots.txt 生成**（`robots-txt`）：可视化填写 User-agent、Allow / Disallow（每行一条，自动补前导 `/`，忽略空行与 `#` 注释）、Crawl-delay（仅接受正整数，非法值提示且不输出）、Sitemap（仅保留 `http(s)` 完整网址，非法地址提示已忽略）；内置 WordPress 推荐 / 允许全部抓取 / 禁止全部抓取三个预设，实时输出，可复制或下载 `robots.txt`。
- **HTML 表格生成**（`html-table`）：粘贴 CSV / TSV / 分号分隔文本，自动识别分隔符，支持双引号转义与引号内换行；提供首行表头、单元格换行转 `<br>`、caption 与 class 选项，所有单元格与属性均经 HTML 转义（脚本标签不会执行），各行列数不一致时按最多列补空；实时预览、代码输出与 HTML 下载。
- **美元金额大写**（`usd-words`）：美元金额转支票英文大写，同时给出单词写法（`… DOLLARS AND FORTY-FIVE CENTS`）与分数写法（`… AND 45/100 DOLLARS`）；`BigInt` 解析避免浮点误差，支持 `$`、千分位逗号、超过两位小数四舍五入并按需进位到美元，处理 DOLLAR / DOLLARS 与 CENT / CENTS 单复数，上限 999,999,999,999,999.99。
- **生肖配对**（`zodiac-match`）：查询两个生肖之间的六合、三合、六冲、六害、相刑关系并给出说明，选项附带 1970–2026 中的参考年份，下方为五类关系完整速查表；附民俗娱乐参考声明与农历年近似说明。
- **中国历史朝代顺序表**（`dynasties`）：26 条朝代与并立政权（夏至中华人民共和国，含春秋战国、三国、南北朝、五代十国、辽西夏金等）的起止年份（公元前带「前」、约数标注）、都城、今地与开国君主，支持按朝代名 / 都城 / 今地 / 君主搜索。
- **少数民族分布表**（`ethnic-groups`）：55 个少数民族的主要分布地区（省级行政区），按民族名或地区搜索过滤。
- **运动热量消耗计算**（`exercise-calorie`）：39 种常见运动（有氧、球类、力量、水上、舒缓 5 类）的 MET 值，按 `MET × 3.5 × 体重 ÷ 200 × 分钟` 估算消耗并折算米饭克数，支持中英文搜索与分类筛选，体重 10–400 kg、时长 1–1440 分钟校验。
- **比例与分数计算**（`ratio-fraction`）：比例分配用最大余数法取整到分，各份合计精确等于总额；比例解析支持中英文冒号、逗号、顿号与空格；另有分数化简、分数转小数（最多 12 位、去尾零）与有限小数转最简分数（最多 10 位小数，拒绝循环小数）。
- **统计计算器**（`stat-calc`）：一列数字（空白、逗号、中文逗号、分号分隔）的总和、平均数、中位数、下 / 上四分位数、极差、样本方差与标准差，无法识别的片段单独列出并忽略。
- **RSA 加解密**（`rsa-crypt`）：浏览器 WebCrypto 生成 2048 / 3072 / 4096 位 RSA-OAEP（SHA-256）密钥对并导出 SPKI 公钥 / PKCS#8 私钥 PEM；公钥加密输出 Base64 密文、私钥解密还原 UTF-8 文本，实时显示明文字节与单次上限（190 / 318 / 446 字节），可一键把密文填入解密框。

未实现项：典籍 / 古诗 / 词典 / 歇后语等大文本内容库，装修与装修预算类计算器，推送与图床 / 网站缩略图（需第三方接口或外部服务），爬虫模拟抓取 / 网页头部信息 / 定时刷新（受浏览器跨域限制），OCR、录音、截屏，在线翻译、热榜、快递查询，以及心理量表与娱乐类（谜语、脑筋急转弯、读心术等）。

### 工程与验证

- 模块：`seo-tools` 新增 `robots-txt.ts`；`text-tools` 新增 `html-table.ts`、`usd-words.ts`；`culture-tools` 新增 `zodiac-match.ts`、`dynasties.ts`、`ethnic-groups.ts`；`life-tools` 新增 `exercise-calorie.ts`、`ratio-fraction.ts`、`stat-calc.ts`；`file-tools` 新增 `rsa.ts`（导出名 `rsaDerToPem` / `rsaPemToDer` 避免与证书模块重名）。
- 组件：新增 `RobotsTxtTool`、`HtmlTableTool`、`UsdWordsTool`、`ZodiacMatchTool`、`DynastiesTool`、`EthnicGroupsTool`、`ExerciseCalorieTool`、`RatioFractionTool`、`StatCalcTool`、`RsaCryptTool`。
- 三语：新增 zh-CN 文案 217 条，zh-TW 由简繁映射与术语表生成、en-US 同步，`pnpm check:i18n` 通过（4326 条 / 335 工具）。
- 测试：新增 `batch25.test.ts`（seo / text / culture / life / file 各一份，共 18 个用例），全仓 540 → 558 用例 / 73 → 78 文件；`pnpm verify` 全绿。
- E2E：新增 `.work/e2e_batch25.mjs` **11/11 通过**（含 robots 预设与 Sitemap 过滤、HTML 表格 XSS 转义、RSA 真生成密钥并往返加解密）；`e2e_batch24.mjs` 回归通过。
- 版本号同步为 0.17.0。

## [0.16.0] - 2026-12-24

### 新增：批次 24 · 补全的另外 10 个工具

把「可纯本地实现但上一批未选入」的 10 个功能补齐（均按公开功能描述用 TypeScript + Vue 独立实现）：**工具 315 → 325**（文本处理 38 → 41，文件与开发 87 → 91，生活计算 137 → 140），zh-CN 文案 3884 → 4109，单元测试 524 → 540（70 → 73 个文件）。

- **鼠标测试**（`mouse-test`）：测试区实时高亮左键 / 中键 / 右键 / 后退 / 前进侧键（屏蔽右键菜单），统计滚轮上下次数与 deltaY、左键双击间隔（毫秒取整）、移动次数 / 距离 / 最大与平均速度，并提供 5 秒 CPS 点击测速与「重置全部」。
- **屏幕测试**（`screen-test`）：纯红 / 绿 / 蓝 / 白 / 黑、灰阶渐变、棋盘格、网格线、十字线 9 种图案；点击缩略图进入全屏（`requestFullscreen` 失败时退化为页面覆盖层），← / → / 空格 / 点击切换，Esc 或按钮退出。
- **剪贴板查看器**（`clipboard-view`）：用 `navigator.clipboard.read` 读取纯文本或 PNG 图片（降级 `readText`），显示字符 / 行数 / UTF-8 字节与图片尺寸；页面内 Ctrl+V 监听粘贴事件，会话内保留最近 20 条记录，可复制文本、清空历史并处理权限拒绝。
- **Windows 快捷键大全**（`win-shortcuts`）：79 条 Windows 10 / 11 快捷键，分系统、窗口与桌面、文件资源管理器、截图与录屏、浏览器、通用编辑、终端 7 类；键帽样式展示按键组合，支持中文名 / 英文名 / 按键组合（如 `win+e`）搜索与分类筛选，中英文界面分别以对应语言为主、另一种为副。
- **食物热量查询**（`food-calorie`）：129 种常见食物（主食、肉蛋、水产、蔬菜、水果、奶豆、坚果零食、饮品、快餐菜肴）每 100 克的热量、蛋白质、脂肪与碳水化合物，默认填入常见份量克数，输入实际克数实时换算并校验 1–10000 克。
- **垃圾分类查询**（`garbage-sort`）：119 种常见物品按可回收物 / 有害垃圾 / 厨余垃圾（湿垃圾）/ 其他垃圾（干垃圾）四分类整理，易混物品带投放提示（如纽扣电池与普通干电池、大骨头、纸巾、牛奶盒），支持搜索、分类筛选与随机抽取。
- **口算练习与乘法口诀**（`math-practice`）：加法、减法（上限 10 / 20 / 50 / 100）、表内乘法与除法（2–9）出题，题量 10 / 20 / 30，逐题输入或回车确认，自动判分并列出错题；另有九九乘法表（下三角 45 条）分页。
- **文本批量生成**（`text-batch`）：模板 + 变量列表（`名称=值1,值2`，支持中英文逗号、`#` 注释、去重）+ 内置 `序号`（可设起始值与补零位数），占位符同时支持 `{name}` 与全角 `｛name｝`；笛卡尔积上限 5000 条，解析错误行与未定义变量分别提示，可复制或下载 TXT。
- **敏感词检测**（`sensitive-words`）：内置 69 个广告法极限词、虚假承诺、医疗功效与引流导语示例，可关闭或追加自定义词；最早位置最长优先、互不重叠匹配（英文不区分大小写），高亮预览、按分类与按词统计出现次数。
- **汉字标注拼音**（`pinyin-ruby`）：基于 pinyin-pro 逐字标注，保留「重庆」「银行」等多音字词语读音，支持声调符号 / 数字声调 / 无声调，实时 ruby 预览与可复制、已转义的 Ruby HTML；非汉字字符原样保留。

至此可纯本地实现的缺失项已补全；仍未实现的只剩视频 / 音频处理、OCR / 验证码 / 条码识别、DICOM、录屏、局域网互传、安卓投屏、大模型对话、M3U8 播放器、优惠券聚合、第三方 QQ 接口与 17 个网页小游戏。

### 工程与验证

- 模块：`file-tools` 新增 `mouse.ts`、`screen-test.ts`、`clipboard.ts`、`win-shortcuts.ts`；`life-tools` 新增 `food.ts`、`garbage.ts`、`math-practice.ts`；`text-tools` 新增 `batch-text.ts`、`sensitive.ts`、`pinyin-ruby.ts`。
- 组件：新增 `MouseTestTool`、`ScreenTestTool`、`ClipboardViewTool`、`WinShortcutsTool`、`FoodCalorieTool`、`GarbageSortTool`、`MathPracticeTool`、`TextBatchTool`、`SensitiveWordsTool`、`PinyinRubyTool`。
- 三语：新增 zh-CN 文案 225 条，zh-TW 由简繁映射与术语表生成、en-US 同步，`pnpm check:i18n` 通过（4109 条 / 325 工具）。
- 测试：新增 `batch24.test.ts`（file / life / text 各一份，共 16 个用例），全仓 524 → 540 用例 / 70 → 73 文件；`pnpm verify` 全绿。
- E2E：新增 `.work/e2e_batch24.mjs` **11/11 通过**（含虚拟剪贴板、粘贴事件、CPS 测速、口算自动作答与乘法表校验）；`e2e_batch23.mjs` 回归 **12/12 通过**。
- 版本号同步为 0.16.0。

## [0.15.0] - 2026-12-24

### 修复：全仓审计（第十四轮 · 批次 22 新增代码复核）

- `dev-tools/fingerprint`：`combineFingerprint` 用固定分隔符 `\u241f` 直接拼接，单个特征值若包含该分隔符就会与多段值得到相同摘要 → 改为长度前缀编码（`长度:值` 用 `|` 连接），并补两项碰撞断言。
- `dev-tools/partition`：只校验 `0 < gb`，小于 1 的小数会让 FAT32 经验公式算出负数（如 0.001 GB 得到 −2 MB），非整数容量也不符合「整数分区」语义 → 限定 1–10485760 的整数；界面改为 `min=1 step=1 inputmode=numeric` 并校验 `Number.isInteger`，三语错误提示同步为「1 到 10485760 之间的整数容量」。
- `dev-tools/gzip-check`：`Content-Length` 超出安全整数时 `Number()` 得到不精确值或 `Infinity` 仍被显示为长度 → 用 `Number.isSafeInteger` 校验，不合法返回 null；重复的 `Content-Encoding`（如 `gzip, GZIP`）未去重 → 归一化后按首次出现去重。
- `dev-tools/ua-generator`：Edge 的 UA 把 Chrome 令牌也写成完整版本号，与真实 Edge（Chrome 为主版本 `.0.0.0`）不符，Android Edge 后缀也误用桌面端的 `Edg/` → Windows / macOS 改为 `Chrome/主版本.0.0.0 … Edg/版本`，Android 改为 `… Chrome/主版本.0.0.0 Mobile Safari/537.36 EdgA/版本`。
- `GzipCheckTool`：`res.body.cancel()` 返回的 Promise 未接住（可能产生未处理拒绝），组件卸载时也未中止进行中的探测 → 改为 `.catch(() => undefined)`，`onBeforeUnmount` 递增序号并中止当前 `AbortController`。
- `FingerprintTool`：`OfflineAudioContext.startRendering()` 在无音频设备或受限环境可能永不 resolve，导致一直停在「正在采集」；异步采集也缺少过期与卸载保护 → 音频维度 3 秒超时放弃，采集按自增序号丢弃过期结果，卸载时作废进行中的采集。
- 回归：批次 22 的 E2E 断言同步更新（分区分区整数校验、首页卡片数下限），**7/7 通过**；全仓 `pnpm verify` 全绿。

### 新增：批次 23 · 补全的 10 个工具

补齐 10 个实用且可纯本地实现的工具（均按公开功能描述用 TypeScript + Vue 独立实现）：**工具 305 → 315**（图片处理 34 → 38，文件与开发 85 → 87，生活计算 133 → 137），zh-CN 文案 3640 → 3884，单元测试 505 → 524（67 → 70 个文件）。

- **PNG 信息查看与编辑**（`png-info`）：解析签名、IHDR、PLTE、pHYs（换算 DPI）、gAMA、tIME、acTL、iCCP 与 tEXt / iTXt / zTXt 文本块并逐块校验 CRC；`关键字=内容` 编辑后导出新 PNG，中文写入 iTXt（UTF-8），其余数据块（含像素数据）按原字节保留。
- **GIF 拆帧**（`gif-split`）：GIF87a / GIF89a 解析、LZW 变长码解码、调色板与透明索引、隔行扫描、NETSCAPE 循环次数，按处置方式（保留 / 清除背景 / 还原上一帧）逐帧合成到完整画布；每帧导出透明 PNG，可打包 ZIP 一次下载（ZIP 复用 file-tools 的 STORE 写入器）；限制 200 帧 / 3000 万像素防内存滥用。
- **像素头像生成**（`pixel-avatar`）：种子文字经 FNV-1a 32 位哈希与 mulberry32 生成左右对称 / 四向对称 / 不对称的 5–11 格像素矩阵，内置 12 种前景色与 5 种浅色背景，可自定义颜色，输出 128–1024 px PNG 与 SVG。
- **SVG 在线预览**（`svg-view`）：粘贴或上传 SVG 实时预览（以 `<img>` 加载，不执行脚本），解析 width / height / viewBox（支持仅一边尺寸按比例推导，百分比回退 viewBox，缺省 300×150），按 1× / 2× / 3× 导出 PNG（上限 8192 px）。
- **目录树生成**（`directory-tree`）：多行路径（`/` 或 `\` 分隔、行尾 `/` 表示空目录、`#` 注释）构建目录树，目录在前、同级按字符编码排序；输出制表符（`├──` / `└──`）或 ASCII 线条的树形文本，以及 Markdown 嵌套列表；冲突路径计入忽略数，上限 20000 个节点。
- **SSE 调试与解析**（`sse`）：按 WHATWG 规范的增量解析器（多行 `data` 换行合并、`event` 缺省 message、`id` 沿用、`retry` 仅数字、注释行、空行派发、末尾残留不派发）；支持粘贴解析，也支持用 `fetch` 流式连接 SSE 地址实时显示事件（可断开，最多保留 200 条）。
- **化学元素周期表**（`periodic-table`）：118 种元素（序号、符号、中英文名、相对原子质量、类别、周期、族），18 列主表 + 镧系 / 锕系独立两行，10 类配色图例与分类筛选，支持中文名、英文名、符号、序号搜索，点击查看详情。
- **世界各国首都查询**（`world-capitals`）：本地整理约 190 个国家和地区的首都、中英文名、ISO 两位代码与大洲，支持中英文搜索、大洲筛选与两位地区缩写标识。
- **英语音标表**（`ipa-chart`）：48 个 DJ 音标（20 个元音：12 单元音 + 8 双元音；28 个辅音：爆破 6、摩擦 9、破擦 6、鼻音 3、边音 1、近音 3），每项带例词与中文释义，点击卡片用浏览器语音合成朗读例词，可按元音 / 辅音筛选。
- **色盲色弱测试**（`color-blind`）：5×7 点阵数字 + 抖动网格圆点生成 6 张类石原氏色觉检查图（6 组亮度相近的红绿 / 黄蓝调色板、5% 与 2% 噪点），逐题输入或跳过，给出得分、评语与逐题对照；注明仅供自测、不能替代医学诊断。

未实现的功能与原因：视频 / 音频处理 14 项（需 FFmpeg 或重编码）、OCR / 验证码识别 / 条码识别 / DICOM（需模型或专业解析器）、录屏 / 局域网传输 / 安卓投屏 / 大模型对话 / FFmpeg 在线 / M3U8 播放器（需原生能力、外部服务或大体积依赖）、优惠券聚合、QQ 群 / QQ 头像等第三方接口类，以及游戏娱乐 17 项（数独、2048、贪吃蛇、扫雷等网页小游戏，不属于工具属性）。

### 工程与验证

- 模块：`image-tools` 新增 `png-meta.ts`、`gif.ts`、`pixel-avatar.ts`、`svg-view.ts`；`file-tools` 新增 `directory-tree.ts`、`sse.ts`；`life-tools` 新增 `periodic-table.ts`、`world-capitals.ts`、`ipa.ts`、`color-blind.ts`。
- 组件：新增 `PngInfoTool`、`GifSplitTool`、`PixelAvatarTool`、`SvgViewTool`、`DirectoryTreeTool`、`SseTool`、`PeriodicTableTool`、`WorldCapitalsTool`、`IpaChartTool`、`ColorBlindTool` 共 10 个。
- 三语：新增 zh-CN 文案 244 条，zh-TW 由简繁映射与术语表生成、en-US 同步，`pnpm check:i18n` 通过（3884 条 / 315 工具）。
- 测试：新增 `image-tools/batch23.test.ts`、`file-tools/batch23.test.ts`、`life-tools/batch23.test.ts`（19 个用例），全仓 505 → 524 用例 / 67 → 70 文件；`pnpm verify` 全绿。
- E2E：新增 `.work/e2e_batch23.mjs` **12/12 通过**（首页 315 卡片 + 10 个工具的上传 / 交互 / 错误分支，含 SSE 模拟流式读取与断开）；批次 22 的 `e2e_batch22.mjs` 回归 **7/7 通过**。
- 版本号同步为 0.15.0。

## [0.14.0] - 2026-12-24

### 新增：批次 22 · 补全的 4 个工具

补齐 4 个缺失工具（均按公开功能描述用 TypeScript + Vue 独立实现）：**工具 301 → 305**（文件与开发 81 → 85），zh-CN 文案 3549 → 3640，单元测试 498 → 505。

- **gzip 压缩检测**（`gzip-check`）：解析粘贴的 HTTP 响应头（状态行、Content-Encoding、Vary、Content-Length、Transfer-Encoding 等，识别 gzip / x-gzip / br / deflate / zstd），另提供 URL 探测（8 秒超时；跨域读不到 Content-Encoding 时给出明确说明）。
- **浏览器指纹检测**（`fingerprint`）：本机采集 UA / 平台 / 语言 / 时区 / 屏幕 / 核心数 / 内存 / 触控 / Cookie / 电池 / WebGL 信息，计算 Canvas、WebGL、音频、字体哈希与 64 位 FNV-1a 综合指纹，不请求外部 IP、不上传数据。
- **UserAgent 生成**（`ua-generator`）：8 种平台（Windows 10/11、8.1、7、macOS、Android、iOS）× Chrome / Edge / Firefox / Safari 受支持组合，支持版本选择与随机生成。
- **硬盘整数分区**（`partition`）：NTFS 按 255 磁头 × 63 扇区 × 512 字节柱面对齐、FAT32 按 (G−1)×4 + 1024×G 经验公式，给出 1–10485760 GB 整数分区的 MB 数与柱面数，并提示 C 盘隐藏分区。

### 工程与验证

- 模块：`dev-tools` 新增 `gzip-check.ts`、`fingerprint.ts`、`ua-generator.ts`、`partition.ts`。
- 测试：新增 `dev-tools/batch22.test.ts`（7 个用例），全仓 498 → 505 用例 / 67 文件；`pnpm verify` 全绿（i18n 3640 条 / 305 工具）。
- E2E：新增 `.work/e2e_batch22.mjs` **7/7 通过**（gzip 响应头与 URL 探测、指纹哈希与刷新、UA 多平台 / 随机、分区数值与校验）。
- 版本号 16 处同步为 0.14.0。

## [0.13.0] - 2026-12-24

### 新增：批次 21 · 站长与开发工具（10 个）

按前期整理的功能需求清单独立实现 10 个站长 / 参考手册类工具：**工具 291 → 301**（文件与开发 71 → 81），zh-CN 文案 3389 → 3549，单元测试 482 → 498。

- **.htaccess 转 Nginx**（`htaccess-nginx`）：RewriteRule（R / L / NC / F / G 等标记）、Redirect、ErrorDocument、DirectoryIndex、Options -Indexes、AddDefaultCharset 转 Nginx 片段；RewriteCond、Header 等列出逐行警告。
- **WebSocket 测试**（`websocket-test`）：ws / wss 连接、发送消息、收发与系统日志（最多 200 条），校验空值 / 非法地址 / 非 ws 协议，卸载时关闭连接。
- **键盘按键测试**（`keyboard-test`）：实时显示 key / code / keyCode / 修饰键、当前按住按键与最近 30 条按键历史；不拦截 Ctrl / Cmd / Alt 组合。
- **Android 按键码**（`android-keycode`）：141 条 KeyEvent 按键码对照表，支持数字码与名称模糊搜索。
- **迅雷 / 旋风链接加解密**（`thunder-url`）：thunder://（AA…ZZ Base64）与 qqdl:// 编解码，UTF-8，自动识别协议。
- **DES / 3DES / RC4 加解密**（`sym-cipher`）：DES / 3DES（ECB / CBC，PKCS#7 填充）、RC4 流加密；密钥与 IV 支持文本 / 十六进制、结果支持 Base64 / 十六进制；已用 FIPS DES 与 RC4 标准测试向量校验。
- **JSON 与 GET 参数互转**（`json-query`）：JSON → 方括号查询串（数组下标、对象方括号路径）；查询串 → JSON 支持 a[]=1 追加与 a[0]=1 下标；非法 JSON 与根类型错误提示。
- **PHP 代码格式化**（`php-format`）：轻量 tokenizer 保留字符串与注释，按大括号缩进、控制结构空格、二元运算符与分号换行整理；不处理 heredoc。
- **HTTP 参考手册**（`http-ref`）：47 个状态码、9 个请求方法（含安全 / 幂等标记）、22 个常见请求头、23 个常用端口，支持搜索与三语说明（繁体由简繁映射生成）。
- **桌面快捷方式生成**（`shortcut`）：生成 Windows .url（InternetShortcut）文件，可选图标地址，只允许 http / https / ftp，自动清洗下载文件名。

### 工程与验证

- 模块：`dev-tools` 新增 `htaccess.ts`、`ws-url.ts`、`android-keycode.ts`、`php-format.ts`、`http-ref.ts`；`file-tools` 新增 `thunder.ts`、`sym-cipher.ts`、`query.ts`、`shortcut.ts`。
- 测试：`dev-tools` / `file-tools` 各新增 `batch21.test.ts`（共 16 个用例），全仓 482 → 498 用例 / 66 文件；`pnpm verify` 全绿（i18n 3549 条 / 301 工具）。
- E2E：新增无头 Chrome 脚本 `.work/e2e_batch21.mjs` **15/15 通过**，覆盖 10 个工具主流程与错误分支（含伪造 WebSocket 握手收发、键盘事件、DES / RC4 标准向量与解密回环）。
- 文档：README 当前状态 / 工具表 / 测试数 / 文案数；`docs/i18n.md`；版本号 16 处同步为 0.13.0。

本项目遵循语义化版本（SemVer）。每个版本记录用户可见的变化。

## [Unreleased]

### 修复：全仓审计（第十三轮 · 批次 20 新增代码复核）

- `text-tools/autoformat`：代码围栏结束行未校验长度，4 个反引号开启的围栏会被内部 3 个反引号提前关闭 → 结束围栏需同字符且长度不少于开启行；Markdown 表格行与水平线不再被当作普通段落合并缩进；全角标点后紧跟中文时的多余空格被清理。
- `text-tools/html-markdown`：`javascript:` 链接只做了大小写敏感前缀判断，`JavaScript:`、含控制字符的 `java\tscript:`、`data:` 与 `img src` 均未过滤 → 统一 `safeUrl` 清洗（`data:` 仅放行 img 的位图 base64），链接目标含空格 / 括号时用尖括号包裹，alt 中的方括号转义；`parseAttrs` 改用 `hasOwnProperty` 判断，避免原型属性名被丢弃；`body` 递归查找，整页 HTML 也能定位正文。
- `text-tools/effects`：`toVertical` 用 `Math.max(...columns)` 求高度，长文本 + 列宽 1（约 15 万列）触发 `Maximum call stack size exceeded` → 改为循环求最大值。
- `file-tools/compress`：解压超过 4 MB 时 `reader.cancel()` 若抛错会把 `tooLarge` 覆盖为 `invalid` → 忽略取消失败后再抛出；Base64URL 解码忽略空白（支持换行粘贴）。
- `seo-tools/meta-audit`：属性值含 `>`（如 `content="1 > 0"`）时整条 meta / img / a / link 被正则截断 → 新增引号感知的 `tagSources`；统计前剥离注释与 `script` / `style` / `noscript` / `template`，脚本里的伪标签不再计入；`decodeEntities` 与 `parseAttributes` 改用 `hasOwnProperty`（`&constructor;` 不再变成函数源码）；JSON-LD 识别支持 `type` 带参数与属性顺序变化；`hostOf` 支持协议相对 URL 并统一小写比较。
- `seo-tools/keyword-density`：长词覆盖短词的过滤为 O(候选数²) 的 `includes` 两两比较，高频长文会明显卡顿 → 预先把长词子串登记为最高覆盖频次，降为线性。
- `dev-tools/json-model`：Go 结构体 json 标签未转义字段名中的引号 / 反斜杠（生成非法代码），含反引号时改用双引号字符串标签；C# 属性名与类名同名会触发 CS0542 → 追加 `Value`；C# / Java 的可选基本类型分别生成为 `int?` / `Integer` 等可空类型。
- `dev-tools/regex-code`：JS 正则字面量中的换行与 U+2028 / U+2029 生成非法代码 → 转义为 `\n` / `\r` / `\u2028` / `\u2029`；Python 原始字符串不能跨行或落在 `"` 上（含单双引号、换行时回退 JSON 字符串或改用单引号原始串）；Go 原始字符串不能含反引号且回车会被丢弃，改用双引号字符串。
- 组件：`TextEffectsTool` 清空列数输入时 `Number("")` 变 0（每列 1 字）→ 回退默认 12；`StringCompressTool` 解压模式示例在异步压缩完成前切换模式会写入错误内容 → 完成后校验模式；`RunCodeTool` 单条控制台日志超过 4000 字符时截断，避免超长日志撑爆页面。
- 测试：批次 20 测试新增 7 个用例（全仓 475 → 482），覆盖围栏长度 / 表格保留、超长竖排栈溢出、URL 清洗与尖括号包裹、解压超限、属性内 `>` 与脚本块剥离、短词高频保留、可选类型 / Go 标签转义、跨行正则字面量。

## [0.12.0] - 2026-12-24

### 新增：批次 20 · 独立实现的 10 个工具

用 TypeScript + Vue 独立实现 10 个补齐短板的工具：**工具 281 → 291**（文本 35 → 38、文件与开发 67 → 71、SEO 与运营 3 → 5、自媒体创作 1 → 2），zh-CN 文案 3203 → 3389，单元测试 449 → 475。

- **文章自动排版**（自媒体，`article-format`）：合并段落内软换行、段首缩进两个全角空格、段间空行、中英文 / 数字之间补空格、中文标点规范（英文标点转全角）；代码围栏与 `#` / `>` / `-` 开头的行只做标点与间距整理，不缩进、不合并。
- **关键词密度检测**（SEO，`keyword-density`）：目标关键词出现次数与密度（次数 × 词长 ÷ 去空白总字数）；中文 2–4 字滑窗 + 英文单词高频词，过滤停用词与被更长同频词覆盖的短词。
- **Meta 标签优化分析**（SEO，`meta-audit`）：解析 HTML 源码检查 title / description / H1 / canonical / viewport / charset / lang / Open Graph / Twitter Card / 图片 alt / JSON-LD 共 11 项，逐项给通过 / 建议 / 缺失与 0–100 分评分，并统计图片、缺 alt、链接与外链数。
- **JSON 转实体类**（文件与开发，`json-entity`）：C# / Java / Go；数组合并多个对象的字段、缺失键标为可选、区分整数与浮点，生成属性声明 / getter-setter / struct 的 json 标签。
- **正则生成代码**（文件与开发，`regex-code`）：JavaScript / Python / PHP / Java / Go 代码片段，处理斜杠分隔符与引号转义、flags 合法性校验，并提示 Go RE2 不支持环视与反向引用。
- **XPath / CSS 选择器测试**（文件与开发，`xpath`）：在浏览器 DOMParser 文档上求值，支持元素、属性、文本与 XPath 函数返回值；6 个预设、CSS 选择器模式、最多 200 条结果。
- **HTML / Markdown 互转**（文本处理，`html-markdown`）：HTML → Markdown 支持标题、段落、粗斜体、链接、图片、嵌套列表、引用、表格、代码块与实体解码，跳过脚本 / 样式；Markdown → HTML 复用安全渲染（链接仅放行 http、https、mailto 与锚点）。
- **在线运行代码**（文件与开发，`run-code`）：HTML / CSS / JavaScript 在无同源权限的 sandbox iframe 内执行，注入 console 拦截并通过 postMessage 回传日志、错误与未处理拒绝；支持重新运行与停止重置。
- **字符串压缩与解压**（文本处理，`string-compress`）：内置 deflate-raw + Base64URL（无填充），解压结果 4 MB 上限与流式截断，展示压缩前后字符数。
- **文字特效与竖排**（文本处理，`text-effects`）：13 种 Unicode 样式（粗体、斜体、粗斜体、手写体、粗手写体、哥特体、黑板粗体、等宽、圈号、括号数字、删除线、下划线、斜线）、倒序、上下翻转、CSS 竖排预览与从右到左的纯文本竖排矩阵。

### 工程与验证

- 模块：`text-tools` 新增 `autoformat.ts`、`effects.ts`、`html-markdown.ts`；`seo-tools` 新增 `keyword-density.ts`、`meta-audit.ts`；`dev-tools` 新增 `json-model.ts`、`regex-code.ts`；`file-tools` 新增 `compress.ts`。
- 测试：`text-tools` / `seo-tools` / `dev-tools` / `file-tools` 各新增 `batch20.test.ts`（共 26 个用例），全仓 449 → 475 用例 / 64 文件；`pnpm verify` 全绿（i18n 3389 条 / 291 工具）。
- E2E：新增无头 Chrome 脚本 `.work/e2e_batch20.mjs` **28/28 通过**，覆盖 10 个工具的主流程与错误分支（含 run-code 的 iframe 回传、XPath 预设与 CSS 模式、压缩往返）；回归 batch18（12/13）与 batch19（32/34），失败项为历史脚本写死的首页卡片数与自媒体分类卡片数。
- 文档：README 当前状态 / 工具表 / 测试数 / 文案数；`docs/i18n.md`。

## [0.11.1] - 2026-12-24

### 修复：网络纯函数与样式兼容性补丁

- `net-tools/ip-info`：`classifyIp` 此前只对 IPv6 做字符集与 `::` 结构粗校验，`1:2:3:4:5:6:7:8:9`、`1:2:3::4:5:6:7:8`、`::ffff:192.168.1.999` 等会被判为 IPv6 → 新增 `isIpv6Literal`（严格校验 8 组 / `::` 至少省略 1 组 / 仅末尾允许内嵌 IPv4 / 每段 1–4 位十六进制）并导出，`classifyIp` 复用同一 IPv4 / IPv6 校验。
- `ui/styles.css`（1,304 行全量逐行复核）：22 个 CSS 变量全部有定义且全部被使用、括号平衡、无 `!important`；`.hy-header` 在 `color-mix(...)` 之前增加 `background: var(--hy-bg)` 回退，不支持 `color-mix` 的旧 WebView 下标题栏不再变透明。
- 复核确认非缺陷：`text-tools/replaceText` 的零宽正则计数——`String.prototype.match(/g)` 的项数与 `String.prototype.replace` 回调次数在 `a*`、`(?=b)`、`^`、`$`、`x*`、`\b` 等场景逐一实测一致（如 `"ab"` 配 `a*` 均为 3 次），此前记录为「计数偏大」系误判；新增 4 条断言固化该行为。
- 测试文件复核：60 个文件 / 5,846 行，全部包含断言、无 `.skip`/`.only`/`.todo`、无 `it` 空断言，弱断言仅 2 处且语义合理（`rejects.toBeTruthy`、示例字段非空）；逐行审阅了全部 10 个 `audit.test.ts` 与 `batch19.test.ts`、`url-status.test.ts`。
- 测试：新增 `net-tools` 1 个用例（IPv6 结构 9 组正例 + 10 组反例）与 `text-tools` 1 个用例（零宽正则计数），全仓 447 → 449 用例 / 60 文件；`pnpm verify` 全绿（i18n 3203 条 / 281 工具）。
- 回归：无头 Chrome 重跑 `batch15`（19/20）、`batch18`（12/13），失败项均为历史脚本写死的首页卡片数，功能断言全部通过。

## [0.11.0] - 2026-12-24

首个完整公开发布（汇总批次 2 至批次 19 与十二轮全仓审计）：**281 个可用工具**、全部可用无规划中卡片、三语（zh-CN / zh-TW / en-US）、447 个单元测试 / 60 个文件、Web 静态部署与 Tauri 2 桌面壳；Windows 桌面端（exe / MSI / NSIS）由 Desktop Build 工作流在 v0.11.0 tag 构建通过（artifact `haoyang-toolbox-windows`，约 12 MB）。

### 修复：全仓审计（第十二轮 · P3 薄组件抽查第 2 批）

- `RandColorTool`：模板空态使用 `tools.randcolor.summary`，但三语工具文案缺少该键，页面初始直接显示原始 key → 补齐三语 `summary`（另补 `BloodTool` 防御分支引用的 `blood.invalid`），zh-CN 文案 3201 → 3203。
- `PaceTool`：配速输入框在「算配速」模式下已隐藏，脚本仍无条件 `parsePace(pace)`，此前在其他模式清空过配速输入后切回算配速会误报「请填写有效的距离、用时或配速」→ 仅在非算配速模式解析配速，与 `calcPace` 语义一致。
- 本轮逐行抽查 70 个中规模薄组件（格式转换、编码、文本、生活计算、干支节气、网络小工具等），其余 116 个更薄组件完成全量静态键校验；确认格式转换 / 编码 / 文本 / 计算组件均为「computed 调已审纯函数 + 本地化错误提示」模式，未再发现缺陷。
- 验证：`pnpm verify` 全绿（i18n 3203 条 / 281 工具、typecheck、447 用例 / 60 文件、Web 构建）；新增无头 Chrome E2E `.work/e2e_p3b.mjs` 4/4 通过（随机颜色初始提示本地化与生成、血型结果渲染、配速隐藏输入不再阻断算配速）。

### 修复：全仓审计（第十一轮 · P3 薄组件抽查）

- `WorkdayTool`：所选起始日期年份没有内置放假安排表（如 2027）时，面板回退显示最后有数据年份（2026）的放假与调休列表且不标注年份，容易被当成本年安排 → 不再回退，显示已有「该年份暂无内置放假安排表」提示。
- `AesTool`：加密 / 解密进行中点「清空」，在途任务完成后仍会把结果写回 → 加任务序号丢弃过期结果，清空时取消在途任务并复位 busy。
- `TypingTool`：打完整段后再输入，textarea 会多出字符而分数不变 → 完成后立即把输入框回写为已完成文本。
- `DateCalcTool`：「日期加减」的数量清空后按 0 天计算并返回同一日期 → 空值按无效输入提示。
- `file-tools/timestamp`：`parseLocalInputValue("2026-02-30T10:00")` 这类溢出日期被滚成 3 月 2 日 → 校验年月日时分秒与输入一致，非法返回 null；`merged.test.ts` 补 5 条断言（2 月 30 日 / 非闰年 2 月 29 日 / 13 月 / 24 时 / 闰年 2 月 29 日有效）。
- 抽查范围（33 个表单 / 展示组件，约 1,900 行脚本）：Almanac、Holiday、TaxFull、DateCalc、Shift、Timestamp、WifiQr、CronGen、Palette、JwtView、Insure、LunarConvert、Tqhk、Fuel、Reaction、Aes、TextReplace、Keycode、Yanglao、Otp、Kin、Workday、TxtPdf、Ics、Coord、Gjj、Svgph、Hmac、Typing、WorldClock、Stopwatch、Calc、JsonToTs、Password；其余确认无问题（含 2026 年时区文案 13/13 键齐全、计算器 ×÷ 映射、万年历切换与跨夜时辰判断、Tqhk 还清/缩短语义）。
- 测试：新增无头 Chrome E2E `e2e_p3a.mjs` 3 项全过（工作日 2027 空提示且 2026 正常、打字完成后拒绝多余字符、日期加减空数量提示无效）；全仓单测仍 447 个用例；`pnpm verify` 全绿。
- 回归：batch3 15/16、batch7 14/16、batch8 13/15、batch15 19/20 的功能检查全部通过（失败项仍为历史脚本写死的首页卡片数与依赖「今天」的日期断言）。

### 文档：全仓审计（第十轮 · P4 文档一致性与测试复核）

- `README.md`：工具表列名「规划中」改为「后续规划」，图片行移除过时的「图片转 PDF 等 PDF 系列（批次 4b-2）」备注（相关 PDF 工具早已上线）；目录结构更新为 `ci / deploy / desktop` 三个工作流；`culture-tools`、`net-tools`、`file-tools`、`seo-tools` 的包描述补齐当前能力（万年历 / 星座 / 三包 / 限行 / 成语、天气映射 / DoH / RDAP / 公共 DNS、ZIP 打包 / 改名规则 / X.509 / DOCX、URL 状态检测）。
- `docs/architecture.md`：CSP 段同步为放行 `connect-src` / `img-src https:` / `media-src blob:` 的新配置；工具链行改为三个工作流；错误处理描述更正（纯函数抛固定 code 的 `Error` 或返回结构化结果，组件负责本地化映射、不直接展示原始异常）；去掉「每个工具 1–3 KB gzip」的不实数字。
- `docs/licensing.md`：MIT 组件行补齐 `pdf-tools`、`life-tools`、`seo-tools` 等全部 9 个工具包；标题去掉过时的 `0.3.0-dev`。
- `CONTRIBUTING.md`：Node.js 要求由「≥ 20」更正为「≥ 22.12」（与 `.nvmrc`、`engines`、CI 一致），pnpm 写明固定 `11.2.2`；错误处理约定与架构文档对齐。
- `SECURITY.md`：「工具默认不发起任何网络请求」更正为：离线工具不请求，联网工具仅在用户触发时直连公开接口并有页面说明。
- 一致性核对：README 表格分类数字 35 / 34 / 67 / 133 / 8 / 3 / 1 与 catalog 实际计数一致，每行工具名个数与标注一致；全部文档相对路径引用有效（仅 `@tauri-apps/cli` 与备选方案假想路径两处子串误报）；依赖版本表与各 `package.json` 一致。
- 测试复核：60 个测试文件全部含 `expect`，无 `.skip` / `.only` / `.todo`；`pnpm verify` 全绿（447 用例）。

### 修复：全仓审计（第九轮 · P4 desktop / 工作流 / 脚本与运行时复核）

- `apps/desktop/src-tauri/tauri.conf.json`：窗口 CSP 只有 `default-src 'self'`，未声明 `connect-src` 与 `media-src`，且 `img-src` 不含远程 https——桌面端所有在线工具（天气 / 汇率 / DNS / Whois / 一言 / 历史上的今天 / IP 等）的请求、远程结果图片（如随机狗狗、一言封面）与录音回放（`blob:`）都会被 WebView 的 CSP 拦截 → 显式放行 `connect-src 'self' https: http:`、`img-src 'self' data: blob: https:`、`media-src 'self' blob:`，`devCsp` 同步（保留 `ws://localhost:5173` 热更新）。
- `.github/workflows/deploy.yml`：Pages 并发组 `cancel-in-progress: true` 会在新 push 时打断正在进行的 `deploy-pages` 部署 → 改为 `false`（与 GitHub Pages 官方模板一致，排队而不是取消）。
- `scripts/gen-brand-icon.py`：删除 `render()` 中重复的一行 `cx = cy = SIZE / 2.0`；重新运行生成脚本，输出的 `assets/brand/icon-1024.png` 与已提交文件逐字节一致（15249 字节）。
- 运行时复核：逐行检查 `apps/web/src/tools/*.ts`（`catalog.ts`、`components.ts`、`qrRuntime.ts`、`pdfRuntime.ts`、`imageRuntime.ts`、`useImageTool.ts`）；脚本校验工具目录 281 项 = 组件注册 281 项 = 组件文件 281 个，无重复、无漏注册、无孤儿组件；`qrPngDataUrl` 小尺寸下限与缩放计算正确。
- 全仓组件模式复查（281 个工具组件 + 3 个视图）：`setInterval` / `requestAnimationFrame` / `addEventListener` / `URL.createObjectURL` / `AudioContext` 未清理、`target="_blank"` 缺 `rel`、`alert`/`console`、`v-html`、模板硬编码中文文本节点均为 0；26 个 `setTimeout` 逐一核对均为 2–12 秒的 `revokeObjectURL` / `abort` 短命定时器；`TimerTool` 两处 `id="timer-toggle"` 位于 `v-if` / `v-else` 互斥分支，不是重复 id。
- 文档：`apps/desktop/README.md` 补充 CSP 放行项与维护说明。
- 验证：`pnpm verify` 全绿（i18n 3201 条 / 281 工具、typecheck、447 个单测 / 60 个文件、Web 构建）；`python -m py_compile scripts/gen-brand-icon.py` 通过；单测与文案数字不变。

### 修复：全仓审计（第八轮 · P2 第 3 组 联网请求组件）

- `CatTool` / `DogTool`：请求没有超时，接口挂起时按钮永久禁用且一直加载 → 8 秒超时中止并提示失败；`HitokotoTool` 同样补 8 秒超时，并加加载序号避免快速切换语言时旧响应覆盖新语言结果、卸载后不再写状态。
- `FxTool`：请求没有超时；接口返回非 JSON（如 200 的 HTML 错误页）时外层 catch 把 `SyntaxError` 原文（英文）直接展示给用户 → 加 10 秒超时；JSON 解析失败映射为本地化「获取汇率失败」；发起请求前固定 `from` / `to` 代码，请求期间改选择框不再导致结果文案错位；加序号丢弃过期结果。
- `DnsTool` / `WhoisTool`：未防重入，慢请求晚到会覆盖新查询 → 加查询序号，最终结果与错误提示仅在最新一次查询时写入。
- `BjTimeTool`：校时进行中点「清除偏移」只把偏移清零，在途校准晚到后仍会写回偏移和「已校准」提示 → 重置时递增校时序号并复位状态，在途响应被丢弃。
- `OnThisDayTool`：切换日期 / 语言或组件卸载后，在途多源请求仍会写回旧结果 → 加查询序号（卸载时递增），只采用最新一次结果并复位 busy。
- `WeatherTool`：所有请求（地理编码 / 天气 / 逆地理编码）补 10 秒 / 8 秒超时并统一错误映射；搜索、定位、候选点击共用请求序号，丢弃过期响应——修复加载中点击候选后被先发的慢请求覆盖、以及挂起请求导致按钮永久禁用；定位成功但天气请求失败时不再误报为「定位失败」；搜索接口返回非 JSON / 非 2xx / 原生网络错误时统一显示本地化「查询失败」，候选点击的失败在组件内捕获（不再成为未处理拒绝）。
- 审后确认无问题：`EmojiTool` / `SymbolsTool`（剪贴板写入失败有 `execCommand` 兜底并移除临时节点）。
- 测试：新增无头 Chrome E2E `e2e_p2c.mjs` 4 项全过（汇率接口返回 HTML 显示本地化错误、猫咪接口挂起 8 秒后中止并恢复按钮、天气候选点击慢/快乱序、北京时间校时中重置取消在途校准）；全仓单测仍 447 个。
- 回归：batch15 / 16 / 17 / 18 的功能检查全部通过（失败项仍为历史脚本写死的首页卡片数）。

### 修复：全仓审计（第七轮 · P2 第 2 组 音频 / 录音与文件上传组件）

- `MorseTool`：播放后未关闭 `AudioContext`（离开页面后实例残留）→ 补 `onUnmounted` 关闭；连续点击播放会在已有时间表上叠加新一轮振荡器 → 记录已调度的振荡器并在下一次播放前取消。
- `PianoTool`：按住键盘琴键时切换窗口，`keyup` 丢失导致音符持续发声 → 监听 `blur` 调用 `stopAll()` 并在卸载时移除。
- `NoiseTool`：停止时只断开音源不断开增益节点 → 一并 `disconnect` 增益节点。
- `RecordTool`：快速双击「开始」在 `getUserMedia` 等待期间会并发开启两次录音（旧麦克风流不释放）→ 加自增序号只接受最新一次打开并停止多余流；`chunks` 原为组件级共享数组，上一段录音的 `onstop` 异步回调可能读到新录音已重置的数组 → 改为每次录音的闭包局部数组；下载文件名固定 `.webm` 与部分浏览器的 `audio/ogg`、`audio/mp4` 录制格式不符 → 按 `mimeType` 推断扩展名（webm / ogg / m4a / mp3 / wav）。
- `SpeechTool`：连续朗读或点击停止后，旧 `SpeechSynthesisUtterance` 的 `onend` / `onerror` 回调会晚到并把新朗读的 `speaking` 状态清成 false → 加朗读序号，只有最新一次的回调能改状态。
- `CertTool`：判断输入是 PEM 还是 DER 只看文本是否包含任意 `BEGIN ` 子串（DER 证书主题含该字样时误判）→ 改为检查 `-----BEGIN ` 前缀。
- `ExifTool`：连续选择图片时先发起、后完成的 EXIF 解析会覆盖新图结果 → 加解析序号丢弃过期结果。
- `FileHashTool`：连选文件或计算中清空时，旧哈希结果会晚到写回 → 加序号丢弃过期结果，清空时取消在途计算；选文件后立即重置 input。
- `ImageBase64Tool`：补图片大小上限（`IMAGE_LIMITS.compress`，超限提示「图片过大」）；`FileReader` 异步读取加序号，避免旧图 Data URL 覆盖新图。
- `PdfImgTool`：快速翻页或重新选文件时旧页渲染结果晚到覆盖新页 → 加序号只采用最新一次渲染；组件卸载时释放预览 `blob:` URL。
- `PdfMarkTool` / `PdfTurnTool`：每次应用都把结果写回 `source`，修改水印文字或旋转角度后再应用会叠加在上一次结果之上（无法替换/撤销）→ 保留原始缓冲，每次基于原文件重新生成。
- 测试：新增无头 Chrome E2E `e2e_p2b.mjs` 5 项全过（文件哈希换文件与清空、图片 Base64 非法/合法/清空、录音开始停止与双击开始、PDF 水印重复应用与清空、PDF 旋转换角度再应用）；全仓单测仍 447 个。
- 回归：batch4 / 4c / 15 / 16 / 17 的功能检查全部通过（失败项仍为历史脚本写死的首页卡片数）。

### 修复：全仓审计（第六轮 · P2 第 1 组 canvas / 图片交互组件）

- 共性：图片工具的 `paint()` / `render()` 在拖动参数或快速操作时并发调用 `canvasToBlob`，完成顺序不定会显示中间参数的结果，且异常成为未处理拒绝 → 12 个组件（翻转 / 边框 / 圆角 / 滤镜 / 水印 / 裁剪 / 证件照 / 旋转 / 缩放 / 拼接 / 格式转换 / 压缩）加入自增序号丢弃过期结果、`watch` 回调捕获异常；`ImageConvertTool` / `ImageCompressTool` 的 `clearAll` 同步递增序号取消在途渲染。
- `ImgGridTool` / `ImgSplitTool`：点「清空」只清图片，分块结果与下载入口仍保留 → 清空时一并清空 `tiles`（切割同时清错误提示）。
- `ImgJoinTool` / `EyeDropTool`：预览 `blob:` URL 在组件卸载时未回收 → 补 `onBeforeUnmount` 释放。
- `SnapshotTool`：连续点击「打开摄像头」时后到的 `getUserMedia` 覆盖前者而不停止旧流（摄像头灯常亮）；失败时旧流已被提前停止导致黑屏；`video.play()` 被自动播放策略拒绝会被当成「已拒绝权限」→ 用自增序号只接受最新一次打开、成功后停旧流、关闭时递增序号取消在途打开，并单独忽略 `play()` 拒绝。
- `QrScanTool`：超大图片直接 `getImageData` 全尺寸解码占用数十 MB 且 `jsQR` 长时间阻塞 → 最长边超过 1200px 先等比缩小再解码；宽高为 0 时给出未识别提示。
- `TextImgTool`：超长文本把画布高度拉到浏览器上限以上，预览变成空白 → 画布高度封顶 12000px（最多约 248 行）；下载改用统一 `triggerDownload`。`GradientTool` 下载同样统一。
- `FaviconTool`：上传不做类型与大小校验，读取失败无提示 → 校验图片类型与大小（`common.tool.tooLarge`，三语新增 1 条通用文案）并显示错误，成功或清空后清除。
- `SignTool`：空白画布也能点下载 → 未落笔时禁用下载按钮，清空后重新禁用。
- `ImgMosaicTool`：`apply` 中 `refresh()` 失败会成为未处理拒绝 → 捕获并提示；`mosaicImageData` 对非有限 `block` 回退为最小块 4（原先 NaN 会直接跳过全部像素计算）。
- 测试：`image-tools/audit.test.ts` 新增马赛克块大小用例 1 个（446 → 447）；新增无头 Chrome E2E `e2e_p2a.mjs` 6 项全过（九宫格 / 切割清空、图标非法上传与恢复、签名按钮禁用状态、长文本画布封顶）。
- 回归：batch4 / 4b / 15 / 16 / 17 的图片功能检查全部通过（失败项仍为历史脚本写死的首页卡片数）。

### 修复：全仓审计（第五轮 · P1 第 3 组 text / culture / dev / net / seo）

- `text-tools`：`decodeHtml` 命名实体走对象索引，`&constructor;` / `&toString;` 命中原型属性被换成函数源码 → 改为 `hasOwnProperty` 判断，未知实体保留原样；`decodeUnicode` 的 `\u{110000}` 超范围转义抛 RangeError → 超出 0x10FFFF 保持原样；`wrapText` 对 NaN 宽度每段输出空行并丢正文 → 非有限宽度回退到最小 8；`punctToChinese` 不再把英文 `<` `>` 转成书名号（`a < b` 不再变成 `a 《 b`，`punctToEnglish` 方向不变）；清理 `kin.ts` 重复 reference 与 `ascii.ts` 重复注释。
- `culture-tools`：`plainEventText` 对越界数字实体（`&#999999999;` / `&#x110000;`）抛 RangeError → 保留原样；`tailsForWeekday` 传入 1–5 之外的星期返回 undefined → 抛 `invalid`。
- `net-tools`：`classifyIp` 把 `256.1.1.1` 判为 IPv4、任意含冒号字符串判为 IPv6 → 校验 IPv4 每段 ≤ 255 与 IPv6 字符集 / 压缩规则。
- `dev-tools`：`nextCronDates` 未校验 count（非法值静默返回空、超大值长时间循环）→ 要求正整数并限制上限 200；`code-format` 中 JS 正则字面量被当作注释或除号（`/\/\//` 被截断、压缩时丢失内容）→ 增加正则状态机；`minifyJs` 不再把 `a - -b` / `a + +b` 合并成 `a--b` / `a++b`；CSS 美化与压缩保护引号内字符串（`content:"x;y"` 不再断行或丢空格）；HTML 分词支持属性引号内的 `>`（`title="1 > 0"` 不再截断标签）。
- `text-tools/rmb`：`toRmbUpper("1.999")` 分位四舍五入到 100 时未进位，`DIGIT[10]` 为 undefined 输出「壹undefined角」→ 进位到整数元（`1.999` → 贰元整，超上限仍报 `tooBig`）。
- 测试：扩充 text / culture / net / dev 审计用例 +17（429 → 446，60 个测试文件）；`pnpm verify` 全绿。
- 回归：无头 Chrome 重跑 batch2 / 8 / 15 / 16 / 17 / 18 的功能检查全部通过（失败项仍为历史脚本写死的首页卡片数与 batch8 依赖「今天」的日期漂移）。

### 修复：全仓审计（第四轮 · P1 第 2 组 life-tools）

- `ageParts`：月末借位后 days 可能为负（如 2000-01-31 → 2000-03-01 得 -1 天）→ 按完整年月取锚点（29/30/31 日按当月最后一天对齐）再算天数。
- `addWorkdays`：逐日循环在超大输入（如 1_000_000 个工作日）会卡死页面 → 整周折叠的常数级实现，结果与逐日参考实现逐一比对等价。
- `formatPace`：上限 60 min/km 让 `calcPace({ known: "pace" })` 在慢速输入（0.1 km / 60 min → 600 min/km）抛 invalid → 上限放宽到 100000，慢配速正常输出 `600:00`。
- `coord`：`decimalToDms(-0.5)` 的整数度为 `-0`，`formatDms` / `dmsToDecimal` 用 `< 0` 判定时把 `-0` 当正数（南纬 / 西经 0–1° 显示成 N/E 且往返丢负号）→ 识别负零。
- `groupNumber`：绝对值小于 1e-6 时 `toString` 变科学计数法（`0.0000001` → `1e-7`）→ 改为定点小数处理。
- `estimateReadTime`：CJK 扩展 B 区（U+20000–U+2A6DF）计入汉字却未被英文替换规则剔除，导致同时算作 1 个英文词 → 正则加入该区段。
- `wallTimeToDate`：秒位非数字（`09:30:xx`）被 `|| 0` 吞掉 → 显式解析并校验秒。
- `ics.escapeIcs`：未归一 `\r`，字段含 `\r\n` 会注入新的 ICS 属性行 → 先归一为 `\n` 再转义。
- `calcBmi`：Infinity 输入未拦截 → 要求有限数；`shiftDays`：Invalid Date 起点 → 抛 invalid；`calcBuqi`：mode 非 `n` / `n1` 被静默当 `n` → 抛 invalid；`parsePhone`：带 `+86` / `0086` 前缀的号码被判无效 → 识别并剥离国家码。
- 测试：`life-tools/audit.test.ts` 增加 6 个用例（含 addWorkdays 与逐日参考实现的 21 天 × 61 值对照）；429 → 435 用例；`pnpm verify` 全绿。
- 回归：无头 Chrome 重跑 batch5 / 7 / 10 / 16 的功能检查全部通过（仅历史脚本写死首页卡片数、`weeknum` 写死「星期三」过时）。

### 修复：全仓审计（第三轮 · P1 文件 / PDF / 图片 / 开发纯函数）

- `punycode`：`punycodeEncode` 用 `String.fromCharCode` 返回码点，非 BMP 字符（如 emoji）被截断成错误代理字符 → 改为 `String.fromCodePoint`，`😀`、`a😀b` 可正常编码与回解。
- `cert`：OID 解码只按第一个字节拆 `40 * first + second`，首个子标识符为多字节（如 `2.999.3`）时解析错误 → 按 base-128 变长整数正确解码并导出 `decodeOidValue`；`parseAsn` 增加 64 层递归上限（深层 DER 不再栈溢出）；`pemToDer` 把 `atob` 的非法长度/填充错误统一为 `cert`。
- `docx`：数字字符引用越界（如 `&#99999999;`）会让 `fromCodePoint` 抛 RangeError → 越界保留原样；解压后超过 64 MB 拒绝；zip / 解压原始异常统一映射为 `docx`。
- `vcard`：值中的 `\r` 未归一，`\r\n` 会在名片中注入新行 → 先归一 `\r\n?` 再转义。
- `jwt`：非法 Base64 / JSON 的 `atob`、`JSON.parse` 错误统一为 `invalid`；`exp` 等时间戳超出 Date 范围（±8.64e15 ms）返回空串而不是抛 RangeError。
- `json-ts`：可选属性判断用 `in`，键名为 `toString` 等原型属性时不会标 `?` → 改用 `hasOwnProperty.call`。
- `image-tools`：`imageAspect` 对 (0, 0.5) 的正数宽高四舍五入成 0（比例出现 `0:1`）→ 至少为 1；`wifiQrPayload` 增加非法 `auth` 校验。
- `pdf-tools`：`stampPageNumbers` 在 `start ≠ 1` 时总数仍写实际页数（起始 5、共 3 页显示 `5 / 3`）→ 总数改为 `start + pages.length - 1`。
- `file-tools/hash`：`hashText` 重复计算一次 MD5 → 直接复用 `hashBytes`。
- 测试：新增 `file-tools` / `image-tools` / `pdf-tools` 的 `audit.test.ts` 并扩充 `dev-tools` 审计测试，共 +11 个用例（57 → 60 个测试文件，418 → 429 个用例）；`pnpm verify` 全绿。
- 回归：无头 Chrome 重跑 batch4 / 4b / 4c / 14 / 15 / 17 的功能检查全部通过（仅历史脚本写死首页卡片数过时）；`.work/e2e_batch4c.mjs` 的 `@cantoo/pdf-lib` 解析路径改到 `packages/pdf-tools`（该依赖已从 `apps/web` 移除）。

### 修复：全仓审计（第二轮）

- 正确性修复：`evalMath` 科学计数法指数被尾零正则截断（如 `1e20` 显示成 `1e+2`）；按入职日期算年假在整周年日少算一天（满 1 年算出 0.999 年、0 天）；`numberToChinese(1e12)` 输出「undefined 千亿」（上限改为严格小于 1 万亿）；`yearsOfShengxiao` 对较小基准年会返回负数年份；`weatherTheme` 把 80–82 阵雨归为 snow；`parseIpv4` 接受空段与指数写法（`1..2.3`、`1e2.1.1.1`）；15 位身份证 00–29 年误判为 2000 年后；`luhnOk` 对空串返回 true；`ipv4InCidr` 未校验 IP 字面量；`calcTqhk` 对非数字 `prepayAmount` 产出 NaN；`calcAnnualTax` / `calcRetirement` / `hasHolidayData` 用 `in` 触发原型链属性；`stripHtml` 双重解码实体且超范围数字实体抛 RangeError；`toSlug` 180 字截断后遗留尾随连字符；`normalizeEmail` 接受多个 @ 或制表符；`formatXml` 会把注释 / CDATA 中的 > < 截断；节气函数对 NaN / 非法日期输入缺少校验。
- 组件：`CopyButton` 连续点击时旧的复位定时器会提前清掉新状态，且卸载后未清理定时器。
- 工程：`apps/web` 移除未直接使用的依赖 `@cantoo/pdf-lib` 与 `uqr`（由其实际使用方 `pdf-tools` / `image-tools` 声明），同步 `pnpm-lock.yaml`。
- 测试：新增 5 个 `audit.test.ts`（15 个用例），全仓用例 403 → 418（57 个测试文件）；`pnpm verify` 全绿（i18n 3200 / 281 工具、typecheck、418 tests、build）。
- 回归：无头 Chrome 重跑 e2e_batch8 / 9 / 11 / 15 / 18 / 19 的功能检查全部通过（历史脚本中首页卡片数、当日默认日期等写死断言已过时，不计为回归）；batch19 34/34。

### 新增：批次 19 · 规划工具落地（3 个工具）

- 实现原「规划中」的 3 个工具，工具目录 281 项全部可用（规划中 0 个）：
  - `file-rename` 文件批量改名：模板变量 `name` / `ext` / `n`（用半角花括号包裹）、查找替换（普通 / 正则 / 忽略大小写）、大小写转换、起始 / 步进 / 补零、保留扩展名、重名自动追加 `-2`、实时预览，纯前端 STORE 模式 ZIP 打包下载（单文件 100 MB、总计 300 MB 上限）。
  - `url-status` URL 状态检测：每行一个链接（自动补 `https://`、忽略注释行、去重与无效行统计），超时 1–60 秒、最多 4 并发、进度与停止；目标允许 CORS 时读取精确状态码 / 最终地址 / 内容类型，不允许时以 `no-cors` 不透明请求判断可达性（显示「跨域受限」）；结果汇总、CSV 复制与下载。
  - `subtitle-convert` 字幕格式转换：SRT / WebVTT / ASS 互转、自动识别源格式、时间轴偏移（秒）、条目 / 首末时间 / 跨度 / 字符数统计、字幕文件上传与按目标格式下载。
- `file-tools` 新增 `zip-write.ts`（`zipStore` / `crc32`，无第三方依赖）、`rename-plan.ts`、`subtitle.ts`；`seo-tools` 新增 `url-status.ts`；无新增第三方依赖。
- 新增 2 个测试文件 25 个用例（测试总数 378 → 403）；工具目录 281 项（281 可用 + 0 规划中）；文件与开发 66 → 67、SEO 与运营 2 → 3、自媒体创作 0 → 1；zh-CN 文案 3097 → 3200 条（三语同步）。
- 无头 Chrome E2E **34/34 通过**：首页 281 卡、无规划中区块、自媒体创作分类 1 张卡；改名全流程（预设模板 / 序号补零 / 大小写冲突自动编号 / 模板与正则错误 / 非整数补零报错 / ZIP 头部与条目名校验）；URL 检测 200 / 404 / 301 最终地址 / 跨域受限 / 无法访问 / 超时 / 进度与停止 / CSV；字幕 SRT→WebVTT→ASS、+1.5 秒偏移、VTT 粘贴与标签剥离、ASS 上传、GBK 编码字幕上传、未知格式与无条目错误、下载与示例。
- 审计修复：起始序号 / 步进 / 补零位数必须为整数；ZIP 写入拒绝空条目名；WebVTT 头部缺空行时不再吞掉首条字幕；空 cue 列表输出不再多余空行；字幕上传支持 GBK / GB18030 与 UTF-16 BOM 解码；URL 状态检测说明补充 HTTPS 混合内容限制；响应体取消失败改为安全忽略；移除未使用状态。

### 新增：批次 18 · 在线查询与公开 API（9 个工具）

- 新增 9 个在线工具：天气预报、汇率换算、随机狗图、猫咪冷知识、IP 归属、Whois 查询、DNS 查询、公共 DNS 列表、IP 工具箱；`http`（状态与响应头）、`icp`（首页备案号抓取）、`bingpic`（Bing 壁纸）受同源策略或 CORS 限制需服务端代理，标记未并入。
- `net-tools` 新增 `weather.ts` / `dns.ts` / `rdap.ts` / `pubdns.ts` / `ip-info.ts`；`life-tools` 新增 `fx.ts`；`whois` 的名称行标签键由 `name` 改为 `labelName` 以避开工具标题键冲突；无新增第三方依赖。
- 新增 2 个测试文件 12 个用例（测试总数 378）；工具目录 272 → 281 项（278 可用 + 3 规划中）；文件与开发 61 → 66、生活计算 129 → 133；zh-CN 文案 2946 → 3097 条。
- 无头 Chrome 交互验收 13/13 通过（fetch / geolocation 桩）；更新 README、docs/i18n.md、docs/licensing.md。

### 新增：批次 17 · 画布 / 音频互动、证书与 Word（14 个工具）

- 新增 14 个工具：节拍器、在线钢琴、语音合成、录音、屏幕直尺、一言、快递单号识别、画板、电子签名、屏幕取色、摄像头拍照、证书查看、Word 转文字、历史上的今天。
- `life-tools` 新增 `sound.ts`（PIANO_KEYS / midiToFreq / metronomeMs）与 `express.ts`（identifyExpress）；`plans.ts` 增 `pxPerMm`；`file-tools` 新增 `cert.ts`（ASN.1 X.509 解析）与 `docx.ts`（zip + DecompressionStream 抽文本）；`culture-tools` 新增 `onthisday.ts`（公开接口数据清洗抽稀）。无新增第三方依赖。
- 新增 3 个测试文件 18 个用例（测试总数 366）；工具目录 258 → 272 项（269 可用 + 3 规划中）；图片处理 30 → 34、文件与开发 59 → 61、生活计算 122 → 129、传统文化 7 → 8；zh-CN 文案 2824 → 2946 条。
- 无头 Chrome 交互验收 15/15 通过（含假麦克风 / 摄像头真实录音与拍照、真实 Canvas 笔迹与取色像素、DER 证书上传、docx 解压抽文本与简易 PDF、公开接口桩）；更新 README、docs/i18n.md、docs/licensing.md。

### 新增：批次 16 · 编码格式、本地查询与图片小工具（21 个工具）

- 新增 21 个工具：编码转换（URL/HTML/Unicode）、JS / CSS / HTML 格式化与压缩、MAC 厂商查询、手机号段、EAN/UPC 校验、IMEI 校验、旅行证件校验、发票格式校验、行政区划代码、区号查询、邮编查询、常用服务热线、亲戚称呼、倒班表、涂料估算、成语查询、汉字查询、证件照换底色、网站图标。
- 新增依赖 `relationship.js@1.2.9`（MIT）；静态数据集 `areacode-data.json`（350 条）、`postal-data.json`（2876 条）、`chengyu-data.json`（438 条）、`hotline-data.json`（37 条）、`mac-oui-data.json`（510 条）为项目自有数据；`life-tools` 新增 `codes.ts` / `travelid.ts` / `fapiao.ts` / `adcode.ts` / `areacode.ts` / `postal.ts` / `hotline.ts` / `plans.ts`，`text-tools` 新增 `escape.ts` / `chengyu.ts` / `hanzi.ts` / `kin.ts`，`dev-tools` 新增 `code-format.ts`，`file-tools` 新增 `mac-oui.ts`，`image-tools` 新增 `recolor.ts`。
- 新增 26 个单元测试（348 个）；工具目录 237 → 258 项（255 可用 + 3 规划中）；文本处理 35、图片处理 30、文件与开发 59、生活计算 122、传统文化 7；zh-CN 文案 2580 → 2824 条。
- 无头 Chrome 交互验收 19/19 通过；`base64` / `json` / `img64` / `lunar` 由现有 `codec` / `json-format` / `image-base64` / `lunar-convert` 覆盖不单独并入；更新 README、docs/i18n.md、docs/licensing.md。

### 新增：批次 15 · 计算器、编码与互动小工具（19 个工具）

- 新增 19 个工具：计算器、特殊符号、摩斯电码、表情符号、ASCII 字、文章生成器、XML 转换、JSON 对比、Cron 生成、文件哈希、渐变色、SVG 占位图、文字转图片、背景噪声、打字测速、反应时间、转盘抽签、秒表、倒计时。
- `dev-tools` 新增 `math-eval.ts` / `xml.ts` / `json-diff.ts` / `cron-gen.ts`；`text-tools` 新增 `emoji.ts` / `morse.ts` / `ascii.ts` / `article.ts`；`file-tools` 的 `hash.ts` 抽出 `hashBytes`；`image-tools` 新增 `gradient.ts` / `svg.ts` / `text-wrap.ts`；`life-tools` 新增 `life-fun.ts`。
- 新增 5 个测试文件 29 个用例（测试总数 322）；工具目录 218 → 237 项（234 可用 + 3 规划中）；文本处理 29 → 34、图片处理 25 → 28、文件与开发 51 → 55、生活计算 103 → 110；zh-CN 文案 2440 → 2580 条。
- 无头 Chrome 交互验收 20/20 通过；更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 14 · 字号权限、脱敏与随机小工具（8 个工具）

- 新增 8 个工具：字号换算、文本脱敏、文件权限、网址拆解、域名 Punycode、随机颜色、随机数、随机抽签。
- `file-tools` 新增 `web-dev.ts` 并并入 `punycode.ts`、`text-mask.ts`；新增 7 个单元测试（293 个）。
- 工具目录 210 → 218 项（215 可用 + 3 规划中）；文件与开发 46 → 50、生活计算 99 → 105；zh-CN 文案 2378 → 2440 条。
- 无头 Chrome 交互验收 9/9 通过；更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 13 · 生活小工具、纸张与文本统计（16 个工具）

- 新增 16 个工具：窗帘布、壁纸用量、一次最大力量、数字统计、按份分钱、行李额、预产期、心率区间、工时统计、钞票拆分、纸张尺寸、法定假期天数、油费花费、字数统计、颜色对比度、密码强度。
- `life-tools` 新增 `life-misc.ts`（curtainNeed / wallpaperNeed / oneRepMax / numberStats / splitByParts / luggageFee / dueFromLmp / calcHeartRate / calcWorktime / splitCash / paperPixels / JIAQI_ITEMS / calcFuelTrip / wordCount / contrastRatio / passwordStrength）；新增 16 个单元测试。
- 工具目录 194 项 → 210 项（207 可用 + 3 规划中）；生活计算 83 → 99；三语词条脚本迁移（zh-CN 2164 → 2378 条，`fuel` 地区名改用 `regionNames.*` 避免键冲突）。
- 单元测试 270 → 286 个；无头 Chrome 交互验收 17/17 通过。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 12 · 生活杂项估算（16 个工具）

- 新增 16 个工具：合租分摊、血型遗传、排卵期、油耗计算、阶梯电费、快递体积重、租房费用、出行油费、停车费、空调匹数、瓷砖用量、食谱缩放、体感温度、风寒指数、露点温度、存款目标。
- `life-tools` 新增 `life-extra.ts`（houseShare / bloodChildren / ovulationPlan / fuelEconomy / calcPowerBill / calcParcel / calcLease / calcTrip / calcParking / acSize / tileNeed / scaleRecipe / heatIndex / windChill / dewPoint / monthlyGoal）；新增 16 个单元测试。
- 工具目录 178 项 → 194 项（191 可用 + 3 规划中）；生活计算 67 → 83；三语词条脚本迁移（zh-CN 1998 → 2164 条）。
- 单元测试 254 → 270 个；无头 Chrome 交互验收 17/17 通过。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 11 · 财税劳动、贷款储蓄与法律估算（18 个工具）

- 新增 18 个工具：专项附加个税、年终奖个税、加班费、带薪年假计算器、退休年龄、时薪月薪、五险一金试算、分期付款、车辆购置税、民事诉讼费估算、印花税、住房契税粗算、存款利息、竞业限制补偿、职工养老金粗算、购房首付与月供、房贷提前还款、试用期上限。

- `life-tools` 新增 `tax-extra.ts`（calcAnnualTax / bonusTax / calcGouzhishui / calcYinhuashui / calcQishui / calcCourtFee）、`labor.ts`（calcOvertime / calcWage / calcInsure / calcInstallment / calcNianjia / calcShiyongqi / calcRetirement / calcJingye）、`loan-extra.ts`（calcCunkuan / calcShoufu / calcTqhk / calcYanglao / payoutMonthsForAge）；新增 19 个单元测试。
- 工具目录 160 项 → 178 项（175 可用 + 3 规划中）；生活计算 49 → 67；三语词条脚本迁移（zh-CN 1683 → 1998 条）。
- 单元测试 235 → 254 个；无头 Chrome 交互验收 19/19 通过。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 10 · 实用小工具、链接、时间与补遗（15 个工具）

- 新增 15 个工具：凯撒密码、词频统计、数字缩写、随机令牌、邮件链接、去掉追踪参数、电子名片、安全链接还原、本机概况、配色方案、距某天还有多久、经纬度 / 度分秒、经济补偿金、番茄钟、UTM 推广链接。

- `text-tools` 增 `toNumeronym` / `wordFreq` / `caesarShift`；`file-tools` 增 `randomToken`、`colorHarmony`、`link.ts`、`vcard.ts`；`seo-tools` 增 `buildUtm`；`life-tools` 增 `coord.ts`、`buqi.ts`、`untilParts`、`formatCountdown`；新增 24 个单元测试。
- 工具目录 145 项 → 160 项（157 可用 + 3 规划中）；文本处理 26 → 29、文件与开发 40 → 46、图片处理 24 → 25、生活计算 45 → 49、SEO 与运营 1 → 2；三语词条脚本迁移（zh-CN 1549 → 1683 条）。
- 单元测试 211 → 235 个；无头 Chrome 交互验收 16/16 通过。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 9 · 实用小工具、文本与 SEO 标签（16 个工具）

- 新增 16 个工具：占位假文、网址别名、罗马数字、电话拼读、文本与二进制、文件类型 MIME、邮箱规范化、文本打码、还要多久、名单转换、按键码、浏览器标识、网页分享标签、字符码位、宽高比、去掉网页标签。
- 新增第 12 个公共包 `@haoyang/seo-tools`（MIT，无依赖）；`text-tools` 增 `misc.ts`，`file-tools` 增 `mime.ts` 与二进制函数，`dev-tools` 增 `list.ts` / `useragent.ts`，`life-tools` 增 `etaCalc`，`image-tools` 增宽高比函数；新增 23 个单元测试。
- 工具目录 129 项 → 145 项（142 可用 + 3 规划中）；文本处理 18 → 26、文件与开发 35 → 40、图片处理 23 → 24、生活计算 44 → 45、SEO 与运营 0 → 1；三语词条脚本迁移（zh-CN 1452 → 1549 条）。
- 单元测试 188 → 211 个；无头 Chrome 交互验收 17/17 通过（含真实键盘按键与 Shift 修饰键事件）。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 8 · 农历扩展、日期工具与中文小工具（12 个工具）

- 新增 12 个工具：万年历、节假日年历、工作日计算、中文数字、市制 / 公制换算、星座生肖、日历事件（.ics）、世界时钟、北京时间 / 校时、三包 / 七日无理由时效、儿童免疫规划时间表、尾号限行说明。
- `packages/culture-tools` 新增 `almanac.ts`、`holidays.ts`、`cnnum.ts`、`star.ts`、`cnunit.ts`、`sanbao.ts`、`xianxing.ts`、`yimiao.ts` + `yimiao-data.json`；`packages/life-tools` 新增 `ics.ts`；新增 14 个单元测试。
- 节假日年历与工作日计算改为内置 2025 / 2026 静态数据（不请求 `/api/holidays`）；星座生肖按农历年切换；万年历节日行去重并按语言格式化日期。
- 工具目录 117 项 → 129 项（126 可用 + 3 规划中）；生活计算 35 → 44 个、传统文化 4 → 6 个、文本处理 17 → 18 个；三语词条脚本迁移（zh-CN 1223 → 1452 条）。
- 单元测试 174 → 188 个；无头 Chrome 交互验收 15/15 通过；修复市制换算数值字段在 `type=number` 下的 `.trim()` 崩溃。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 7 · 财税、干支生肖与生活计算（15 个工具）

- 新增 15 个工具：增值税、公积金粗算、五险缴存粗算、成绩 GPA、鞋码对照、饮水建议、睡眠周期、步数换算、日期计算、今年第几周、时区转换、数字千分位、单价比较、干支纪年、生肖年份。
- `packages/life-tools` 新增 `finance.ts` 与 `misc.ts`；`packages/culture-tools` 新增 `ganzhi.ts`；新增 16 个单元测试。
- 工具目录 117 项（114 可用 + 3 规划中）；生活计算 22 → 35 个、传统文化 2 → 4 个；三语词条脚本迁移（zh-CN 1009 → 1223 条）。
- 单元测试 158 → 174 个；无头 Chrome 交互验收 16/16 通过；修复公积金可选数字字段在 `type=number` 下的 `.trim()` 崩溃。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 6 · 本地校验与节气（8 个工具）

- 新增 8 个工具：身份证校验、银行卡校验、统一社会信用代码、车牌校验、ISBN 校验、车架号校验、二十四节气、个税试算。
- `packages/life-tools` 新增 `validators.ts`（含 GB/T 2260 地区表 `idcard-regions.json`）与 `tax.ts`；`packages/culture-tools` 新增 `jieqi.ts`；新增 11 个单元测试。
- 修正节气年份错位：tyme4ts 节气年以冬至为起点，现保证 24 个节气都落在所选公历年内（2025 年冬至为 2025-12-21）。
- 工具目录 102 项（99 可用 + 3 规划中）；生活计算 15 → 22 个、传统文化 1 → 2 个；三语词条脚本迁移（zh-CN 904 → 1009 条）。
- 单元测试 147 → 158 个；无头 Chrome 交互验收 9/9 通过。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 5 · 生活计算（15 个工具）

- 新增 15 个生活计算工具：BMI、体脂估算、基础代谢、标准体重、腰臀比、单位换算、百分比 / 折扣、年龄计算、房贷计算、复利计算、小费、AA 分账、配速计算、阅读时间、屏幕 PPI。
- 新增包 `@haoyang/life-tools`（MIT，无第三方依赖），附 16 个单元测试；新增工具分类 `life`（生活计算 / 生活計算 / Everyday）。
- 工具目录 94 项（91 可用 + 3 规划中）；新增「生活计算」板块 15 个；三语词条脚本迁移（zh-CN 695 → 904 条，`unit` 的点号键展开为嵌套对象）。
- 单元测试 131 → 147 个；无头 Chrome 交互验收 16/16 通过。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 4b-2 · PDF 工具（10 个工具）

- 新增 10 个 PDF 工具：PDF 合并、PDF 拆页、图片转 PDF、PDF 转图片、PDF 旋转、PDF 水印、PDF 加密、文字转 PDF、PDF 提取文字、PDF 加页码。
- 新增包 `@haoyang/pdf-tools`（MIT，`@cantoo/pdf-lib`）：合并 / 拆页 / 旋转 / 页码 / 水印 / 加密 / 图片转 PDF / 文字页转 PDF / 折行与文本聚行，附 8 个单元测试；Web 端新增 `pdfRuntime.ts`（pdf.js 渲染与文本提取，worker 通过 `?url` 打包）。
- 新增依赖：`@cantoo/pdf-lib@2.11.1`（MIT）、`pdfjs-dist@6.5.438`（Apache-2.0），均按需加载；已登记到 `docs/licensing.md`。
- 工具目录 79 项（76 可用 + 3 规划中）；文件与开发板块 25 → 35 个；三语词条脚本迁移（zh-CN 621 → 695 条，新增 `common.tool.actions.working`）。
- 单元测试 123 → 131 个；无头 Chrome 交互验收 11/11 通过（含真实 3 页 PDF 的拆页、转图、旋转、水印、加密、加页码、提取文字）。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 4b-1 · 媒体工具（11 个工具）

- 新增 11 个媒体工具：二维码生成、Wi-Fi 二维码、二维码识别、条形码生成、图片水印、图片 EXIF、九宫格切图、图片拼接、长图切割、图片打码、证件照尺寸。
- `packages/image-tools` 新增 `media.ts`（`qrMatrix`、`wifiQrPayload`、`idPhotoPixels`、`coverCropRect`、`mosaicImageData`、`gridRects`、`splitRects`、`joinLayout`）与 10 个单元测试；Web 端新增 `qrRuntime.ts` 与 11 个组件。
- 新增依赖：`uqr@0.1.3`（MIT）、`jsqr@1.4.0`（Apache-2.0）、`jsbarcode@3.12.3`（MIT）、`exifr@7.1.3`（MIT）；均已登记到 `docs/licensing.md`。
- 工具目录 69 项（66 可用 + 3 规划中）；图片处理板块 12 → 23 个；三语词条脚本迁移（zh-CN 525 → 621 条）。
- 单元测试 113 → 123 个；无头 Chrome 交互验收 14/14 通过（含生成二维码后再上传识别回原链接、打码连续两次、EAN-13 合法/非法输入）。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 4a · 图片处理（8 个工具）

- 新增 8 个图片工具：图片信息、图片翻转、图片旋转、图片缩放、图片裁剪、图片加边、图片圆角、图片滤镜。
- `packages/image-tools` 新增 `imageAspect`；Web 端新增共用组合式函数 `useImageTool`；8 个组件全部基于浏览器 Canvas 2D，无新增第三方依赖。
- 工具目录 58 项（55 可用 + 3 规划中）；图片处理板块 4 → 12 个；三语词条脚本迁移（zh-CN 453 → 525 条）；公共按钮新增 `badImage` / `choose` / `rechoose` / `reset`。
- 单元测试 111 → 113 个；无头 Chrome 上传真实 1024×1024 PNG 交互验收 9 项通过（信息、翻转、旋转+灰度、缩放 400×400、裁剪 200×100、加边 1072→1104、圆角、滤镜重置）。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 3（14 个工具）

- 新增 14 个工具：进制转换、字节换算、颜色工具、AES 加解密、HMAC 签名、ULID 生成、动态口令（TOTP）、IP 数字转换、网段计算、IP 范围转网段、IPv6 本地网段、MAC 地址、随机端口、Basic 认证头。
- 新包 `@haoyang/net-tools`（MIT）；`file-tools` 增补 encoding / color / crypto / createUlid。AES / HMAC / TOTP 基于浏览器 WebCrypto，无新增第三方依赖。
- Web 端新增 14 个工具组件与 `.hy-swatches` 色板样式；工具目录 50 项（47 可用 + 3 规划中）；三语词条脚本迁移（zh-CN 358 → 453 条）。
- 单元测试 84 → 111 个；无头 Chrome 交互验收 16 项通过（含 RFC 4231 / 6238 标准向量、AES 回环、子网 / CIDR 边界、UTF-8 Basic 头）。
- 更新 `README.md`、`docs/i18n.md`、`docs/licensing.md`。

### 新增：批次 2（14 个工具）

- 新增 14 个工具：
  - 文本：大小写转换、命名转换、文本行处理、提取邮箱和网址、按宽度折行、中英标点、表格转 Markdown、Markdown 预览
  - 文件与开发：JSON 转 TypeScript、CSV 与 JSON、JWT 查看、YAML 转换、SQL 格式化、Cron 表达式
- 新包 `@haoyang/dev-tools`（MIT；js-yaml、sql-formatter、cron-parser）；`text-tools` 增补大小写 / 命名 / 行处理 / 提取 / 折行 / 标点 / Markdown 渲染。
- Web 端新增 14 个工具组件与 `.hy-markdown` 预览样式；工具目录 36 项（33 可用 + 3 规划中）；三语词条脚本迁移（zh-CN 233 → 358 条）。
- 单元测试 56 → 84 个；无头 Chrome 交互验收 16 项通过（首页 36 张卡片、14 个新工具真实交互、搜索筛选、Markdown XSS 转义等）。

### 新增

- GitHub 仓库与自动化：CI（i18n 检查 + 类型检查 + 单测 + Web 构建）、Web 自动部署到 GitHub Pages（<https://hqyepanel.github.io/haoyang-toolbox/>）、手动触发的 Windows 桌面构建工作流（Tauri 2，上传 exe / MSI / NSIS 构建产物）。
- Issue 模板（Bug / 功能建议）、Pull Request 模板；README 增加 CI、Deploy、License 徽章与在线地址。

### 修正

- 修正图片工具按钮文案键误写到 `common.tool` 而不是 `common.tool.actions` 导致显示键名的问题（`choose` / `rechoose`）。
- 字节换算组件兼容 `type="number"` 输入（Vue 会把值转成数字），修复输入数值后崩溃的问题。
- Tauri 2 桌面壳在 GitHub Actions `windows-latest` 上首次编译通过（v0.1.0：`haoyang-toolbox.exe` 约 8.9 MB、MSI、NSIS 安装包）。
- CI 三个 Action 升级到支持 Node 24 的版本（checkout@v7、setup-node@v7、pnpm/action-setup@v6），消除 GitHub Actions 的 Node 20 弃用警告。

## [0.2.0] - 2026-12-23

### 新增：批次 1（13 个工具）

- 第一批 13 个工具：
  - 文本：文本比较、正则测试、简繁转换、汉字转拼音、人民币大写、全角半角
  - 图片：图片压缩、图片格式转换
  - 文件与开发：Unix 时间戳、字符串哈希（MD5/SHA-1/SHA-256/SHA-512）、随机密码、UUID 生成
  - 传统文化：公历农历互转（干支 / 生肖 / 节气 / 闰月）
- 新包 `@haoyang/culture-tools`（tyme4ts）；`text-tools` 增补简繁、全半角、人民币大写、拼音（pinyin-pro、OpenCC 字符表）；`file-tools` 增补 diff、正则、MD5/SHA、时间戳、密码、UUID；`image-tools` 增补缩放计算与大小上限。
- Web 端新增 13 个工具组件与 `imageRuntime.ts`；工具目录 22 项（19 可用 + 3 规划中）；三语词条齐备（zh-CN 233 条文案）。
- 测试 26 → 56 个；无头 Chrome 交互验收 11 项通过。

### 修正

- 修复纵向面板内 `.hy-field` 被 flex 拉伸导致的输入框与结果之间大段空白（新增 `.hy-field--plain` 修饰类）。
- 新增 `.hy-options` 内的 `.hy-range`、`.hy-diff`（增删行高亮）、`.hy-result`、`.hy-kv`、`.hy-hits`、`.hy-code` 等样式。

## [0.1.0] - 2026-12-23

### 新增

- **基础架构（M1）**：pnpm workspace monorepo，`apps/web`（Vue 3 + TypeScript + Vite）、`apps/desktop`（Tauri 2 壳）、`packages/{core,ui,locales,text-tools,file-tools,image-tools}`。
- **Web 工作台**：首页（搜索、分类筛选、可用/规划中工具卡片）、工具页、关于开源页；hash 路由，可部署到任意静态托管并供桌面端加载。
- **首批 6 个本地工具**：文本去重、字数统计、批量替换、JSON 格式化、Base64 / URL 编解码、图片转 Base64。
- **三语框架**：简体中文、繁體中文、English 三套语言包（`common` / `tools` / `docs`）；首次按浏览器语言检测，可手动切换并记忆；`pnpm check:i18n` 校验键一致、禁用字符与工具目录对齐。
- **规划中工具卡片（8 个）**：文本比较、正则测试、图片压缩、图片格式转换、文件批量改名、URL 状态检测、字幕格式转换、公历农历转换。
- **桌面壳**：Tauri 2 配置、Rust 入口、`core:default` 最小权限 capabilities、全套平台图标（由品牌源图生成）；**尚未在 Rust 环境编译验证**。
- **品牌与静态资源**：`assets/brand/icon-1024.png`、favicon（svg / 32 / 128）、PWA manifest、`robots.txt`、Open Graph 与 `noscript` 说明。
- **工程化**：Vitest 单测（26 个用例）、`pnpm verify` 校验链、GitHub Actions CI、EditorConfig、Git 忽略规则、许可证全文（AGPL-3.0 / GPL-3.0 / MIT / CC BY-SA 4.0）与依赖清单、贡献指南、安全策略、行为准则、首批 20 个工具 PRD。

### 修正（同日审计）

- `package.json` 的 Node 版本要求改为 `>=22.12.0`，与 Vite 8 / Vitest 5 一致。
- 工具输入 / 输出文本域补充 `aria-label`，编解码模式的标签改为“编码 / 解码方式”。
- 复制按钮在非安全上下文增加 `execCommand` 回退，并补充读屏状态播报。
- 图片转 Base64 重置文件输入框，修复同一文件 / 选错文件后无法再次选择的问题。
- 工具页增加错误边界：单个工具异常时降级提示，不再影响整页。
- `tauri.conf.json` 增加 `devCsp`，允许开发服务器 WebSocket 热更新连接。
- 中英文描述与 `og:` 元信息随语言切换同步更新。
- `check-i18n` 增加工具目录重复 id、非法分类/状态与缺失标签的检查。
