/**
 * 晶体结构教学工具（纯函数）：
 * - 由晶胞参数构造晶格矩阵（a 沿 x，b 在 xy 平面，c 一般方向）；
 * - POSCAR（Direct / Cartesian，可选 Selective dynamics）与 CIF 子集解析（晶胞、对称操作、原子位点）；
 * - 超胞展开、原子分数/笛卡尔坐标互转、原子距离、键角与二面角。
 * 部分占有按输入显示，不推断无序微结构。
 */

export type Vec3 = [number, number, number];

export interface CrystalAtom {
  element: string;
  frac: Vec3;
  cart: Vec3;
  occupancy: number;
}

export interface ParsedStructure {
  source: "cif" | "poscar";
  title: string;
  cell: number[][];
  atoms: CrystalAtom[];
  /** 应用的对称操作数（POSCAR 为 1） */
  symmetryOps: number;
}

/** 单次解析允许的最大原子数。 */
export const MAX_CRYSTAL_ATOMS = 512;

export function cross3(u: readonly number[], v: readonly number[]): Vec3 {
  return [
    (u[1] ?? 0) * (v[2] ?? 0) - (u[2] ?? 0) * (v[1] ?? 0),
    (u[2] ?? 0) * (v[0] ?? 0) - (u[0] ?? 0) * (v[2] ?? 0),
    (u[0] ?? 0) * (v[1] ?? 0) - (u[1] ?? 0) * (v[0] ?? 0),
  ];
}

export function dot3(u: readonly number[], v: readonly number[]): number {
  return (u[0] ?? 0) * (v[0] ?? 0) + (u[1] ?? 0) * (v[1] ?? 0) + (u[2] ?? 0) * (v[2] ?? 0);
}

export function norm3(v: readonly number[]): number {
  return Math.sqrt(dot3(v, v));
}

/** 由晶胞参数（长度 Å、角度 °）构造晶格矩阵（三行分别为 a、b、c 向量）。 */
export function latticeFromParameters(
  a: number,
  b: number,
  c: number,
  alpha: number,
  beta: number,
  gamma: number
): number[][] {
  if (![a, b, c, alpha, beta, gamma].every(Number.isFinite)) throw new Error("input");
  if (a <= 0 || b <= 0 || c <= 0) throw new Error("input");
  if (alpha <= 0 || alpha >= 180 || beta <= 0 || beta >= 180 || gamma <= 0 || gamma >= 180) throw new Error("input");
  const rad = Math.PI / 180;
  const cosA = Math.cos(alpha * rad);
  const cosB = Math.cos(beta * rad);
  const cosG = Math.cos(gamma * rad);
  const sinG = Math.sin(gamma * rad);
  if (Math.abs(sinG) < 1e-9) throw new Error("input");
  const cx = c * cosB;
  const cy = (c * (cosA - cosB * cosG)) / sinG;
  const czSquared = c * c - cx * cx - cy * cy;
  if (czSquared <= 1e-9 * c * c) throw new Error("input");
  return [
    [a, 0, 0],
    [b * cosG, b * sinG, 0],
    [cx, cy, Math.sqrt(czSquared)],
  ];
}

/** 晶胞体积 |a·(b×c)|。 */
export function cellVolume(cell: readonly number[][]): number {
  const a = cell[0];
  const b = cell[1];
  const c = cell[2];
  if (!a || !b || !c) throw new Error("input");
  return Math.abs(dot3(a, cross3(b, c)));
}

/** 分数坐标 → 笛卡尔坐标：r = x·a + y·b + z·c。 */
export function fracToCart(frac: Vec3, cell: readonly number[][]): Vec3 {
  const a = cell[0] ?? [0, 0, 0];
  const b = cell[1] ?? [0, 0, 0];
  const c = cell[2] ?? [0, 0, 0];
  return [
    frac[0] * (a[0] ?? 0) + frac[1] * (b[0] ?? 0) + frac[2] * (c[0] ?? 0),
    frac[0] * (a[1] ?? 0) + frac[1] * (b[1] ?? 0) + frac[2] * (c[1] ?? 0),
    frac[0] * (a[2] ?? 0) + frac[1] * (b[2] ?? 0) + frac[2] * (c[2] ?? 0),
  ];
}

