/**
 * 钢结构梁柱节点域抗剪实验室。
 * 采用 AISC 360 节点域简化验算思路：节点域需求剪力 Ru = (M1 + M2)/db − Vc，
 * 无加劲肋设计抗剪承载力 φRn = 0.9 × 0.6 Fy dc tw，配置满足构造要求的横向加劲肋后
 * φ 可取 1.0 且上限为 2 × 0.6 Fy dc tw，并给出所需加劲肋总截面积与平均剪应力。
 */

export interface JointPanelInput {
  /** 左梁端弯矩 M1（kN·m） */
  m1Knm: number;
  /** 右梁端弯矩 M2（kN·m） */
  m2Knm: number;
  /** 梁截面高度 db（mm） */
  beamDepthMm: number;
  /** 柱截面高度 dc（mm） */
  columnDepthMm: number;
  /** 柱腹板厚度 tw（mm） */
  webThicknessMm: number;
  /** 节点域柱剪力 Vc（kN） */
  columnShearKn: number;
  /** 钢材屈服强度 Fy（MPa） */
  fyMpa: number;
  /** 是否配置横向加劲肋 */
  stiffened: boolean;
  /** 一对加劲肋总截面积 Ast（mm²，未加劲时为 0） */
  stiffenerAreaMm2: number;
}

export interface JointPanelSweepPoint {
  m1Knm: number;
  demandKn: number;
  capacityKn: number;
}

export interface JointPanelResult {
  input: JointPanelInput;
  demandKn: number;
  unstiffenedCapacityKn: number;
  stiffenedLimitKn: number;
  designCapacityKn: number;
  shearStressMpa: number;
  shearYieldMpa: number;
  stiffenerReqMm2: number;
  stiffenerOk: boolean;
  needStiffener: boolean;
  util: number;
  pass: boolean;
  sweep: JointPanelSweepPoint[];
}

export function solveJointPanel(input: JointPanelInput): JointPanelResult {
  const {
    m1Knm, m2Knm, beamDepthMm, columnDepthMm, webThicknessMm,
    columnShearKn, fyMpa, stiffened, stiffenerAreaMm2,
  } = input;
  const nums = [
    m1Knm, m2Knm, beamDepthMm, columnDepthMm, webThicknessMm,
    columnShearKn, fyMpa, stiffenerAreaMm2,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (m1Knm < 0 || m1Knm > 20000 || m2Knm < 0 || m2Knm > 20000) throw new Error("input");
  if (beamDepthMm < 150 || beamDepthMm > 2000) throw new Error("input");
  if (columnDepthMm < 150 || columnDepthMm > 2000) throw new Error("input");
  if (webThicknessMm < 4 || webThicknessMm > 80) throw new Error("input");
  if (columnShearKn < 0 || columnShearKn > 20000) throw new Error("input");
  if (fyMpa < 200 || fyMpa > 600) throw new Error("input");
  if (stiffenerAreaMm2 < 0 || stiffenerAreaMm2 > 100000) throw new Error("input");

  const beamDepthM = beamDepthMm / 1000;
  const demandKn = (m1Knm + m2Knm) / beamDepthM - columnShearKn;
  if (demandKn <= 0) throw new Error("input");

  const panelAreaMm2 = columnDepthMm * webThicknessMm;
  const shearYieldMpa = 0.6 * fyMpa;
  const unstiffenedCapacityKn = (0.9 * shearYieldMpa * panelAreaMm2) / 1000;
  const stiffenedLimitKn = (2 * shearYieldMpa * panelAreaMm2) / 1000;
  const stiffenedCapacityKn = Math.min(
    stiffenedLimitKn,
    (shearYieldMpa * panelAreaMm2 + fyMpa * stiffenerAreaMm2) / 1000,
  );
  const designCapacityKn = stiffened ? stiffenedCapacityKn : unstiffenedCapacityKn;
  const shearStressMpa = (demandKn * 1000) / panelAreaMm2;
  const stiffenerReqMm2 = Math.max(0, (demandKn * 1000 - shearYieldMpa * panelAreaMm2) / fyMpa);
  const stiffenerOk = !stiffened || stiffenerAreaMm2 + 1e-9 >= stiffenerReqMm2;
  const needStiffener = demandKn > unstiffenedCapacityKn + 1e-9;
  const util = demandKn / designCapacityKn;
  const pass = util <= 1 + 1e-9 && stiffenerOk;

  // 扫描左梁端弯矩，观察需求剪力与无加劲肋、加劲后承载力的交点
  const m1Max = Math.max(
    m1Knm * 1.6,
    ((Math.min(stiffenedLimitKn, unstiffenedCapacityKn * 1.35) + columnShearKn) * beamDepthM) * 0.9,
  );
  const steps = 40;
  const sweep: JointPanelSweepPoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const m1 = (m1Max * i) / steps;
    sweep.push({
      m1Knm: m1,
      demandKn: (m1 + m2Knm) / beamDepthM - columnShearKn,
      capacityKn: designCapacityKn,
    });
  }

  return {
    input,
    demandKn,
    unstiffenedCapacityKn,
    stiffenedLimitKn,
    designCapacityKn,
    shearStressMpa,
    shearYieldMpa,
    stiffenerReqMm2,
    stiffenerOk,
    needStiffener,
    util,
    pass,
    sweep,
  };
}
