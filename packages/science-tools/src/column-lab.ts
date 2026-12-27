/**
 * 钢柱稳定与压弯构件实验室：Perry 公式（EN 1993-1-1 形式）柱子曲线 a/b/c/d，
 * 计算相对长细比、稳定系数 χ、轴压稳定承载力 Nb、欧拉临界力 Ncr 与压弯平面内稳定
 * 相关验算 N/Nb + βM·M/(γx·W·f·(1−0.8N/NEx'))，并生成四条柱子曲线与 N–M 相关曲线。
 */

export const COLUMN_CURVES = ["a", "b", "c", "d"] as const;
export type ColumnCurve = (typeof COLUMN_CURVES)[number];

export const CURVE_ALPHA: Record<ColumnCurve, number> = { a: 0.21, b: 0.34, c: 0.49, d: 0.76 };

export interface ColumnInput {
  /** 柱子曲线类别 */
  curve: ColumnCurve;
  /** 截面面积 A（cm²） */
  areaCm2: number;
  /** 截面回转半径 i（mm） */
  gyrationMm: number;
  /** 计算长度 L0（m） */
  lengthM: number;
  /** 钢材屈服强度 fy（MPa） */
  fyMpa: number;
  /** 弹性模量 E（GPa） */
  eGpa: number;
  /** 轴心压力设计值 N（kN） */
  axialKn: number;
  /** 端弯矩设计值 M（kN·m） */
  momentKnm: number;
  /** 毛截面模量 W（cm³） */
  modulusCm3: number;
  /** 等效弯矩系数 βm */
  betaM: number;
}

export interface ColumnResult {
  input: ColumnInput;
  slenderness: number;
  lambdaBar: number;
  lambdaPlastic: number;
  alpha: number;
  phi: number;
  chi: number;
  nbKn: number;
  ncrKn: number;
  nexPrimeKn: number;
  axialUtil: number;
  momentUtil: number;
  totalUtil: number;
  passes: boolean;
  gammaX: number;
  curves: { curve: ColumnCurve; points: { lambdaBar: number; chi: number }[] }[];
  interactionCurve: { momentKnm: number; axialKn: number }[];
}

function validateColumn(input: ColumnInput): void {
  if (!(COLUMN_CURVES as readonly string[]).includes(input.curve)) throw new Error("input");
  const nums = [
    input.areaCm2,
    input.gyrationMm,
    input.lengthM,
    input.fyMpa,
    input.eGpa,
    input.axialKn,
    input.momentKnm,
    input.modulusCm3,
    input.betaM,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.areaCm2 < 5 || input.areaCm2 > 500) throw new Error("input");
  if (input.gyrationMm < 10 || input.gyrationMm > 400) throw new Error("input");
  if (input.lengthM < 0.5 || input.lengthM > 30) throw new Error("input");
  if (input.fyMpa < 200 || input.fyMpa > 700) throw new Error("input");
  if (input.eGpa < 150 || input.eGpa > 250) throw new Error("input");
  if (input.axialKn < 0 || input.axialKn > 20000) throw new Error("input");
  if (input.momentKnm < 0 || input.momentKnm > 5000) throw new Error("input");
  if (input.modulusCm3 < 10 || input.modulusCm3 > 50000) throw new Error("input");
  if (input.betaM < 0.4 || input.betaM > 1) throw new Error("input");
}

/** 由相对长细比与缺陷系数计算稳定系数 χ（上限截断为 1）。 */
export function columnChi(lambdaBar: number, alpha: number): number {
  if (!(lambdaBar >= 0) || !Number.isFinite(alpha)) throw new Error("input");
  const phi = 0.5 * (1 + alpha * (lambdaBar - 0.2) + lambdaBar * lambdaBar);
  const root = Math.sqrt(Math.max(0, phi * phi - lambdaBar * lambdaBar));
  return Math.min(1, 1 / (phi + root));
}

/** 求解轴压稳定与压弯平面内稳定验算。 */
export function solveColumn(input: ColumnInput): ColumnResult {
  validateColumn(input);
  const eMpa = input.eGpa * 1000;
  const lambda = (input.lengthM * 1000) / input.gyrationMm;
  const lambdaBar = (lambda / Math.PI) * Math.sqrt(input.fyMpa / eMpa);
  const lambdaPlastic = Math.PI * Math.sqrt(eMpa / input.fyMpa);
  const alpha = CURVE_ALPHA[input.curve];
  const chi = columnChi(lambdaBar, alpha);
  const areaMm2 = input.areaCm2 * 100;
  const wMm3 = input.modulusCm3 * 1000;
  const nbKn = (chi * areaMm2 * input.fyMpa) / 1000;
  const ncrKn = (Math.PI * Math.PI * eMpa * areaMm2) / (lambda * lambda) / 1000;
  const nexPrimeKn = ncrKn / 1.1;
  const axialUtil = input.axialKn / nbKn;
  const denom = 1 - (0.8 * input.axialKn) / nexPrimeKn;
  const gammaX = 1.05;
  let momentUtil: number;
  if (denom > 1e-9) {
    momentUtil = (input.betaM * input.momentKnm * 1e6) / (gammaX * wMm3 * denom * input.fyMpa);
  } else {
    momentUtil = Number.POSITIVE_INFINITY;
  }
  const totalUtil = axialUtil + momentUtil;
  const passes = totalUtil <= 1;

  const curves = COLUMN_CURVES.map((curve) => {
    const a = CURVE_ALPHA[curve];
    const points: { lambdaBar: number; chi: number }[] = [];
    for (let i = 0; i <= 60; i += 1) {
      const lb = 0.05 + (2.95 * i) / 60;
      points.push({ lambdaBar: lb, chi: columnChi(lb, a) });
    }
    return { curve, points };
  });

  const interactionCurve: { momentKnm: number; axialKn: number }[] = [];
  const momentCapacity = (gammaX * wMm3 * input.fyMpa) / 1e6; // kN·m
  for (let i = 0; i <= 60; i += 1) {
    const n = (nbKn * i) / 60;
    const factor = 1 - (0.8 * n) / nexPrimeKn;
    const m = factor > 0 ? ((momentCapacity * factor) / input.betaM) * (1 - n / nbKn) : 0;
    interactionCurve.push({ momentKnm: Math.max(0, m), axialKn: n });
  }

  return {
    input,
    slenderness: lambda,
    lambdaBar,
    lambdaPlastic,
    alpha,
    phi: 0.5 * (1 + alpha * (lambdaBar - 0.2) + lambdaBar * lambdaBar),
    chi,
    nbKn,
    ncrKn,
    nexPrimeKn,
    axialUtil,
    momentUtil,
    totalUtil,
    passes,
    gammaX,
    curves,
    interactionCurve,
  };
}
