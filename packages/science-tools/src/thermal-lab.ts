/**
 * 一维瞬态热传导实验室：无限大平板的一维导热问题，全隐式（向后欧拉）有限差分求解，无条件稳定且单调。
 * 边界可为第一类（Dirichlet，固定温度）或绝热（Neumann，零热流）。
 */

export type ThermalBoundary = "dirichlet" | "adiabatic";

export interface ThermalInput {
  /** 导热系数 k（W/(m·K)） */
  conductivity: number;
  /** 密度 ρ（kg/m³） */
  density: number;
  /** 比热容 cp（J/(kg·K)） */
  specificHeat: number;
  /** 平板厚度 L（m） */
  thickness: number;
  /** 初始均匀温度（°C） */
  initialTemp: number;
  /** 左表面温度（°C），左边界为 Dirichlet 时使用 */
  leftTemp: number;
  /** 右表面温度（°C），右边界为 Dirichlet 时使用 */
  rightTemp: number;
  leftBoundary: ThermalBoundary;
  rightBoundary: ThermalBoundary;
  /** 总时长（s） */
  duration: number;
  /** 空间节点数（11–81，含两端） */
  nodes: number;
  /** 输出温度剖面快照数（5–41，含初始时刻与终了时刻）；每个快照间隔 24 个隐式时间步 */
  snapshots?: number;
}

export interface ThermalProfilePoint {
  /** 位置 x（m） */
  x: number;
  /** 温度（°C） */
  temp: number;
}

export interface ThermalSnapshot {
  time: number;
  /** 傅里叶数 Fo = αt/L² */
  fourier: number;
  profile: ThermalProfilePoint[];
  centerTemp: number;
  minTemp: number;
  maxTemp: number;
}

export interface ThermalResult {
  /** 热扩散率 α = k/(ρcp)（m²/s） */
  alpha: number;
  dx: number;
  dt: number;
  steps: number;
  /** 终了时刻的傅里叶数 αt/L² */
  fourier: number;
  /** 时间步网格傅里叶数 αΔt/dx² */
  gridFourier: number;
  snapshots: ThermalSnapshot[];
  final: ThermalSnapshot;
  /** 稳态温度分布（双 Dirichlet 为线性分布，单侧 Dirichlet 为均匀温度） */
  steady: ThermalProfilePoint[];
  /** 终了时刻左表面流入热流（W/m²），绝热为 0 */
  fluxLeft: number;
  /** 终了时刻右表面流出热流（W/m²），绝热为 0 */
  fluxRight: number;
}

function validateInput(input: ThermalInput): { nodes: number; snapshots: number } {
  const nums = [
    input.conductivity,
    input.density,
    input.specificHeat,
    input.thickness,
    input.initialTemp,
    input.leftTemp,
    input.rightTemp,
    input.duration,
    input.nodes,
  ];
  if (nums.some((v) => typeof v !== "number" || !Number.isFinite(v))) throw new Error("input");
  if (input.conductivity <= 0 || input.conductivity > 500) throw new Error("input");
  if (input.density < 100 || input.density > 25000) throw new Error("input");
  if (input.specificHeat < 100 || input.specificHeat > 5000) throw new Error("input");
  if (input.thickness < 0.001 || input.thickness > 10) throw new Error("input");
  for (const t of [input.initialTemp, input.leftTemp, input.rightTemp]) {
    if (t < -200 || t > 3000) throw new Error("input");
  }
  if (input.duration <= 0 || input.duration > 2e9) throw new Error("input");
  if (input.leftBoundary !== "dirichlet" && input.leftBoundary !== "adiabatic") {
    throw new Error("input");
  }
  if (input.rightBoundary !== "dirichlet" && input.rightBoundary !== "adiabatic") throw new Error("input");
  if (!Number.isInteger(input.nodes) || input.nodes < 11 || input.nodes > 81) throw new Error("input");
  const snapshots = input.snapshots ?? 25;
  if (!Number.isInteger(snapshots) || snapshots < 5 || snapshots > 41) throw new Error("input");
  return { nodes: input.nodes, snapshots };
}

/** Thomas 算法求解三对角方程组：lower[i]·x[i-1] + diag[i]·x[i] + upper[i]·x[i+1] = rhs[i]。 */
function solveTridiagonal(lower: number[], diag: number[], upper: number[], rhs: number[]): number[] {
  const n = diag.length;
  const c = new Array<number>(n).fill(0);
  const d = new Array<number>(n).fill(0);
  c[0] = upper[0]! / diag[0]!;
  d[0] = rhs[0]! / diag[0]!;
  for (let i = 1; i < n; i += 1) {
    const denom = diag[i]! - lower[i]! * c[i - 1]!;
    if (Math.abs(denom) < 1e-14) throw new Error("input");
    c[i] = i < n - 1 ? upper[i]! / denom : 0;
    d[i] = (rhs[i]! - lower[i]! * d[i - 1]!) / denom;
  }
  const x = new Array<number>(n).fill(0);
  x[n - 1] = d[n - 1]!;
  for (let i = n - 2; i >= 0; i -= 1) x[i] = d[i]! - c[i]! * x[i + 1]!;
  return x;
}

