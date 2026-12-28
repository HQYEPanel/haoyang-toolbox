/**
 * 钢筋混凝土矩形截面受扭与剪扭承载力实验室。
 * 纯扭模式按矩形截面开裂扭矩 Tcr = 0.7 ft Wt 与受扭承载力
 * Tu = 0.35 ft Wt + 1.2 sqrt(ζ) fyv Ast1 Acor / s 计算，
 * 其中 Wt = b²(3h − b)/6、Acor = bcor hcor、ucor = 2(bcor + hcor)，
 * 配筋强度比 ζ = fy Astl s / (fyv Ast1 ucor) 限 0.6 至 1.7。
 * 剪扭模式另按剪扭相关性系数 βt 折减混凝土项（Vc = 0.7 (1.5 − βt) ft b h0），
 * 并分别验算受剪与受扭利用率；最小受扭纵筋配筋率按
 * ρtl,min = 0.6 sqrt(T / (V b)) ft / fy 计算（T/(V b) 超过 2 取 2，纯扭按 2 取）；
 * 同时给出截面限制条件与最小配箍率要求。
 */

export type TorsionMode = "pure" | "shearTorsion";

export interface TorsionInput {
  mode: TorsionMode;
  /** 截面短边 b（mm） */
  bMm: number;
  /** 截面长边 h（mm） */
  hMm: number;
  /** 箍筋中心线至截面边缘保护层 c（mm） */
  coverMm: number;
  /** 截面有效高度 h0（mm） */
  h0Mm: number;
  /** 混凝土轴心抗拉强度设计值 ft（MPa） */
  ftMpa: number;
  /** 混凝土轴心抗压强度设计值 fc（MPa） */
  fcMpa: number;
  /** 箍筋抗拉强度设计值 fyv（MPa） */
  fyvMpa: number;
  /** 纵筋抗拉强度设计值 fy（MPa） */
  fyMpa: number;
  /** 单肢封闭受扭箍筋面积 Ast1（mm²） */
  stirrupAreaMm2: number;
  /** 箍筋间距 s（mm） */
  stirrupSpacingMm: number;
  /** 受扭纵筋总截面积 Astl（mm²） */
  longAreaMm2: number;
  /** 扭矩设计值 T（kN·m） */
  torqueKnm: number;
  /** 剪力设计值 V（kN，纯扭模式忽略） */
  shearKn: number;
}