/** 笛卡尔坐标 → 分数坐标（cell 必须可逆）。 */
export function cartToFrac(cart: Vec3, cell: readonly number[][]): Vec3 {
  const a = (cell[0] ?? [0, 0, 0]) as Vec3;
  const b = (cell[1] ?? [0, 0, 0]) as Vec3;
  const c = (cell[2] ?? [0, 0, 0]) as Vec3;
  const det = dot3(a, cross3(b, c));
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) throw new Error("input");
  // 解 Mᵀ·f = cart，其中 M 行为 a、b、c：f = (cart·(b×c), cart·(c×a), cart·(a×b)) / det
  return [dot3(cart, cross3(b, c)) / det, dot3(cart, cross3(c, a)) / det, dot3(cart, cross3(a, b)) / det];
}

/** 元素符号规范化：保留前 1–2 个字母，首字母大写、其余小写（Na1+ → Na，CL → Cl）。 */
export function normalizeElement(raw: string): string {
  const match = /^([A-Za-z]{1,2})/.exec(raw.trim());
  if (!match) return "X";
  const letters = match[1] ?? "X";
  return letters[0]!.toUpperCase() + (letters[1] ?? "").toLowerCase();
}

function wrapFractional(value: number): number {
  let wrapped = value - Math.floor(value);
  if (wrapped > 1 - 1e-9 || wrapped < 1e-9) wrapped = 0;
  return wrapped;
}

export interface SymmetryOperation {
  /** 3×3 旋转/置换矩阵（整数） */
  rotation: number[][];
  /** 3 维平移（模 1 前的常数项） */
  translation: Vec3;
}

function parseSymmetryFraction(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  if (cleaned.includes("/")) {
    const [num, den] = cleaned.split("/");
    const n = Number(num);
    const d = Number(den);
    if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) throw new Error("input");
    return n / d;
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value)) throw new Error("input");
  return value;
}

/** 解析单个 CIF 对称操作表达式（如 "x,y,z"、"-y,x-y,z+1/3"、"1/2+x,1/2-y,-z"）。 */
export function parseSymmetryOp(op: string): SymmetryOperation {
  const rows = op.toLowerCase().replace(/\s+/g, "").split(",");
  if (rows.length !== 3) throw new Error("input");
  const rotation: number[][] = [];
  const translation: Vec3 = [0, 0, 0];
  rows.forEach((row, rowIndex) => {
    if (!row) throw new Error("input");
    const terms = row.match(/[+-]?[^+-]+/g);
    if (!terms) throw new Error("input");
    const coeffs = [0, 0, 0];
    let trans = 0;
    for (const term of terms) {
      const sign = term.startsWith("-") ? -1 : 1;
      const body = term.replace(/^[+-]/, "");
      const variable = /([xyz])/.exec(body);
      if (variable) {
        const prefix = body.slice(0, variable.index);
        const suffix = body.slice((variable.index ?? 0) + 1);
        if (suffix) throw new Error("input");
        let coeff = 1;
        if (prefix) {
          const numeric = prefix.replace(/\*/g, "");
          if (numeric === "") coeff = 1;
          else {
            const parsed = Number(numeric);
            if (!Number.isInteger(parsed)) throw new Error("input");
            coeff = parsed;
          }
        }
        const axis = variable[1] === "x" ? 0 : variable[1] === "y" ? 1 : 2;
        coeffs[axis] = (coeffs[axis] ?? 0) + sign * coeff;
      } else {
        trans += sign * parseSymmetryFraction(body);
      }
    }
    rotation.push(coeffs);
    translation[rowIndex] = trans;
  });
  return { rotation, translation };
}

