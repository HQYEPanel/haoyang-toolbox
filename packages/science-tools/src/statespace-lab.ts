/**
 * 状态空间极点配置与能控能观实验室（二阶 SISO 系统）。
 * x' = A x + B u，y = x1（C = [1, 0]）。
 * 计算能控性矩阵及其行列式、能观性矩阵行列式、开环与闭环极点；
 * 对能控系统用 Ackermann 公式求状态反馈增益 K，使闭环极点落在期望位置，
 * 并给出开环/闭环单位阶跃响应（RK4）与稳态值。
 */

export interface StateSpaceInput {
  a11: number;
  a12: number;
  a21: number;
  a22: number;
  b1: number;
  b2: number;
  /** 期望闭环极点（实数） */
  pole1: number;
  pole2: number;
}

export interface ComplexPair {
  re: number;
  im: number;
}

export interface StateStepSample {
  t: number;
  y: number;
}

export interface StateSpaceResult {
  input: StateSpaceInput;
  controllable: boolean;
  controllabilityDet: number;
  /** 能控性矩阵按列排列：[[b1, ab1], [b2, ab2]] */
  controllabilityMatrix: [[number, number], [number, number]];
  observable: boolean;
  observabilityDet: number;
  openPoles: ComplexPair[];
  closedPoles: ComplexPair[];
  /** 状态反馈增益 K = [k1, k2]，仅能控时有效 */
  gainK: [number, number] | null;
  closedA: [[number, number], [number, number]] | null;
  /** 闭环特征多项式升幂系数 [c0, c1, 1]：s² + c1·s + c0 */
  closedCharPoly: [number, number, number] | null;
  stepOpen: StateStepSample[];
  stepClosed: StateStepSample[] | null;
  steadyStateClosed: number | null;
  stableClosed: boolean;
  peakClosed: number | null;
  timeEndS: number;
}

function quadRoots(tr: number, det: number): ComplexPair[] {
  const disc = tr * tr - 4 * det;
  if (disc >= 0) {
    const sq = Math.sqrt(disc);
    return [
      { re: (tr + sq) / 2, im: 0 },
      { re: (tr - sq) / 2, im: 0 },
    ];
  }
  const im = Math.sqrt(-disc) / 2;
  return [
    { re: tr / 2, im },
    { re: tr / 2, im: -im },
  ];
}

function simulateStep(
  A: [[number, number], [number, number]],
  B: [number, number],
  tEnd: number,
  points = 161,
): StateStepSample[] {
  let x1 = 0;
  let x2 = 0;
  const out: StateStepSample[] = [{ t: 0, y: 0 }];
  const h = tEnd / (points - 1);
  const sub = 4;
  const dt = h / sub;
  const f = (y1: number, y2: number): [number, number] => [
    A[0][0] * y1 + A[0][1] * y2 + B[0],
    A[1][0] * y1 + A[1][1] * y2 + B[1],
  ];
  for (let p = 1; p < points; p += 1) {
    for (let s = 0; s < sub; s += 1) {
      const [k1a, k1b] = f(x1, x2);
      const [k2a, k2b] = f(x1 + (dt / 2) * k1a, x2 + (dt / 2) * k1b);
      const [k3a, k3b] = f(x1 + (dt / 2) * k2a, x2 + (dt / 2) * k2b);
      const [k4a, k4b] = f(x1 + dt * k3a, x2 + dt * k3b);
      x1 += (dt / 6) * (k1a + 2 * k2a + 2 * k3a + k4a);
      x2 += (dt / 6) * (k1b + 2 * k2b + 2 * k3b + k4b);
    }
    out.push({ t: p * h, y: x1 });
  }
  return out;
}