export interface TorsionResult {
  input: TorsionInput;
  mode: TorsionMode;
  wtMm3: number;
  acorMm2: number;
  ucorMm: number;
  zeta: number;
  zetaEff: number;
  zetaClamped: boolean;
  betaT: number | null;
  tCrKnm: number;
  tConcreteKnm: number;
  tSteelKnm: number;
  tCapacityKnm: number;
  tLimitKnm: number;
  tUtil: number | null;
  vConcreteKn: number | null;
  vSteelKn: number | null;
  vCapacityKn: number | null;
  vLimitKn: number | null;
  vUtil: number | null;
  util: number;
  controlling: "torsion" | "shear";
  rhoSv: number;
  rhoSvMin: number;
  rhoTl: number;
  rhoTlMin: number;
  rebarOk: boolean;
  sectionOk: boolean;
  pass: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function solveTorsion(input: TorsionInput): TorsionResult {
  const {
    mode, bMm, hMm, coverMm, h0Mm, ftMpa, fcMpa, fyvMpa, fyMpa,
    stirrupAreaMm2, stirrupSpacingMm, longAreaMm2, torqueKnm, shearKn,
  } = input;
  const nums = [
    bMm, hMm, coverMm, h0Mm, ftMpa, fcMpa, fyvMpa, fyMpa,
    stirrupAreaMm2, stirrupSpacingMm, longAreaMm2, torqueKnm, shearKn,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (mode !== "pure" && mode !== "shearTorsion") throw new Error("input");
  if (bMm < 150 || bMm > 2000 || hMm < bMm || hMm > 3000) throw new Error("input");
  if (coverMm < 15 || coverMm > 100 || 2 * coverMm >= Math.min(bMm, hMm) - 50) throw new Error("input");
  if (h0Mm < 50 || h0Mm >= hMm) throw new Error("input");
  if (ftMpa < 0.5 || ftMpa > 5 || fcMpa < 5 || fcMpa > 80) throw new Error("input");
  if (fyvMpa < 100 || fyvMpa > 600 || fyMpa < 200 || fyMpa > 600) throw new Error("input");
  if (stirrupAreaMm2 < 10 || stirrupAreaMm2 > 2000) throw new Error("input");
  if (stirrupSpacingMm < 50 || stirrupSpacingMm > 400) throw new Error("input");
  if (longAreaMm2 < 100 || longAreaMm2 > 50000) throw new Error("input");
  if (torqueKnm <= 0 || torqueKnm > 5000) throw new Error("input");
  if (shearKn < 0 || shearKn > 20000) throw new Error("input");
  if (mode === "shearTorsion" && shearKn <= 0) throw new Error("input");

  const bcor = bMm - 2 * coverMm;
  const hcor = hMm - 2 * coverMm;
  const acorMm2 = bcor * hcor;
  const ucorMm = 2 * (bcor + hcor);
  const wtMm3 = (bMm * bMm * (3 * hMm - bMm)) / 6;
  const zeta = (fyMpa * longAreaMm2 * stirrupSpacingMm) / (fyvMpa * stirrupAreaMm2 * ucorMm);
  const zetaEff = clamp(zeta, 0.6, 1.7);
  const zetaClamped = Math.abs(zeta - zetaEff) > 1e-9;

  const tCrKnm = (0.7 * ftMpa * wtMm3) / 1e6;
  const tLimitKnm = (0.2 * fcMpa * wtMm3) / 1e6;
  const tSteelKnm = (1.2 * Math.sqrt(zetaEff) * fyvMpa * stirrupAreaMm2 * acorMm2) / stirrupSpacingMm / 1e6;
  const vLimitKn = (0.25 * fcMpa * bMm * h0Mm) / 1e3;

  let betaT: number | null = null;
  let tConcreteKnm: number;
  let vConcreteKn: number | null = null;
  let vSteelKn: number | null = null;
  let vCapacityKn: number | null = null;
  let vUtil: number | null = null;

  if (mode === "pure") {
    tConcreteKnm = (0.35 * ftMpa * wtMm3) / 1e6;
  } else {
    const ratio = (shearKn * 1e3 * wtMm3) / (torqueKnm * 1e6 * bMm * h0Mm);
    betaT = clamp(1.5 / (1 + 0.5 * ratio), 0.5, 1.0);
    tConcreteKnm = (0.35 * betaT * ftMpa * wtMm3) / 1e6;
    vConcreteKn = (0.7 * (1.5 - betaT) * ftMpa * bMm * h0Mm) / 1e3;
    vSteelKn = (fyvMpa * 2 * stirrupAreaMm2 * h0Mm) / stirrupSpacingMm / 1e3;
    vCapacityKn = vConcreteKn + vSteelKn;
    vUtil = shearKn / vCapacityKn;
  }

  const tCapacityKnm = tConcreteKnm + tSteelKnm;
  const tUtil = torqueKnm / tCapacityKnm;
  const util = Math.max(tUtil, vUtil ?? 0);
  const controlling: "torsion" | "shear" = vUtil !== null && vUtil > tUtil ? "shear" : "torsion";

  const rhoSv = stirrupAreaMm2 / (bMm * stirrupSpacingMm);
  const rhoSvMin = (0.28 * ftMpa) / fyvMpa;
  const rhoTl = longAreaMm2 / (bMm * hMm);
  // GB 50010 式 (9.2.5)：ρtl,min = 0.6 sqrt(T/(V b)) ft / fy，T/(V b) 大于 2 取 2；纯扭无剪力按 2 取
  const tvRatio = mode === "pure" ? 2 : Math.min(2, (torqueKnm * 1e3) / (shearKn * bMm));
  const rhoTlMin = (0.6 * Math.sqrt(tvRatio) * ftMpa) / fyMpa;
  const rebarOk = rhoSv >= rhoSvMin && rhoTl >= rhoTlMin;
  const sectionOk = tCapacityKnm <= tLimitKnm + 1e-9 && (vLimitKn === null || vCapacityKn! <= vLimitKn + 1e-9);
  const pass = util <= 1 && rebarOk && sectionOk;

  return {
    input,
    mode,
    wtMm3,
    acorMm2,
    ucorMm,
    zeta,
    zetaEff,
    zetaClamped,
    betaT,
    tCrKnm,
    tConcreteKnm,
    tSteelKnm,
    tCapacityKnm,
    tLimitKnm,
    tUtil,
    vConcreteKn,
    vSteelKn,
    vCapacityKn,
    vLimitKn,
    vUtil,
    util,
    controlling,
    rhoSv,
    rhoSvMin,
    rhoTl,
    rhoTlMin,
    rebarOk,
    sectionOk,
    pass,
  };
}