/** 对分数坐标应用对称操作并映射回 [0, 1)。 */
export function applySymmetryOp(op: SymmetryOperation, frac: Vec3, wrap = true): Vec3 {
  const result: Vec3 = [0, 0, 0];
  for (let row = 0; row < 3; row += 1) {
    const coeffs = op.rotation[row] ?? [0, 0, 0];
    const value =
      (coeffs[0] ?? 0) * frac[0] + (coeffs[1] ?? 0) * frac[1] + (coeffs[2] ?? 0) * frac[2] + (op.translation[row] ?? 0);
    result[row] = wrap ? wrapFractional(value) : value;
  }
  return result;
}

function fracNear(a: Vec3, b: Vec3, tol: number): boolean {
  for (let i = 0; i < 3; i += 1) {
    const d = Math.abs((a[i] ?? 0) - (b[i] ?? 0));
    if (Math.min(d, 1 - d) > tol) return false;
  }
  return true;
}

function stripUncertainty(token: string | undefined): string {
  if (token === undefined) throw new Error("input");
  return token.replace(/\([^)]*\)/g, "").trim();
}

function cifNumber(token: string | undefined): number {
  const cleaned = stripUncertainty(token);
  if (!cleaned || cleaned === "." || cleaned === "?") throw new Error("input");
  const value = Number(cleaned);
  if (!Number.isFinite(value)) throw new Error("input");
  return value;
}

function tokenizeCif(text: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i] ?? "";
    if (ch === "#") {
      while (i < n && text[i] !== "\n") i += 1;
      continue;
    }
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"') {
      i += 1;
      let buffer = "";
      while (i < n && text[i] !== ch) {
        buffer += text[i];
        i += 1;
      }
      if (i < n) i += 1;
      tokens.push(buffer);
      continue;
    }
    const start = i;
    while (i < n && !/\s/.test(text[i] ?? "")) i += 1;
    tokens.push(text.slice(start, i));
  }
  return tokens;
}

interface CifLoop {
  names: string[];
  rows: string[][];
}

interface CifData {
  scalars: Map<string, string>;
  loops: CifLoop[];
}

function parseCifTokens(tokens: string[]): CifData {
  const scalars = new Map<string, string>();
  const loops: CifLoop[] = [];
  let i = 0;
  const isStop = (token: string): boolean => {
    const lower = token.toLowerCase();
    return (
      lower === "loop_" ||
      token.startsWith("_") ||
      lower.startsWith("data_") ||
      lower.startsWith("save_") ||
      lower.startsWith("stop_") ||
      lower.startsWith("global_")
    );
  };
  while (i < tokens.length) {
    const token = tokens[i]!;
    const lower = token.toLowerCase();
    if (lower === "loop_") {
      i += 1;
      const names: string[] = [];
      while (i < tokens.length && tokens[i]!.startsWith("_")) {
        names.push(tokens[i]!.toLowerCase());
        i += 1;
      }
      const values: string[] = [];
      while (i < tokens.length && !isStop(tokens[i]!)) {
        values.push(tokens[i]!);
        i += 1;
      }
      if (names.length > 0) {
        const rows: string[][] = [];
        for (let k = 0; k + names.length <= values.length; k += names.length) {
          rows.push(values.slice(k, k + names.length));
        }
        loops.push({ names, rows });
      }
      continue;
    }
    if (token.startsWith("_")) {
      if (i + 1 < tokens.length) {
        scalars.set(lower, tokens[i + 1]!);
        i += 2;
      } else {
        i += 1;
      }
      continue;
    }
    i += 1;
  }
  return { scalars, loops };
}

