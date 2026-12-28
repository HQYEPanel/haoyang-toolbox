/**
 * 预应力混凝土受弯构件实验室（纯函数）：
 * - 矩形截面 b×h，换算截面面积 A = b·h、弹性抵抗矩 W = b·h²/6、惯性矩 I = b·h³/12；
 * - 有效预应力 σpe = σcon − σl，有效预压力 Np = σpe·Ap；
 * - 混凝土法向应力（压为正）：下缘 σpc,b = Np/A + Np·ep/W，上缘 σpc,t = Np/A − Np·ep/W；
 * - 消压弯矩 M0 = σpc,b·W；开裂弯矩 Mcr = (σpc,b + γ·ftk)·W，矩形截面塑性影响系数 γ 取 1.75；
 * - 使用阶段弹性应力：下缘 σb = σpc,b − M/W（外弯矩使下缘受拉），上缘 σt = σpc,t + M/W；
 * - 抗弯承载力（仅预应力筋，α1 = 1.0）：x = fpy·Ap/(fc·b)，h0 = h/2 + ep，Mu = fpy·Ap·(h0 − x/2)；
 * - 验算：抗裂 M ≤ Mcr、承载力 M ≤ Mu，利用率 = M / Mu。
 */

export interface PrestressInput {
  /** 矩形截面宽度 b（mm，150–2000） */
  bMm: number;
  /** 矩形截面高度 h（mm，250–2500） */
  hMm: number;
  /** 预应力筋面积 Ap（mm²） */
  apMm2: number;
  /** 预应力筋抗拉强度设计值 fpy（MPa） */
  fpyMpa: number;
  /** 张拉控制应力 σcon（MPa） */
  sigmaConMpa: number;
  /** 总预应力损失 σl（MPa） */
  sigmaLossMpa: number;
  /** 预应力筋合力点相对截面重心的偏心距 ep（mm，向下为正） */
  eccentricityMm: number;
  /** 混凝土抗压强度设计值 fc（MPa） */
  fcMpa: number;
  /** 混凝土轴心抗拉强度标准值 ftk（MPa） */
  ftkMpa: number;
  /** 使用阶段弯矩 M（kN·m） */
  momentKnm: number;
}

export interface PrestressResult {
  input: PrestressInput;
  areaMm2: number;
  modulusMm3: number;
  inertiaMm4: number;
  sigmaPeMpa: number;
  npKn: number;
  sigmaPcBottomMpa: number;
  sigmaPcTopMpa: number;
  decompressionMomentKnm: number;
  crackingMomentKnm: number;
  gamma: number;
  serviceBottomMpa: number;
  serviceTopMpa: number;
  elasticTensionMpa: number;
  crackOk: boolean;
  h0Mm: number;
  xMm: number;
  xRatio: number;
  muKnm: number;
  util: number;
  flexureOk: boolean;
  pass: boolean;
}

export const PRESTRESS_GAMMA = 1.75;

export function solvePrestress(input: PrestressInput): PrestressResult {
  const {
    bMm: b,
    hMm: h,
    apMm2: ap,
    fpyMpa: fpy,
    sigmaConMpa: scon,
    sigmaLossMpa: sloss,
    eccentricityMm: ep,
    fcMpa: fc,
    ftkMpa: ftk,
    momentKnm: M,
  } = input;
  const nums = [b, h, ap, fpy, scon, sloss, ep, fc, ftk, M];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (b < 150 || b > 2000) throw new Error("input");
  if (h < 250 || h > 2500) throw new Error("input");
  if (ap < 100 || ap > 20000) throw new Error("input");
  if (fpy < 800 || fpy > 2000) throw new Error("input");
  if (scon < 0.2 * fpy || scon > fpy) throw new Error("input");
  if (sloss < 0 || sloss >= scon) throw new Error("input");
  if (Math.abs(ep) > 0.4 * h) throw new Error("input");
  if (fc < 20 || fc > 80) throw new Error("input");
  if (ftk < 1.5 || ftk > 5) throw new Error("input");
  if (M < 0 || M > 1e5) throw new Error("input");

  const areaMm2 = b * h;
  const modulusMm3 = (b * h * h) / 6;
  const inertiaMm4 = (b * h * h * h) / 12;
  const sigmaPeMpa = scon - sloss;
  const npN = sigmaPeMpa * ap;
  const npKn = npN / 1000;
  const sigmaPcBottomMpa = npN / areaMm2 + (npN * ep) / modulusMm3;
  const sigmaPcTopMpa = npN / areaMm2 - (npN * ep) / modulusMm3;
  const decompressionMomentKnm = (sigmaPcBottomMpa * modulusMm3) / 1e6;
  const crackingMomentKnm = ((sigmaPcBottomMpa + PRESTRESS_GAMMA * ftk) * modulusMm3) / 1e6;

  const mNmm = M * 1e6;
  const serviceBottomMpa = sigmaPcBottomMpa - mNmm / modulusMm3;
  const serviceTopMpa = sigmaPcTopMpa + mNmm / modulusMm3;
  const elasticTensionMpa = Math.max(0, -serviceBottomMpa);
  const crackOk = M <= crackingMomentKnm + 1e-9;

  const h0Mm = h / 2 + ep;
  const xMm = (fpy * ap) / (fc * b);
  // 相对受压区高度须小于 1（否则构件无法形成有效受弯承载力，参数不合理）
  if (!(h0Mm > 0) || !(xMm > 0) || xMm >= h0Mm) throw new Error("input");
  const xRatio = xMm / h0Mm;
  const muKnm = (fpy * ap * (h0Mm - xMm / 2)) / 1e6;
  const util = M / muKnm;
  const flexureOk = M <= muKnm + 1e-9;
  const pass = crackOk && flexureOk;

  return {
    input,
    areaMm2,
    modulusMm3,
    inertiaMm4,
    sigmaPeMpa,
    npKn,
    sigmaPcBottomMpa,
    sigmaPcTopMpa,
    decompressionMomentKnm,
    crackingMomentKnm,
    gamma: PRESTRESS_GAMMA,
    serviceBottomMpa,
    serviceTopMpa,
    elasticTensionMpa,
    crackOk,
    h0Mm,
    xMm,
    xRatio,
    muKnm,
    util,
    flexureOk,
    pass,
  };
}
