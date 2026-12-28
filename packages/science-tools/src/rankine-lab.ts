/**
 * 湿蒸汽朗肯循环实验室（内置饱和水与水蒸气近似物性表，无第三方依赖）。
 * 1 为凝汽器出口饱和液，2 为给水泵出口（wp = v1 (pB − pC) / ηp），
 * 3 为锅炉过热出口，4s 为等熵膨胀终点，4 为考虑汽轮机等熵效率的实际排汽。
 * 输出各状态点焓熵、循环热效率、净功、功率、蒸汽耗率、排汽干度与 T-s 图数据。
 */

export interface RankineInput {
  /** 锅炉压力 pB（MPa） */
  boilerMpa: number;
  /** 凝汽器压力 pC（MPa） */
  condenserMpa: number;
  /** 过热器出口温度 Tin（°C） */
  inletTempC: number;
  /** 汽轮机等熵效率 ηt */
  turbineEff: number;
  /** 给水泵效率 ηp */
  pumpEff: number;
  /** 蒸汽质量流量（kg/s） */
  massFlowKgs: number;
}

export interface RankineState {
  label: string;
  tempC: number;
  enthalpyKjkg: number;
  entropyKjkgk: number;
  quality: number | null;
}

export interface DomePoint {
  tempC: number;
  sf: number;
  sg: number;
}

export interface RankineResult {
  input: RankineInput;
  states: RankineState[];
  pumpWorkKjkg: number;
  turbineWorkKjkg: number;
  netWorkKjkg: number;
  heatInKjkg: number;
  heatOutKjkg: number;
  efficiency: number;
  powerKw: number;
  steamRateKgkwh: number;
  heatRateKjkwh: number;
  exhaustQuality: number | null;
  exhaustSuperheatC: number | null;
  isentropicQuality: number | null;
  dome: DomePoint[];
}

interface SatRow {
  p: number;
  ts: number;
  hf: number;
  hg: number;
  sf: number;
  sg: number;
  vf: number;
}

const CP_VAPOR = 2.08;

// 饱和水与水蒸气物性表（压力 MPa、温度 °C、焓 kJ/kg、熵 kJ/(kg·K)、比容 m³/kg）
const SAT: SatRow[] = [
  { p: 0.005, ts: 32.88, hf: 137.8, hg: 2560.8, sf: 0.4763, sg: 8.3952, vf: 0.001005 },
  { p: 0.01, ts: 45.81, hf: 191.8, hg: 2583.9, sf: 0.6492, sg: 8.1488, vf: 0.001010 },
  { p: 0.02, ts: 60.06, hf: 251.4, hg: 2608.9, sf: 0.8320, sg: 7.9073, vf: 0.001017 },
  { p: 0.05, ts: 81.32, hf: 340.5, hg: 2645.2, sf: 1.0912, sg: 7.5929, vf: 0.001030 },
  { p: 0.1, ts: 99.61, hf: 417.5, hg: 2674.9, sf: 1.3028, sg: 7.3589, vf: 0.001043 },
  { p: 0.2, ts: 120.21, hf: 504.7, hg: 2706.2, sf: 1.5302, sg: 7.1269, vf: 0.001061 },
  { p: 0.4, ts: 143.61, hf: 604.7, hg: 2738.1, sf: 1.7766, sg: 6.8955, vf: 0.001084 },
  { p: 0.6, ts: 158.83, hf: 670.4, hg: 2756.8, sf: 1.9308, sg: 6.7593, vf: 0.001101 },
  { p: 0.8, ts: 170.41, hf: 720.9, hg: 2769.1, sf: 2.0462, sg: 6.6628, vf: 0.001115 },
  { p: 1.0, ts: 179.88, hf: 762.6, hg: 2777.1, sf: 2.1381, sg: 6.5865, vf: 0.001127 },
  { p: 1.5, ts: 198.29, hf: 844.7, hg: 2791.0, sf: 2.3150, sg: 6.4448, vf: 0.001154 },
  { p: 2.0, ts: 212.38, hf: 908.5, hg: 2799.5, sf: 2.4474, sg: 6.3409, vf: 0.001177 },
  { p: 3.0, ts: 233.85, hf: 1008.3, hg: 2803.2, sf: 2.6454, sg: 6.1869, vf: 0.001216 },
  { p: 4.0, ts: 250.35, hf: 1087.4, hg: 2800.8, sf: 2.7966, sg: 6.0701, vf: 0.001252 },
  { p: 6.0, ts: 275.59, hf: 1213.9, hg: 2784.3, sf: 3.0278, sg: 5.8902, vf: 0.001319 },
  { p: 8.0, ts: 295.01, hf: 1317.1, hg: 2758.0, sf: 3.2069, sg: 5.7432, vf: 0.001384 },
  { p: 10.0, ts: 311.00, hf: 1407.6, hg: 2725.5, sf: 3.3596, sg: 5.6141, vf: 0.001452 },
];

export function satProps(pMpa: number): SatRow {
  if (!Number.isFinite(pMpa) || pMpa < SAT[0]!.p || pMpa > SAT[SAT.length - 1]!.p) throw new Error("input");
  let idx = 0;
  while (idx < SAT.length - 2 && SAT[idx + 1]!.p < pMpa) idx += 1;
  const lo = SAT[idx]!;
  const hi = SAT[idx + 1]!;
  const f = Math.log(pMpa / lo.p) / Math.log(hi.p / lo.p);
  const mix = (a: number, b: number): number => a + f * (b - a);
  return {
    p: pMpa,
    ts: mix(lo.ts, hi.ts),
    hf: mix(lo.hf, hi.hf),
    hg: mix(lo.hg, hi.hg),
    sf: mix(lo.sf, hi.sf),
    sg: mix(lo.sg, hi.sg),
    vf: mix(lo.vf, hi.vf),
  };
}