/** 解析 CIF 子集：晶胞参数、对称操作（loop 或单值）、_atom_site_fract_x/y/z 位点；展开对称操作并去重。 */
export function parseCif(text: string): ParsedStructure {
  const { scalars, loops } = parseCifTokens(tokenizeCif(text));
  const a = cifNumber(scalars.get("_cell_length_a"));
  const b = cifNumber(scalars.get("_cell_length_b"));
  const c = cifNumber(scalars.get("_cell_length_c"));
  const alpha = cifNumber(scalars.get("_cell_angle_alpha"));
  const beta = cifNumber(scalars.get("_cell_angle_beta"));
  const gamma = cifNumber(scalars.get("_cell_angle_gamma"));
  const cell = latticeFromParameters(a, b, c, alpha, beta, gamma);

  const opNames = ["_symmetry_equiv_pos_as_xyz", "_space_group_symop_operation_xyz"];
  let opStrings: string[] = [];
  for (const loop of loops) {
    const idx = loop.names.findIndex((name) => opNames.includes(name));
    if (idx >= 0) {
      for (const row of loop.rows) {
        const value = row[idx];
        if (value && value !== "." && value !== "?") opStrings.push(value);
      }
    }
  }
  if (opStrings.length === 0) {
    for (const name of opNames) {
      const single = scalars.get(name);
      if (single && single !== "." && single !== "?") {
        opStrings.push(single);
        break;
      }
    }
  }
  if (opStrings.length === 0) opStrings = ["x,y,z"];
  if (opStrings.length > 192) throw new Error("toolarge");
  const operations = opStrings.map(parseSymmetryOp);

  const atoms: CrystalAtom[] = [];
  const seen = new Map<string, Vec3[]>();
  for (const loop of loops) {
    const ix = loop.names.indexOf("_atom_site_fract_x");
    if (ix < 0) continue;
    const iy = loop.names.indexOf("_atom_site_fract_y");
    const iz = loop.names.indexOf("_atom_site_fract_z");
    if (iy < 0 || iz < 0) throw new Error("input");
    const iType = loop.names.indexOf("_atom_site_type_symbol");
    const iLabel = loop.names.indexOf("_atom_site_label");
    const iOcc = loop.names.indexOf("_atom_site_occupancy");
    for (const row of loop.rows) {
      const fx = cifNumber(row[ix]);
      const fy = cifNumber(row[iy]);
      const fz = cifNumber(row[iz]);
      const typeToken = iType >= 0 ? row[iType] : undefined;
      const labelToken = iLabel >= 0 ? row[iLabel] : undefined;
      const rawElement = typeToken && typeToken !== "." && typeToken !== "?" ? typeToken : (labelToken ?? "X");
      const element = normalizeElement(rawElement);
      let occupancy = 1;
      if (iOcc >= 0 && row[iOcc] && row[iOcc] !== "." && row[iOcc] !== "?") {
        const parsed = Number(stripUncertainty(row[iOcc]));
        if (Number.isFinite(parsed)) occupancy = parsed;
      }
      const base: Vec3 = [wrapFractional(fx), wrapFractional(fy), wrapFractional(fz)];
      for (const op of operations) {
        const frac = applySymmetryOp(op, base, true);
        const list = seen.get(element) ?? [];
        if (list.some((existing) => fracNear(existing, frac, 1e-4))) continue;
        list.push(frac);
        seen.set(element, list);
        atoms.push({ element, frac, cart: fracToCart(frac, cell), occupancy });
        if (atoms.length > MAX_CRYSTAL_ATOMS) throw new Error("toolarge");
      }
    }
  }
  if (atoms.length === 0) throw new Error("input");
  return {
    source: "cif",
    title: scalars.get("_chemical_name_common") ?? scalars.get("_chemical_formula_sum") ?? "",
    cell,
    atoms,
    symmetryOps: operations.length,
  };
}

