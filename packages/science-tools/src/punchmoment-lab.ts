/**
 * 板柱节点冲切不平衡弯矩实验室（ACI 318 偏心剪应力模型，SI 单位，内柱/矩形临界截面）：
 * - 临界截面取距柱边 d/2 的矩形：b1 = c1 + d（沿弯矩/偏心方向），b2 = c2 + d；周长 b_o = 2(b1 + b2)；
 * - 竖向冲切名义剪应力：v_c = min[0.33, 0.17(1 + 2/β), 0.083(2 + α_s·d/b_o)]·√f'c（MPa），β = 柱长边/短边；
 * - 不平衡弯矩通过偏心剪应力传递：γ_v = 1 − 1/[1 + (2/3)√(b1/b2)]，γ_m = 1 − γ_v；
 * - 等效极惯性矩 J_c = d·b1³/6 + b1·d³/6 + d·b2·b1²/2（mm⁴）；
 * - 直接剪应力 v_V = V_u/(b_o·d)，弯矩剪应力 v_M = γ_v·M_u·(b1/2)/J_c；
 * - 最大/最小剪应力 v_max = v_V + v_M、v_min = v_V − v_M，验算 v_max ≤ φ·v_c。
 */

export interface PunchMomentInput {
  /** 沿不平衡弯矩（偏心）方向柱边长 c1（mm，200–2000） */
  c1Mm: number;
  /** 垂直方向柱边长 c2（mm，200–2000） */
  c2Mm: number;
  /** 板有效高度 d（mm，80–600） */
  dMm: number;
  /** 混凝土抗压强度 f'c（MPa，15–80） */
  fcMpa: number;
  /** 竖向剪力设计值 V_u（kN） */
  vuKn: number;
  /** 不平衡弯矩设计值 M_u（kN·m） */
  muKnm: number;
  /** 强度折减系数 φ（0.6–0.9） */
  phi: number;
  /** 柱位置系数 α_s：内柱 40、边柱 30、角柱 20 */
  alphaS: number;
}

export interface PunchMomentResult {
  input: PunchMomentInput;
  b1Mm: number;
  b2Mm: number;
  boMm: number;
  beta: number;
  /** 三项名义剪应力限值（MPa） */
  vcTerms: { one: number; two: number; three: number };
  vcMpa: number;
  phiVcMpa: number;
  gammaV: number;
  gammaM: number;
  jcMm4: number;
  stressDirectMpa: number;
  stressMomentMpa: number;
  vMaxMpa: number;
  vMinMpa: number;
  util: number;
  pass: boolean;
}

export function solvePunchMoment(input: PunchMomentInput): PunchMomentResult {
  const { c1Mm: c1, c2Mm: c2, dMm: d, fcMpa: fc, vuKn: vu, muKnm: mu, phi, alphaS } = input;
  const nums = [c1, c2, d, fc, vu, mu, phi, alphaS];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (c1 < 200 || c1 > 2000 || c2 < 200 || c2 > 2000) throw new Error("input");
  if (d < 80 || d > 600) throw new Error("input");
  if (fc < 15 || fc > 80) throw new Error("input");
  if (vu <= 0 || vu > 5000) throw new Error("input");
  if (mu < 0 || mu > 5000) throw new Error("input");
  if (phi < 0.6 || phi > 0.9) throw new Error("input");
  if (alphaS < 20 || alphaS > 40) throw new Error("input");

  const b1 = c1 + d;
  const b2 = c2 + d;
  const bo = 2 * (b1 + b2);
  const beta = Math.max(c1, c2) / Math.min(c1, c2);
  const rootFc = Math.sqrt(fc);
  const term1 = 0.33 * rootFc;
  const term2 = 0.17 * (1 + 2 / beta) * rootFc;
  const term3 = 0.083 * (2 + (alphaS * d) / bo) * rootFc;
  const vc = Math.min(term1, term2, term3);
  const phiVc = phi * vc;

  const gammaV = 1 - 1 / (1 + (2 / 3) * Math.sqrt(b1 / b2));
  const gammaM = 1 - gammaV;
  const jc = (d * b1 ** 3) / 6 + (b1 * d ** 3) / 6 + (d * b2 * b1 * b1) / 2;

  const vV = (vu * 1000) / (bo * d);
  const vM = (gammaV * mu * 1e6 * (b1 / 2)) / jc;
  const vMax = vV + vM;
  const vMin = vV - vM;
  const util = vMax / phiVc;

  return {
    input,
    b1Mm: b1,
    b2Mm: b2,
    boMm: bo,
    beta,
    vcTerms: { one: term1, two: term2, three: term3 },
    vcMpa: vc,
    phiVcMpa: phiVc,
    gammaV,
    gammaM,
    jcMm4: jc,
    stressDirectMpa: vV,
    stressMomentMpa: vM,
    vMaxMpa: vMax,
    vMinMpa: vMin,
    util,
    pass: util <= 1 + 1e-9,
  };
}