export function solveStateSpace(input: StateSpaceInput): StateSpaceResult {
  const { a11, a12, a21, a22, b1, b2, pole1, pole2 } = input;
  const nums = [a11, a12, a21, a22, b1, b2, pole1, pole2];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if ([a11, a12, a21, a22].some((v) => Math.abs(v) > 50)) throw new Error("input");
  if (Math.abs(b1) > 50 || Math.abs(b2) > 50) throw new Error("input");
  if (Math.hypot(b1, b2) < 1e-6) throw new Error("input");
  if (pole1 >= 0 || pole2 >= 0) throw new Error("input");
  if (pole1 < -50 || pole2 < -50) throw new Error("input");

  const A: [[number, number], [number, number]] = [
    [a11, a12],
    [a21, a22],
  ];
  const B: [number, number] = [b1, b2];
  // A·B
  const ab1 = a11 * b1 + a12 * b2;
  const ab2 = a21 * b1 + a22 * b2;
  const mc: [[number, number], [number, number]] = [
    [b1, ab1],
    [b2, ab2],
  ];
  const mcDet = b1 * ab2 - ab1 * b2;
  const controllable = Math.abs(mcDet) > 1e-9;

  // 能观性矩阵 O = [C; C A]，C = [1, 0]，det([[1,0],[a11,a12]]) = a12
  const obDet = a12;
  const observable = Math.abs(obDet) > 1e-9;

  const openTr = a11 + a22;
  const openDet = a11 * a22 - a12 * a21;
  const openPoles = quadRoots(openTr, openDet);

  let gainK: [number, number] | null = null;
  let closedA: [[number, number], [number, number]] | null = null;
  let closedPoles: ComplexPair[] = [];
  let closedCharPoly: [number, number, number] | null = null;
  let stepClosed: StateStepSample[] | null = null;
  let steadyStateClosed: number | null = null;
  let stableClosed = false;
  let peakClosed: number | null = null;

  const slowest = Math.min(Math.abs(pole1), Math.abs(pole2));
  const timeEndS = Math.min(30, Math.max(2, 10 / slowest));
  const stepOpen = simulateStep(A, B, timeEndS);

  if (controllable) {
    // Ackermann：K = [0 1]·Mc^{-1}·φ(A)，φ(s) = (s − pole1)(s − pole2)
    const invRow = [-b2 / mcDet, b1 / mcDet];
    const alpha1 = -(pole1 + pole2);
    const alpha0 = pole1 * pole2;
    // A²
    const a2_11 = a11 * a11 + a12 * a21;
    const a2_12 = a11 * a12 + a12 * a22;
    const a2_21 = a21 * a11 + a22 * a21;
    const a2_22 = a21 * a12 + a22 * a22;
    const p11 = a2_11 + alpha1 * a11 + alpha0;
    const p12 = a2_12 + alpha1 * a12;
    const p21 = a2_21 + alpha1 * a21;
    const p22 = a2_22 + alpha1 * a22 + alpha0;
    const k1 = invRow[0]! * p11 + invRow[1]! * p21;
    const k2 = invRow[0]! * p12 + invRow[1]! * p22;
    gainK = [k1, k2];
    const ca: [[number, number], [number, number]] = [
      [a11 - b1 * k1, a12 - b1 * k2],
      [a21 - b2 * k1, a22 - b2 * k2],
    ];
    closedA = ca;
    const cTr = ca[0][0] + ca[1][1];
    const cDet = ca[0][0] * ca[1][1] - ca[0][1] * ca[1][0];
    closedPoles = quadRoots(cTr, cDet);
    closedCharPoly = [cDet, -cTr, 1];
    stableClosed = closedPoles.every((p) => p.re < 0);
    stepClosed = simulateStep(ca, B, timeEndS);
    if (stableClosed && Math.abs(cDet) > 1e-12) {
      // y_ss = −C·A_cl^{-1}·B
      const invDet = 1 / cDet;
      const inv: [[number, number], [number, number]] = [
        [ca[1][1] * invDet, -ca[0][1] * invDet],
        [-ca[1][0] * invDet, ca[0][0] * invDet],
      ];
      steadyStateClosed = -(inv[0][0] * b1 + inv[0][1] * b2);
      peakClosed = Math.max(...stepClosed.map((s) => s.y));
    }
  }

  return {
    input,
    controllable,
    controllabilityDet: mcDet,
    controllabilityMatrix: mc,
    observable,
    observabilityDet: obDet,
    openPoles,
    closedPoles,
    gainK,
    closedA,
    closedCharPoly,
    stepOpen,
    stepClosed,
    steadyStateClosed,
    stableClosed,
    peakClosed,
    timeEndS,
  };
}