/** 解析 VASP POSCAR：标题、缩放（单值或三方向）、3 行晶格、元素行、计数行、可选 Selective dynamics、Direct/Cartesian 坐标。 */
export function parsePoscar(text: string): ParsedStructure {
  // VASP 第一行固定为标题（可为空行），其余空行忽略
  const raw = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const title = (raw[0] ?? "").trim();
  const body = raw
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (body.length < 8) throw new Error("input");
  const lines = [title, ...body];
  const scaleTokens = (lines[1] ?? "").split(/\s+/).map(Number);
  if (scaleTokens.some((value) => !Number.isFinite(value))) throw new Error("input");
  let scales: [number, number, number];
  if (scaleTokens.length === 1) {
    const s = scaleTokens[0]!;
    if (s <= 0) throw new Error("input");
    scales = [s, s, s];
  } else if (scaleTokens.length === 3) {
    if (scaleTokens.some((value) => value <= 0)) throw new Error("input");
    scales = [scaleTokens[0]!, scaleTokens[1]!, scaleTokens[2]!];
  } else {
    throw new Error("input");
  }
  let lineIndex = 2;
  const cell: number[][] = [];
  for (let row = 0; row < 3; row += 1) {
    const values = (lines[lineIndex++] ?? "").split(/\s+/).map(Number);
    if (values.length !== 3 || values.some((value) => !Number.isFinite(value))) throw new Error("input");
    cell.push(values.map((value, axis) => value * (scales[axis] ?? 1)));
  }
  const symbols = (lines[lineIndex++] ?? "").split(/\s+/).filter(Boolean);
  if (symbols.length === 0 || symbols.length > 8) throw new Error("input");
  const counts = (lines[lineIndex++] ?? "").split(/\s+/).map(Number);
  if (counts.length !== symbols.length || counts.some((value) => !Number.isInteger(value) || value < 0)) {
    throw new Error("input");
  }
  const total = counts.reduce((sum, value) => sum + value, 0);
  if (total <= 0) throw new Error("input");
  if (total > MAX_CRYSTAL_ATOMS) throw new Error("toolarge");
  let modeLine = lines[lineIndex] ?? "";
  if (/^s/i.test(modeLine)) {
    lineIndex += 1;
    modeLine = lines[lineIndex] ?? "";
  }
  let cartesian = false;
  if (/^[dD]/.test(modeLine)) cartesian = false;
  else if (/^[cCkK]/.test(modeLine)) cartesian = true;
  else throw new Error("input");
  lineIndex += 1;
  const elementList: string[] = [];
  symbols.forEach((symbol, index) => {
    const element = normalizeElement(symbol);
    for (let count = 0; count < (counts[index] ?? 0); count += 1) elementList.push(element);
  });
  const atoms: CrystalAtom[] = [];
  for (let i = 0; i < total; i += 1) {
    const values = (lines[lineIndex + i] ?? "").split(/\s+/).slice(0, 3).map(Number);
    if (values.length !== 3 || values.some((value) => !Number.isFinite(value))) {
      throw new Error("input");
    }
    let frac: Vec3;
    if (cartesian) {
      const cart: Vec3 = [
        (values[0] ?? 0) * (scales[0] ?? 1),
        (values[1] ?? 0) * (scales[1] ?? 1),
        (values[2] ?? 0) * (scales[2] ?? 1),
      ];
      frac = cartToFrac(cart, cell);
    } else {
      frac = [wrapFractional(values[0] ?? 0), wrapFractional(values[1] ?? 0), wrapFractional(values[2] ?? 0)];
    }
    atoms.push({ element: elementList[i] ?? "X", frac, cart: fracToCart(frac, cell), occupancy: 1 });
  }
  return { source: "poscar", title, cell, atoms, symmetryOps: 1 };
}

/** 自动识别输入的 CIF 或 POSCAR 并解析。 */
export function parseStructure(text: string): ParsedStructure {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (!trimmed) throw new Error("input");
  if (trimmed.toLowerCase().startsWith("data_") || trimmed.toLowerCase().includes("_cell_length_a")) {
    return parseCif(trimmed);
  }
  // 保留首个空标题行：仅去掉尾部空白，不裁剪开头换行
  return parsePoscar(text.replace(/^\uFEFF/, "").trimEnd());
}

/** 展开超胞（na×nb×nc）：原子分数坐标加上整数偏移，笛卡尔坐标按原晶胞换算。 */
export function buildSupercell(structure: ParsedStructure, na: number, nb: number, nc: number): ParsedStructure {
  if (![na, nb, nc].every((value) => Number.isInteger(value) && value >= 1 && value <= 4)) throw new Error("input");
  if (structure.atoms.length * na * nb * nc > MAX_CRYSTAL_ATOMS) throw new Error("toolarge");
  const atoms: CrystalAtom[] = [];
  for (let i = 0; i < na; i += 1) {
    for (let j = 0; j < nb; j += 1) {
      for (let k = 0; k < nc; k += 1) {
        for (const atom of structure.atoms) {
          const frac: Vec3 = [atom.frac[0] + i, atom.frac[1] + j, atom.frac[2] + k];
          atoms.push({ element: atom.element, frac, cart: fracToCart(frac, structure.cell), occupancy: atom.occupancy });
        }
      }
    }
  }
  return { ...structure, atoms };
}