export function superheatedProps(pMpa: number, tempC: number): { h: number; s: number; ts: number } {
  const sat = satProps(pMpa);
  if (tempC < sat.ts - 1e-6) throw new Error("input");
  const tk = tempC + 273.15;
  const tsk = sat.ts + 273.15;
  return {
    h: sat.hg + CP_VAPOR * (tempC - sat.ts),
    s: sat.sg + CP_VAPOR * Math.log(tk / tsk),
    ts: sat.ts,
  };
}

export function rankineDome(steps = 48): DomePoint[] {
  const out: DomePoint[] = [];
  const pMin = SAT[0]!.p;
  const pMax = SAT[SAT.length - 1]!.p;
  for (let i = 0; i <= steps; i += 1) {
    const p = pMin * Math.pow(pMax / pMin, i / steps);
    const s = satProps(p);
    out.push({ tempC: s.ts, sf: s.sf, sg: s.sg });
  }
  return out;
}

export function solveRankine(input: RankineInput): RankineResult {
  const { boilerMpa, condenserMpa, inletTempC, turbineEff, pumpEff, massFlowKgs } = input;
  const nums = [boilerMpa, condenserMpa, inletTempC, turbineEff, pumpEff, massFlowKgs];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (condenserMpa < 0.005 || condenserMpa > 2) throw new Error("input");
  if (boilerMpa <= condenserMpa + 1e-6 || boilerMpa > 10) throw new Error("input");
  if (turbineEff <= 0 || turbineEff > 1 || pumpEff <= 0 || pumpEff > 1) throw new Error("input");
  if (massFlowKgs <= 0 || massFlowKgs > 10000) throw new Error("input");
  const satB = satProps(boilerMpa);
  if (inletTempC <= satB.ts + 0.5 || inletTempC > 600) throw new Error("input");

  const satC = satProps(condenserMpa);
  const h1 = satC.hf;
  const s1 = satC.sf;
  const pumpIdeal = satC.vf * (boilerMpa - condenserMpa) * 1000;
  const pumpWorkKjkg = pumpIdeal / pumpEff;
  const h2 = h1 + pumpWorkKjkg;
  const s2 = s1;

  const state3 = superheatedProps(boilerMpa, inletTempC);
  const h3 = state3.h;
  const s3 = state3.s;

  let h4s: number;
  let isentropicQuality: number | null;
  if (s3 <= satC.sg) {
    isentropicQuality = (s3 - satC.sf) / (satC.sg - satC.sf);
    if (isentropicQuality < 0) throw new Error("input");
    h4s = satC.hf + isentropicQuality * (satC.hg - satC.hf);
  } else {
    isentropicQuality = null;
    const t4sK = (satC.ts + 273.15) * Math.exp((s3 - satC.sg) / CP_VAPOR);
    h4s = satC.hg + CP_VAPOR * (t4sK - (satC.ts + 273.15));
  }
  const turbineWorkKjkg = turbineEff * (h3 - h4s);
  const h4 = h3 - turbineWorkKjkg;
  if (h4 < satC.hf) throw new Error("input");

  let exhaustQuality: number | null;
  let exhaustSuperheatC: number | null;
  let s4: number;
  let t4: number;
  if (h4 >= satC.hg) {
    exhaustQuality = null;
    exhaustSuperheatC = (h4 - satC.hg) / CP_VAPOR;
    t4 = satC.ts + exhaustSuperheatC;
    s4 = satC.sg + CP_VAPOR * Math.log((t4 + 273.15) / (satC.ts + 273.15));
  } else {
    exhaustQuality = (h4 - satC.hf) / (satC.hg - satC.hf);
    exhaustSuperheatC = null;
    t4 = satC.ts;
    s4 = satC.sf + exhaustQuality * (satC.sg - satC.sf);
  }

  const heatInKjkg = h3 - h2;
  const heatOutKjkg = h4 - h1;
  const netWorkKjkg = turbineWorkKjkg - pumpWorkKjkg;
  const efficiency = netWorkKjkg / heatInKjkg;
  const powerKw = massFlowKgs * netWorkKjkg;

  const states: RankineState[] = [
    { label: "1", tempC: satC.ts, enthalpyKjkg: h1, entropyKjkgk: s1, quality: 0 },
    { label: "2", tempC: satC.ts, enthalpyKjkg: h2, entropyKjkgk: s2, quality: 0 },
    { label: "3", tempC: inletTempC, enthalpyKjkg: h3, entropyKjkgk: s3, quality: null },
    { label: "4", tempC: t4, enthalpyKjkg: h4, entropyKjkgk: s4, quality: exhaustQuality },
  ];

  return {
    input,
    states,
    pumpWorkKjkg,
    turbineWorkKjkg,
    netWorkKjkg,
    heatInKjkg,
    heatOutKjkg,
    efficiency,
    powerKw,
    steamRateKgkwh: netWorkKjkg > 1e-9 ? 3600 / netWorkKjkg : NaN,
    heatRateKjkwh: efficiency > 1e-9 ? 3600 / efficiency : NaN,
    exhaustQuality,
    exhaustSuperheatC,
    isentropicQuality,
    dome: rankineDome(),
  };
}
