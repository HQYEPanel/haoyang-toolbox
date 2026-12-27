/**
 * 传染病动力学实验室：SIR 模型（RK4 数值积分）、有效再生数、群体免疫阈值与医疗容量对比。
 * 疫苗接种者在初始时刻直接计入免疫人群，不参与传播。
 */

export interface EpidemicInput {
  /** 总人口 N */
  population: number;
  /** 初始感染者 I0 */
  initialInfected: number;
  /** 基本再生数 R0 */
  r0: number;
  /** 平均传染期（天），γ = 1 / infectiousDays */
  infectiousDays: number;
  /** 初始已接种（免疫）人数 */
  vaccinated: number;
  /** 模拟天数 */
  days: number;
  /** 医疗容量（感染人数阈值），0 表示不设阈值 */
  capacity: number;
}

export interface EpidemicPoint {
  day: number;
  susceptible: number;
  infected: number;
  recovered: number;
  /** 瞬时有效再生数 Rt = R0·S/N */
  rt: number;
}

export interface EpidemicResult {
  beta: number;
  gamma: number;
  /** 初始有效再生数 */
  rEff: number;
  /** 群体免疫阈值 1 − 1/R0（R0 ≤ 1 时为 0） */
  herdImmunity: number;
  peakInfected: number;
  peakDay: number;
  /** 累计感染人数（不含初始接种者） */
  totalInfected: number;
  /** 最终累计感染占总人口比例 */
  attackRate: number;
  finalSusceptible: number;
  finalRecovered: number;
  /** 医疗容量阈值（0 表示未设阈值） */
  capacity: number;
  capacityExceeded: boolean;
  /** 非免疫人口初始规模，用作图表纵轴上限 */
  nonImmune: number;
  curve: EpidemicPoint[];
}

export function solveEpidemic(input: EpidemicInput): EpidemicResult {
  const { population: N, initialInfected: I0, r0, infectiousDays, vaccinated, days, capacity } = input;
  for (const v of [N, I0, r0, infectiousDays, vaccinated, days, capacity]) {
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("input");
  }
  if (!Number.isInteger(N) || N < 100 || N > 1e9) throw new Error("input");
  if (I0 < 1 || I0 > N) throw new Error("input");
  if (vaccinated < 0 || vaccinated > N) throw new Error("input");
  if (I0 + vaccinated >= N) throw new Error("input");
  if (r0 < 0.1 || r0 > 20) throw new Error("input");
  if (infectiousDays < 0.2 || infectiousDays > 60) throw new Error("input");
  if (!Number.isInteger(days) || days < 5 || days > 1000) throw new Error("input");
  if (capacity < 0 || capacity > N) throw new Error("input");

  const gamma = 1 / infectiousDays;
  const beta = r0 * gamma;
  const S0 = N - vaccinated - I0;
  const R0comp = vaccinated;
  const nonImmune = N - vaccinated;

  const derivative = (s: number, i: number): [number, number, number] => {
    const infection = (beta * s * i) / N;
    return [-infection, infection - gamma * i, gamma * i];
  };

  const substeps = 20;
  const h = 1 / substeps;
  let s = S0;
  let i = I0;
  let r = R0comp;
  const curve: EpidemicPoint[] = [];
  const pushPoint = (day: number): void => {
    curve.push({
      day,
      susceptible: Math.max(0, s),
      infected: Math.max(0, i),
      recovered: Math.max(0, r - vaccinated),
      rt: (r0 * Math.max(0, s)) / N,
    });
  };
  pushPoint(0);
  for (let day = 1; day <= days; day += 1) {
    for (let k = 0; k < substeps; k += 1) {
      const k1 = derivative(s, i);
      const k2 = derivative(s + (h / 2) * k1[0], i + (h / 2) * k1[1]);
      const k3 = derivative(s + (h / 2) * k2[0], i + (h / 2) * k2[1]);
      const k4 = derivative(s + h * k3[0], i + h * k3[1]);
      s += (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      i += (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      r += (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
    }
    pushPoint(day);
  }

  let peakInfected = 0;
  let peakDay = 0;
  for (const pt of curve) {
    if (pt.infected > peakInfected) {
      peakInfected = pt.infected;
      peakDay = pt.day;
    }
  }
  const last = curve[curve.length - 1]!;
  const totalInfected = Math.max(0, N - last.susceptible - vaccinated);
  return {
    beta,
    gamma,
    rEff: r0 * S0 / N,
    herdImmunity: r0 > 1 ? 1 - 1 / r0 : 0,
    peakInfected,
    peakDay,
    totalInfected,
    attackRate: totalInfected / N,
    finalSusceptible: last.susceptible,
    finalRecovered: last.recovered,
    capacity,
    capacityExceeded: capacity > 0 && peakInfected > capacity,
    nonImmune,
    curve,
  };
}