/** 两原子笛卡尔坐标距离（Å）。 */
export function distanceBetween(a: readonly number[], b: readonly number[]): number {
  const dx = (a[0] ?? 0) - (b[0] ?? 0);
  const dy = (a[1] ?? 0) - (b[1] ?? 0);
  const dz = (a[2] ?? 0) - (b[2] ?? 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** 键角 ∠ABC（度，顶点为 b 原子）。 */
export function angleAtVertex(a: readonly number[], b: readonly number[], c: readonly number[]): number {
  const v1 = [(a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0), (a[2] ?? 0) - (b[2] ?? 0)];
  const v2 = [(c[0] ?? 0) - (b[0] ?? 0), (c[1] ?? 0) - (b[1] ?? 0), (c[2] ?? 0) - (b[2] ?? 0)];
  const lengths = norm3(v1) * norm3(v2);
  if (lengths < 1e-12) return Number.NaN;
  const cosine = Math.min(1, Math.max(-1, dot3(v1, v2) / lengths));
  return (Math.acos(cosine) * 180) / Math.PI;
}

/** 二面角 A–B–C–D（度，范围 (−180, 180]，按 b1=B−A、b2=C−B、b3=D−C 定义）。 */
export function dihedralAngle(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): number {
  const sub = (p: readonly number[], q: readonly number[]): Vec3 => [
    (p[0] ?? 0) - (q[0] ?? 0),
    (p[1] ?? 0) - (q[1] ?? 0),
    (p[2] ?? 0) - (q[2] ?? 0),
  ];
  const b1 = sub(b, a);
  const b2 = sub(c, b);
  const b3 = sub(d, c);
  const n1 = cross3(b1, b2);
  const n2 = cross3(b2, b3);
  const b2Length = norm3(b2);
  if (b2Length < 1e-12) return Number.NaN;
  const m1 = cross3(n1, [b2[0] / b2Length, b2[1] / b2Length, b2[2] / b2Length]);
  const x = dot3(n1, n2);
  const y = dot3(m1, n2);
  if (Math.abs(x) < 1e-15 && Math.abs(y) < 1e-15) return Number.NaN;
  return (Math.atan2(y, x) * 180) / Math.PI;
}

export interface MeasureResult {
  kind: "distance" | "angle" | "dihedral" | "incomplete";
  /** 距离 Å / 角度 °；incomplete 时为 0 */
  value: number;
  unit: string;
}

/** 根据选中原子（2 个测距离、3 个测键角、4 个测二面角）计算几何量。 */
export function measureSelection(atoms: readonly CrystalAtom[], indices: readonly number[]): MeasureResult {
  if (indices.length > 4) throw new Error("input");
  if (new Set(indices).size !== indices.length) throw new Error("input");
  for (const index of indices) {
    if (!Number.isInteger(index) || index < 0 || index >= atoms.length) throw new Error("input");
  }
  const point = (index: number | undefined): Vec3 => {
    if (index === undefined) throw new Error("input");
    return atoms[index]!.cart;
  };
  if (indices.length === 2) {
    return { kind: "distance", value: distanceBetween(point(indices[0]), point(indices[1])), unit: "Å" };
  }
  if (indices.length === 3) {
    return {
      kind: "angle",
      value: angleAtVertex(point(indices[0]), point(indices[1]), point(indices[2])),
      unit: "°",
    };
  }
  if (indices.length === 4) {
    return {
      kind: "dihedral",
      value: dihedralAngle(point(indices[0]), point(indices[1]), point(indices[2]), point(indices[3])),
      unit: "°",
    };
  }
  return { kind: "incomplete", value: 0, unit: "" };
}