export function solveThermal(input: ThermalInput): ThermalResult {
  const { nodes, snapshots } = validateInput(input);
  const alpha = input.conductivity / (input.density * input.specificHeat);
  const dx = input.thickness / (nodes - 1);
  const steps = (snapshots - 1) * 24;
  const dt = input.duration / steps;
  const r = (alpha * dt) / (dx * dx);
  const gridFourier = (alpha * dt) / (dx * dx);

  const x = Array.from({ length: nodes }, (_, i) => i * dx);
  let temp = new Array<number>(nodes).fill(input.initialTemp);
  const leftFixed = input.leftBoundary === "dirichlet";
  const rightFixed = input.rightBoundary === "dirichlet";
  if (leftFixed) temp[0] = input.leftTemp;
  if (rightFixed) temp[nodes - 1] = input.rightTemp;

  const fixedTemp: (number | null)[] = new Array<number | null>(nodes).fill(null);
  if (leftFixed) fixedTemp[0] = input.leftTemp;
  if (rightFixed) fixedTemp[nodes - 1] = input.rightTemp;
  const unknown: number[] = [];
  for (let i = 0; i < nodes; i += 1) if (fixedTemp[i] === null) unknown.push(i);
  const posOf = new Map<number, number>();
  unknown.forEach((node, idx) => posOf.set(node, idx));

  const makeSnapshot = (time: number): ThermalSnapshot => {
    const profile = temp.map((value, i) => ({ x: x[i]!, temp: value }));
    const centerIndex = Math.floor((nodes - 1) / 2);
    return {
      time,
      fourier: (alpha * time) / (input.thickness * input.thickness),
      profile,
      centerTemp: temp[centerIndex]!,
      minTemp: Math.min(...temp),
      maxTemp: Math.max(...temp),
    };
  };

  const outSnapshots: ThermalSnapshot[] = [makeSnapshot(0)];
  const nUnknown = unknown.length;
  for (let step = 1; step <= steps; step += 1) {
    const lower = new Array<number>(nUnknown).fill(0);
    const diag = new Array<number>(nUnknown).fill(1 + 2 * r);
    const upper = new Array<number>(nUnknown).fill(0);
    const rhs = new Array<number>(nUnknown).fill(0);
    for (let u = 0; u < nUnknown; u += 1) {
      const i = unknown[u]!;
      rhs[u] = temp[i]!;
      // 左右邻居
      for (const dir of [-1, 1]) {
        const nb = i + dir;
        if (nb < 0 || nb >= nodes) {
          // 绝热外推：界面外镜像节点温度等于当前节点
          diag[u] = diag[u]! - r;
          continue;
        }
        if (posOf.has(nb)) {
          const v = posOf.get(nb)!;
          if (v < u) lower[u] = -r;
          else upper[u] = -r;
        } else {
          // Dirichlet 固定边界已知温度移到右端
          rhs[u] = rhs[u]! + r * fixedTemp[nb]!;
        }
      }
    }
    const solved = solveTridiagonal(lower, diag, upper, rhs);
    const next = temp.slice();
    for (let u = 0; u < nUnknown; u += 1) next[unknown[u]!] = solved[u]!;
    temp = next;
    if (step % 24 === 0) outSnapshots.push(makeSnapshot(step * dt));
  }

  // 稳态分布
  const steady: ThermalProfilePoint[] = [];
  if (leftFixed && rightFixed) {
    for (let i = 0; i < nodes; i += 1) {
      steady.push({ x: x[i]!, temp: input.leftTemp + ((input.rightTemp - input.leftTemp) * i) / (nodes - 1) });
    }
  } else if (leftFixed) {
    for (let i = 0; i < nodes; i += 1) steady.push({ x: x[i]!, temp: input.leftTemp });
  } else if (rightFixed) {
    for (let i = 0; i < nodes; i += 1) steady.push({ x: x[i]!, temp: input.rightTemp });
  } else {
    for (let i = 0; i < nodes; i += 1) steady.push({ x: x[i]!, temp: input.initialTemp });
  }

  const fluxLeft = leftFixed ? (input.conductivity * (temp[0]! - temp[1]!)) / dx : 0;
  const fluxRight = rightFixed ? (input.conductivity * (temp[nodes - 2]! - temp[nodes - 1]!)) / dx : 0;
  const finalSnap = outSnapshots[outSnapshots.length - 1]!;
  return {
    alpha,
    dx,
    dt,
    steps,
    fourier: finalSnap.fourier,
    gridFourier,
    snapshots: outSnapshots,
    final: finalSnap,
    steady,
    fluxLeft,
    fluxRight,
  };
}
