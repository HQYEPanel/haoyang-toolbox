/**
 * 混凝土冲切与受剪实验室。
 * 冲切（板柱节点）：Fl ≤ 0.7 βh ft η Um h0，η = min(η1, η2)，
 * η1 = 0.4 + 1.2/βs（βs 为长边/短边并夹在 2 至 4），η2 = 0.5 + αs h0/(4 Um)，
 * Um = 2(c1 + c2 + 2 h0)，βh 为截面高度影响系数。
 * 受剪（梁斜截面）：V ≤ αcv ft b h0 + fyv Asv h0 / s，αcv = 0.7（均布）或 1.75/(λ+1)（集中荷载，λ 限制在 1.5 至 3），
 * 并验算截面限制条件 V ≤ 0.25 fc b h0 与最小配箍率 ρsv ≥ 0.24 ft/fyv。
 */

export type PunchMode = "punching" | "beam";
export type ColumnPosition = "middle" | "edge" | "corner";

export interface PunchInput {
  mode: PunchMode;
  /** 柱截面长边 c1（mm） */
  colC1Mm: number;
  /** 柱截面短边 c2（mm） */
  colC2Mm: number;
  colType: ColumnPosition;
  /** 板厚（mm） */
  slabThicknessMm: number;
  /** 板或梁有效高度 h0（mm） */
  effectiveDepthMm: number;
  /** 混凝土轴心抗拉强度设计值 ft（MPa） */
  ftMpa: number;
  /** 冲切局部荷载设计值 Fl（kN） */
  loadKn: number;
  /** 梁宽 b（mm） */
  beamWidthMm: number;
  /** 梁高 h（mm） */
  beamHeightMm: number;
  /** 混凝土轴心抗压强度设计值 fc（MPa） */
  fcMpa: number;
  /** 梁剪力设计值 V（kN） */
  shearKn: number;
  concentrated: boolean;
  /** 剪跨比 λ = a/h0 */
  shearSpanRatio: number;
  /** 箍筋肢数 */
  stirrupLegs: number;
  /** 单肢箍筋面积（mm²） */
  stirrupAreaMm2: number;
  /** 箍筋间距 s（mm） */
  stirrupSpacingMm: number;
  /** 箍筋抗拉强度设计值 fyv（MPa） */
  fyvMpa: number;
}

export interface PunchResult {
  input: PunchInput;
  mode: PunchMode;
  betaS: number | null;
  alphaS: number | null;
  um: number | null;
  eta1: number | null;
  eta2: number | null;
  eta: number | null;
  betaH: number | null;
  capacityKn: number;
  loadKn: number;
  util: number;
  passes: boolean;
  alphaCv: number | null;
  concreteKn: number | null;
  stirrupKn: number | null;
  sectionLimitKn: number | null;
  stirrupRatio: number | null;
  minStirrupRatio: number | null;
  ratioOk: boolean | null;
  sectionOk: boolean | null;
}

export function solvePunch(input: PunchInput): PunchResult {
  const {
    mode,
    colC1Mm,
    colC2Mm,
    colType,
    slabThicknessMm,
    effectiveDepthMm,
    ftMpa,
    loadKn,
    beamWidthMm,
    beamHeightMm,
    fcMpa,
    shearKn,
    concentrated,
    shearSpanRatio,
    stirrupLegs,
    stirrupAreaMm2,
    stirrupSpacingMm,
    fyvMpa,
  } = input;
  const all = [
    colC1Mm,
    colC2Mm,
    slabThicknessMm,
    effectiveDepthMm,
    ftMpa,
    loadKn,
    beamWidthMm,
    beamHeightMm,
    fcMpa,
    shearKn,
    shearSpanRatio,
    stirrupLegs,
    stirrupAreaMm2,
    stirrupSpacingMm,
    fyvMpa,
  ];
  if (all.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (mode !== "punching" && mode !== "beam") throw new Error("input");

  if (mode === "punching") {
    if (colC1Mm < 100 || colC1Mm > 3000 || colC2Mm < 100 || colC2Mm > 3000) throw new Error("input");
    if (slabThicknessMm < 60 || slabThicknessMm > 2000) throw new Error("input");
    if (effectiveDepthMm < 40 || effectiveDepthMm > 1500 || effectiveDepthMm >= slabThicknessMm) {
      throw new Error("input");
    }
    if (ftMpa < 0.5 || ftMpa > 10) throw new Error("input");
    if (loadKn <= 0 || loadKn > 200000) throw new Error("input");
    if (colType !== "middle" && colType !== "edge" && colType !== "corner") throw new Error("input");

    const longSide = Math.max(colC1Mm, colC2Mm);
    const shortSide = Math.min(colC1Mm, colC2Mm);
    const rawBeta = longSide / shortSide;
    const betaS = Math.min(4, Math.max(2, rawBeta));
    const alphaS = colType === "middle" ? 40 : colType === "edge" ? 30 : 20;
    const um = 2 * (colC1Mm + colC2Mm + 2 * effectiveDepthMm);
    const eta1 = 0.4 + 1.2 / betaS;
    const eta2 = 0.5 + (alphaS * effectiveDepthMm) / (4 * um);
    const eta = Math.min(eta1, eta2);
    const betaH = slabThicknessMm <= 800 ? 1 : Math.pow(800 / slabThicknessMm, 0.25);
    const capacityKn = (0.7 * betaH * ftMpa * eta * um * effectiveDepthMm) / 1000;
    const util = loadKn / capacityKn;
    return {
      input,
      mode,
      betaS,
      alphaS,
      um,
      eta1,
      eta2,
      eta,
      betaH,
      capacityKn,
      loadKn,
      util,
      passes: util <= 1.0000001,
      alphaCv: null,
      concreteKn: null,
      stirrupKn: null,
      sectionLimitKn: null,
      stirrupRatio: null,
      minStirrupRatio: null,
      ratioOk: null,
      sectionOk: null,
    };
  }

  if (beamWidthMm < 100 || beamWidthMm > 2000) throw new Error("input");
  if (beamHeightMm < 150 || beamHeightMm > 3000) throw new Error("input");
  if (effectiveDepthMm < 100 || effectiveDepthMm >= beamHeightMm) throw new Error("input");
  if (fcMpa < 5 || fcMpa > 100) throw new Error("input");
  if (ftMpa < 0.5 || ftMpa > 10) throw new Error("input");
  if (shearKn <= 0 || shearKn > 100000) throw new Error("input");
  if (!Number.isInteger(stirrupLegs) || stirrupLegs < 1 || stirrupLegs > 6) throw new Error("input");
  if (stirrupAreaMm2 < 5 || stirrupAreaMm2 > 2000) throw new Error("input");
  if (stirrupSpacingMm < 50 || stirrupSpacingMm > 1000) throw new Error("input");
  if (fyvMpa < 100 || fyvMpa > 600) throw new Error("input");
  if (concentrated && (shearSpanRatio < 1 || shearSpanRatio > 3)) throw new Error("input");

  // GB 50010 第 6.3.4 条：计算剪跨比 λ 小于 1.5 取 1.5，大于 3 取 3
  const lambdaEff = Math.min(3, Math.max(1.5, shearSpanRatio));
  const alphaCv = concentrated ? 1.75 / (lambdaEff + 1) : 0.7;
  const concreteKn = (alphaCv * ftMpa * beamWidthMm * effectiveDepthMm) / 1000;
  const asv = stirrupLegs * stirrupAreaMm2;
  const stirrupKn = (fyvMpa * asv * effectiveDepthMm) / stirrupSpacingMm / 1000;
  const capacityKn = concreteKn + stirrupKn;
  const sectionLimitKn = (0.25 * fcMpa * beamWidthMm * effectiveDepthMm) / 1000;
  const util = shearKn / capacityKn;
  const sectionOk = shearKn <= sectionLimitKn * 1.0000001;
  const stirrupRatio = asv / (beamWidthMm * stirrupSpacingMm);
  const minStirrupRatio = (0.24 * ftMpa) / fyvMpa;
  const ratioOk = stirrupRatio >= minStirrupRatio * 0.9999999;
  return {
    input,
    mode,
    betaS: null,
    alphaS: null,
    um: null,
    eta1: null,
    eta2: null,
    eta: null,
    betaH: null,
    capacityKn,
    loadKn: shearKn,
    util,
    passes: util <= 1.0000001 && sectionOk && ratioOk,
    alphaCv,
    concreteKn,
    stirrupKn,
    sectionLimitKn,
    stirrupRatio,
    minStirrupRatio,
    ratioOk,
    sectionOk,
  };
}
