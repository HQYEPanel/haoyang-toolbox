import { describe, expect, it } from "vitest";
import {
  DEFAULT_GRAY_SCOTT,
  GAS_CONSTANT,
  angleAtVertex,
  applySymmetryOp,
  binaryBinodal,
  binaryRegularSolution,
  binarySpinodal,
  braggTwoTheta,
  brillouinZone,
  buildSupercell,
  burgersStepPeriodic,
  cartToFrac,
  cellVolume,
  chiParameter,
  criticalTemperature,
  dSpacing,
  dihedralAngle,
  distanceBetween,
  downsampleSeries,
  fieldMean,
  fracToCart,
  grayScottInit,
  grayScottStep,
  heatStepPeriodic,
  integrateLorenz,
  latticeFromParameters,
  listReflections,
  mandelbrotEscape,
  mandelbrotField,
  measureSelection,
  parseCif,
  parsePoscar,
  parseStructure,
  parseSymmetryOp,
  project4D,
  reciprocalLattice,
  rotate4D,
  sliceTesseractAtW,
  tesseractGeometry,
  ternaryRegularSolution,
  torusHorizontalSection,
  torusPoint,
  torusSurfaceArea,
  torusVolume,
  waveStepPeriodic,
} from "./index";

const NA_CL_POSCAR = `NaCl conventional cell
5.64
1.0 0.0 0.0
0.0 1.0 0.0
0.0 0.0 1.0
Na Cl
4 4
Direct
0.0 0.0 0.0
0.0 0.5 0.5
0.5 0.0 0.5
0.5 0.5 0.0
0.5 0.0 0.0
0.0 0.5 0.0
0.0 0.0 0.5
0.5 0.5 0.5
`;

const NA_CL_CIF = `data_NaCl
_cell_length_a 5.64
_cell_length_b 5.64
_cell_length_c 5.64
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
loop_
_symmetry_equiv_pos_as_xyz
'x, y, z'
'x, 1/2+y, 1/2+z'
'1/2+x, y, 1/2+z'
'1/2+x, 1/2+y, z'
loop_
_atom_site_label
_atom_site_type_symbol
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
_atom_site_occupancy
Na1 Na 0 0 0 1
Cl1 Cl 0.5 0 0 1
`;

describe("chaos-lab: Lorenz adaptive integration and Mandelbrot escape", () => {
  it("integrates Lorenz to the reference state with adaptive RK4", () => {
    const run = integrateLorenz({
      initial: { x: 0.1, y: 0, z: 0 },
      params: { sigma: 10, rho: 28, beta: 8 / 3 },
      tEnd: 1,
      tolerance: 1e-8,
      dt: 0.01,
    });
    expect(run.t).toBeCloseTo(1, 12);
    expect(run.final.x).toBeCloseTo(-8.108130499304686, 3);
    expect(run.final.y).toBeCloseTo(-9.39771841642979, 3);
    expect(run.final.z).toBeCloseTo(25.596863051542478, 3);
    expect(run.points).toHaveLength(run.accepted + 1);
    expect(run.points[0]).toMatchObject({ t: 0, x: 0.1 });
    expect(run.accepted).toBeGreaterThan(10);
    expect(run.rejected).toBeGreaterThanOrEqual(0);
    expect(run.maxAbsX).toBeGreaterThanOrEqual(8);
    // 确定性：相同输入再次运行得到相同终点
    const again = integrateLorenz({
      initial: { x: 0.1, y: 0, z: 0 },
      params: { sigma: 10, rho: 28, beta: 8 / 3 },
      tEnd: 1,
      tolerance: 1e-8,
      dt: 0.01,
    });
    expect(again.final).toEqual(run.final);
    expect(again.accepted).toBe(run.accepted);
  });

  it("enforces step limits and rejects invalid Lorenz inputs", () => {
    expect(() =>
      integrateLorenz({ initial: { x: 0, y: 0, z: 0 }, params: { sigma: 0, rho: 28, beta: 2.6 }, tEnd: 1 })
    ).toThrow("input");
    expect(() =>
      integrateLorenz({ initial: { x: 0, y: 0, z: 0 }, params: { sigma: 10, rho: 28, beta: 2.6 }, tEnd: -1 })
    ).toThrow("input");
    expect(() =>
      integrateLorenz({
        initial: { x: 0.1, y: 0, z: 0 },
        params: { sigma: 10, rho: 28, beta: 8 / 3 },
        tEnd: 5,
        tolerance: 1e-12,
        maxSteps: 20,
      })
    ).toThrow("toolarge");
  });

  it("downsamples series preserving endpoints", () => {
    const series = Array.from({ length: 100 }, (_, i) => i);
    const sampled = downsampleSeries(series, 10);
    expect(sampled).toHaveLength(10);
    expect(sampled[0]).toBe(0);
    expect(sampled[9]).toBe(99);
    expect(downsampleSeries([1, 2, 3], 10)).toEqual([1, 2, 3]);
    expect(() => downsampleSeries([1, 2], 1)).toThrow("input");
  });

  it("computes Mandelbrot escape counts and field statistics", () => {
    expect(mandelbrotEscape(0, 0, 100)).toEqual({ iterations: 100, escaped: false });
    expect(mandelbrotEscape(-1, 0, 100)).toEqual({ iterations: 100, escaped: false });
    expect(mandelbrotEscape(2, 2, 50)).toEqual({ iterations: 1, escaped: true });
    const insidePixel = mandelbrotField({ xMin: -0.5, xMax: 0.5, yMin: -0.5, yMax: 0.5 }, 1, 1, 50);
    expect(insidePixel.values[0]).toBe(0);
    expect(insidePixel.insideCount).toBe(1);
    expect(insidePixel.escapedCount).toBe(0);
    const outsidePixel = mandelbrotField({ xMin: 1.9, xMax: 2.1, yMin: 1.9, yMax: 2.1 }, 1, 1, 50);
    expect(outsidePixel.values[0]).toBe(1);
    expect(outsidePixel.escapedCount).toBe(1);
    const field = mandelbrotField({ xMin: -2, xMax: 0.7, yMin: -1.2, yMax: 1.2 }, 24, 16, 40);
    expect(field.values).toHaveLength(384);
    expect(field.escapedCount + field.insideCount).toBe(384);
    expect(field.escapedCount).toBeGreaterThan(0);
    expect(field.insideCount).toBeGreaterThan(0);
    expect(() => mandelbrotEscape(0, 0, 0)).toThrow("input");
    expect(() => mandelbrotField({ xMin: 0, xMax: 1, yMin: 0, yMax: 1 }, 0, 5, 10)).toThrow("input");
  });
});

describe("pde-lab: finite-difference one-dimensional schemes and Gray–Scott", () => {
  it("steps the periodic heat equation and enforces r ≤ 0.5", () => {
    expect(heatStepPeriodic([1, 0, 0, 0], 0.5)).toEqual([0, 0.5, 0, 0.5]);
    expect(heatStepPeriodic([1, 1, 1], 0.25)).toEqual([1, 1, 1]);
    expect(() => heatStepPeriodic([1, 0, 0, 0], 0.6)).toThrow("unstable");
    expect(() => heatStepPeriodic([1, 0, 0, 0], -0.1)).toThrow("input");
    expect(() => heatStepPeriodic([1, 0], 0.5)).toThrow("input");
  });

  it("steps the periodic wave equation and enforces C² ≤ 1", () => {
    expect(waveStepPeriodic([0, 0, 0, 0], [1, 0, 0, 0], 0.16)).toEqual([1.68, 0.16, 0, 0.16]);
    expect(() => waveStepPeriodic([0, 0, 0], [1, 0, 0], 1.2)).toThrow("unstable");
    expect(() => waveStepPeriodic([0, 0, 0, 0], [1, 0, 0], 0.1)).toThrow("input");
  });

  it("steps viscous Burgers in conservative form and enforces CFL", () => {
    const next = burgersStepPeriodic([0.1, -0.1, 0, 0], { advective: 0.01, diffusive: 0 });
    expect(next[0]).toBeCloseTo(0.0999, 12);
    expect(next[1]).toBeCloseTo(-0.0999, 12);
    expect(next[2]).toBeCloseTo(0.0001, 12);
    expect(next[3]).toBeCloseTo(-0.0001, 12);
    expect(next.reduce((sum, value) => sum + value, 0)).toBeCloseTo(0, 12);
    expect(() => burgersStepPeriodic([0.1, -0.1, 0, 0], { advective: 3, diffusive: 0 })).toThrow("unstable");
    expect(() => burgersStepPeriodic([0.1, -0.1, 0, 0], { advective: 0.01, diffusive: 0.6 })).toThrow("unstable");
    expect(() => burgersStepPeriodic([0.1, -0.1, 0, 0], { advective: -1, diffusive: 0 })).toThrow("input");
  });

  it("initializes and steps the Gray–Scott reaction-diffusion grid", () => {
    const init = grayScottInit(20, 20);
    expect(init.a).toHaveLength(400);
    expect(init.b).toHaveLength(400);
    expect(init.a[10 * 20 + 10]).toBe(0.5);
    expect(init.b[10 * 20 + 10]).toBe(1);
    expect(init.a[0]).toBe(1);
    expect(init.b[0]).toBe(0);
    // 均匀态 a=1、b=0 在一步后保持不变
    const flatA = new Float64Array(9).fill(1);
    const flatB = new Float64Array(9);
    const flatStep = grayScottStep(flatA, flatB, 3, 3, DEFAULT_GRAY_SCOTT);
    expect(Array.from(flatStep.a)).toEqual(new Array(9).fill(1));
    expect(Array.from(flatStep.b)).toEqual(new Array(9).fill(0));
    // 中心单点 b=0.5 一步解析校验
    const a = new Float64Array(9).fill(1);
    const b = new Float64Array(9);
    b[4] = 0.5;
    const stepped = grayScottStep(a, b, 3, 3, DEFAULT_GRAY_SCOTT);
    expect(stepped.a[4]).toBeCloseTo(0.75, 12);
    expect(stepped.b[4]).toBeCloseTo(0.5425, 12);
    expect(fieldMean(flatA)).toBe(1);
    expect(() => grayScottInit(2, 5)).toThrow("input");
    expect(() => grayScottStep(a, b, 3, 2, DEFAULT_GRAY_SCOTT)).toThrow("input");
  });
});

describe("geometry-lab: tesseract projections, slicing and torus sections", () => {
  it("builds the tesseract geometry and rotates planes", () => {
    const { vertices, edges } = tesseractGeometry();
    expect(vertices).toHaveLength(16);
    expect(edges).toHaveLength(32);
    expect(vertices[0]).toEqual([-1, -1, -1, -1]);
    expect(vertices[15]).toEqual([1, 1, 1, 1]);
    const rotatedXw = rotate4D([[1, 0, 0, 0]], { xw: Math.PI / 2 });
    expect(rotatedXw[0]?.[0]).toBeCloseTo(0, 12);
    expect(rotatedXw[0]?.[3]).toBeCloseTo(1, 12);
    const rotatedYz = rotate4D([[0, 1, 0, 0]], { yz: Math.PI / 2 });
    expect(rotatedYz[0]?.[1]).toBeCloseTo(0, 12);
    expect(rotatedYz[0]?.[2]).toBeCloseTo(1, 12);
    expect(() => rotate4D([[0, 0, 0, 0]], { xw: Number.NaN })).toThrow("input");
  });

  it("projects the hypercube with 4D perspective and orthographic view", () => {
    expect(project4D([[0, 0, 0, 0]], { rotX: 0, rotY: 0 })[0]).toEqual({ x: 0, y: 0, depth: 0 });
    const projected = project4D([[1, 0, 0, 0], [1, 0, 0, 1]], { distance: 3.5, rotX: 0, rotY: 0 });
    expect(projected[0]?.x).toBeCloseTo(1, 12);
    expect(projected[1]?.x).toBeCloseTo(1.4, 12);
    expect(() => project4D([[0, 0, 0, 0]], { distance: 0 })).toThrow("input");
  });

  it("slices the tesseract at w = constant", () => {
    const { vertices } = tesseractGeometry();
    expect(sliceTesseractAtW(vertices, 0)).toHaveLength(8);
    expect(sliceTesseractAtW(vertices, 0.5)).toHaveLength(8);
    expect(sliceTesseractAtW(vertices, 1)).toHaveLength(8);
    expect(sliceTesseractAtW(vertices, 1.5)).toHaveLength(0);
    const rotated = rotate4D(vertices, { xw: Math.PI / 6 });
    const sliced = sliceTesseractAtW(rotated, 0);
    expect(sliced).toHaveLength(8);
    // 旋转后 w 最大为 cos30°+sin30° ≈ 1.366，1.5 处无交点
    expect(sliceTesseractAtW(rotated, 1.5)).toHaveLength(0);
    // XW 旋转 30° 后顶点 x 最大为 cos30°+sin30° ≈ 1.366，切片点均在其内
    expect(sliced.every((point) => Math.abs(point.x) <= 1.3661 && Math.abs(point.y) <= 1 + 1e-9 && Math.abs(point.z) <= 1 + 1e-9)).toBe(true);
  });

  it("computes torus geometry and horizontal sections", () => {
    const point = torusPoint(0, 0, 1.2, 0.45);
    expect(point[0]).toBeCloseTo(1.65, 12);
    expect(point[1]).toBeCloseTo(0, 12);
    expect(point[2]).toBeCloseTo(0, 12);
    const equator = torusHorizontalSection(1.2, 0.45, 0);
    expect(equator.kind).toBe("two");
    expect(equator.radii[0]).toBeCloseTo(1.65, 12);
    expect(equator.radii[1]).toBeCloseTo(0.75, 12);
    const upper = torusHorizontalSection(1.2, 0.45, 0.3);
    expect(upper.kind).toBe("two");
    expect(upper.radii[0]).toBeCloseTo(1.2 + Math.sqrt(0.45 * 0.45 - 0.09), 12);
    expect(torusHorizontalSection(1.2, 0.45, 0.45)).toEqual({ kind: "tangent", radii: [1.2], height: 0.45 });
    expect(torusHorizontalSection(1.2, 0.45, -0.45).kind).toBe("tangent");
    expect(torusHorizontalSection(1.2, 0.45, 0.6)).toEqual({ kind: "none", radii: [], height: 0.6 });
    expect(torusVolume(1.2, 0.45)).toBeCloseTo(2 * Math.PI * Math.PI * 1.2 * 0.45 * 0.45, 10);
    expect(torusSurfaceArea(1.2, 0.45)).toBeCloseTo(4 * Math.PI * Math.PI * 1.2 * 0.45, 10);
    expect(() => torusPoint(0, 0, 1, 1.2)).toThrow("input");
    expect(() => torusHorizontalSection(1, 0, 0)).toThrow("input");
  });
});

describe("crystal-lab: cell geometry, POSCAR/CIF parsing, supercells and measurements", () => {
  it("builds lattice matrices, conversions and volumes", () => {
    const cubic = latticeFromParameters(5.64, 5.64, 5.64, 90, 90, 90);
    expect(cubic[0]).toEqual([5.64, 0, 0]);
    expect(cubic[1]?.[1]).toBeCloseTo(5.64, 12);
    expect(cubic[2]?.[2]).toBeCloseTo(5.64, 12);
    expect(cellVolume(cubic)).toBeCloseTo(5.64 ** 3, 8);
    expect(fracToCart([0.5, 0.5, 0], cubic)[0]).toBeCloseTo(2.82, 12);
    const triclinic = latticeFromParameters(5, 6, 7, 80, 85, 95);
    expect(cellVolume(triclinic)).toBeGreaterThan(150);
    const cart = fracToCart([0.2, 0.3, 0.4], triclinic);
    const back = cartToFrac(cart, triclinic);
    expect(back[0]).toBeCloseTo(0.2, 10);
    expect(back[1]).toBeCloseTo(0.3, 10);
    expect(back[2]).toBeCloseTo(0.4, 10);
    expect(() => latticeFromParameters(5, 5, 5, 180, 90, 90)).toThrow("input");
    expect(() => latticeFromParameters(5, 5, 5, 120, 120, 120)).toThrow("input");
  });

  it("parses symmetry operations and applies them modulo 1", () => {
    const identity = parseSymmetryOp("x,y,z");
    expect(applySymmetryOp(identity, [0.25, 0.5, 0.75])).toEqual([0.25, 0.5, 0.75]);
    const glide = parseSymmetryOp("-y,x-y,z+1/3");
    const mapped = applySymmetryOp(glide, [0.1, 0.2, 0.3]);
    expect(mapped[0]).toBeCloseTo(0.8, 12);
    expect(mapped[1]).toBeCloseTo(0.9, 12);
    expect(mapped[2]).toBeCloseTo(0.633333333333, 9);
    const shifted = applySymmetryOp(parseSymmetryOp("1/2+x,1/2-y,-z"), [0.2, 0.25, 0.1]);
    expect(shifted[0]).toBeCloseTo(0.7, 12);
    expect(shifted[1]).toBeCloseTo(0.25, 12);
    expect(shifted[2]).toBeCloseTo(0.9, 12);
    expect(() => parseSymmetryOp("x,y")).toThrow("input");
  });

  it("parses POSCAR in Direct, Cartesian and Selective dynamics modes", () => {
    const nacl = parsePoscar(NA_CL_POSCAR);
    expect(nacl.source).toBe("poscar");
    expect(nacl.atoms).toHaveLength(8);
    expect(nacl.atoms.filter((atom) => atom.element === "Na")).toHaveLength(4);
    expect(nacl.atoms.filter((atom) => atom.element === "Cl")).toHaveLength(4);
    expect(nacl.atoms[0]).toMatchObject({ element: "Na", frac: [0, 0, 0] });
    expect(nacl.atoms[4]?.element).toBe("Cl");
    expect(nacl.atoms[4]?.cart[0]).toBeCloseTo(2.82, 12);
    const cartesian = `Cartesian test
2.0
1 0 0
0 1 0
0 0 1
Fe
1
Selective dynamics
Cartesian
0.5 0.5 0.5 T T T
`;
    const fe = parsePoscar(cartesian);
    expect(fe.cell[0]?.[0]).toBe(2);
    expect(fe.atoms[0]?.element).toBe("Fe");
    expect(fe.atoms[0]?.frac[0]).toBeCloseTo(0.5, 12);
    expect(fe.atoms[0]?.cart[0]).toBeCloseTo(1, 12);
    expect(() => parsePoscar("bad")).toThrow("input");
    expect(() => parsePoscar("t\n0\n1 0 0\n0 1 0\n0 0 1\nNa\n1\nDirect\n0 0 0")).toThrow("input");
    // 标题为空行时仍按 VASP 规范把首行当标题
    const blankTitle = "\n2.0\n1 0 0\n0 1 0\n0 0 1\nFe\n1\nDirect\n0 0 0\n";
    const blank = parsePoscar(blankTitle);
    expect(blank.title).toBe("");
    expect(blank.cell[0]?.[0]).toBe(2);
    expect(blank.atoms).toHaveLength(1);
    expect(parseStructure(blankTitle).atoms).toHaveLength(1);
  });

  it("parses CIF with symmetry expansion and deduplicates sites", () => {
    const cif = parseCif(NA_CL_CIF);
    expect(cif.source).toBe("cif");
    expect(cif.symmetryOps).toBe(4);
    expect(cif.atoms).toHaveLength(8);
    expect(cif.atoms.filter((atom) => atom.element === "Na")).toHaveLength(4);
    expect(cif.atoms.filter((atom) => atom.element === "Cl")).toHaveLength(4);
    const firstCl = cif.atoms.find((atom) => atom.element === "Cl");
    expect(firstCl?.cart[0]).toBeCloseTo(2.82, 12);
    // 重复对称操作不产生重复原子
    const duplicated = NA_CL_CIF.replace(
      "'1/2+x, 1/2+y, z'",
      "'1/2+x, 1/2+y, z'\n'x, y, z'\n'x, 1/2+y, 1/2+z'"
    );
    expect(parseCif(duplicated).atoms).toHaveLength(8);
    expect(parseStructure(NA_CL_CIF).source).toBe("cif");
    expect(parseStructure(NA_CL_POSCAR).source).toBe("poscar");
    expect(() => parseCif("data_x\n_cell_length_a 5")).toThrow("input");
    expect(() => parseStructure("   ")).toThrow("input");
  });

  it("builds supercells and measures distance, angle and dihedral", () => {
    const base = parsePoscar(NA_CL_POSCAR);
    const supercell = buildSupercell(base, 2, 1, 1);
    expect(supercell.atoms).toHaveLength(16);
    expect(supercell.atoms[8]?.frac[0]).toBeCloseTo(1, 12);
    expect(supercell.atoms[8]?.cart[0]).toBeCloseTo(5.64, 12);
    expect(() => buildSupercell(base, 5, 1, 1)).toThrow("input");
    expect(buildSupercell(base, 4, 4, 4).atoms).toHaveLength(512);
    const atoms = base.atoms;
    expect(distanceBetween(atoms[0]!.cart, atoms[1]!.cart)).toBeCloseTo(3.988082245892, 8);
    expect(angleAtVertex(atoms[4]!.cart, atoms[1]!.cart, atoms[2]!.cart)).toBeCloseTo(35.264389682755, 6);
    expect(dihedralAngle(atoms[0]!.cart, atoms[1]!.cart, atoms[2]!.cart, atoms[4]!.cart)).toBeCloseTo(-35.264389682755, 6);
    expect(measureSelection(atoms, [0, 1])).toMatchObject({ kind: "distance", unit: "Å" });
    expect(measureSelection(atoms, [0, 1, 2])).toMatchObject({ kind: "angle", unit: "°" });
    expect(measureSelection(atoms, [0, 1, 2, 4])).toMatchObject({ kind: "dihedral", unit: "°" });
    expect(measureSelection(atoms, [0])).toEqual({ kind: "incomplete", value: 0, unit: "" });
    expect(() => measureSelection(atoms, [0, 0])).toThrow("input");
    expect(() => measureSelection(atoms, [0, 99])).toThrow("input");
    expect(() => measureSelection(atoms, [0, 1, 2, 3, 4])).toThrow("input");
  });
});

describe("phase-lab: binary miscibility gap and ternary stability", () => {
  it("computes chi, critical temperature, spinodal and binodal", () => {
    const chi = chiParameter(8000, 300);
    expect(chi).toBeCloseTo(3.2072628011984725, 12);
    expect(chiParameter(8000, 300)).toBe(8000 / (GAS_CONSTANT * 300));
    expect(criticalTemperature(8000)).toBeCloseTo(481.0894201797709, 9);
    const point = binaryRegularSolution(0.5, chi);
    expect(point.g).toBeCloseTo(Math.log(0.5) + chi * 0.25, 10);
    expect(point.curvature).toBeCloseTo(4 - 2 * chi, 12);
    const spinodal = binarySpinodal(chi);
    expect(spinodal?.[0]).toBeCloseTo(0.19323653100067473, 10);
    expect(spinodal?.[1]).toBeCloseTo(0.8067634689993253, 10);
    expect(binarySpinodal(2)).toBeNull();
    expect(binarySpinodal(1.5)).toBeNull();
    const binodal = binaryBinodal(chi);
    expect(binodal?.[0]).toBeCloseTo(0.05418126992179405, 9);
    expect(binodal?.[1]).toBeCloseTo(0.9458187300782059, 9);
    expect(binaryBinodal(2)).toBeNull();
    // 大 χ：共存组成趋近 0 与 1，且满足公切线方程
    const extreme = binaryBinodal(60);
    expect(extreme).not.toBeNull();
    const x1 = extreme![0];
    expect(x1).toBeGreaterThan(0);
    expect(x1).toBeLessThan(1e-15);
    expect(Math.abs(Math.log(x1 / (1 - x1)) + 60 * (1 - 2 * x1))).toBeLessThan(1e-9);
    // 高 χ：根约为 e^(−χ)，对数尺度求解仍满足公切线方程且不误报 toolarge
    for (const big of [100, 300, 500]) {
      const pair = binaryBinodal(big)!;
      expect(pair[0]).toBeGreaterThan(0);
      expect(pair[0]).toBeLessThan(Math.exp(-big) * 10);
      expect(Math.abs(Math.log(pair[0] / (1 - pair[0])) + big * (1 - 2 * pair[0]))).toBeLessThan(1e-9);
      expect(pair[1]).toBe(1 - pair[0]);
    }
    expect(() => binaryBinodal(-1)).toThrow("input");
    expect(() => binaryBinodal(600)).toThrow("toolarge");
    expect(() => binaryRegularSolution(0, chi)).toThrow("input");
    expect(() => chiParameter(-1, 300)).toThrow("input");
  });

  it("evaluates ternary regular-solution free energy and Hessian stability", () => {
    const chi = chiParameter(8000, 300);
    const unstable = ternaryRegularSolution(1 / 3, 1 / 3, chi);
    expect(unstable.x3).toBeCloseTo(1 / 3, 12);
    expect(unstable.h11).toBeCloseTo(-0.414525602396945, 10);
    expect(unstable.h12).toBeCloseTo(-0.2072628011984725, 10);
    expect(unstable.h22).toBeCloseTo(-0.414525602396945, 10);
    expect(unstable.det).toBeCloseTo(0.12887360628191263, 10);
    expect(unstable.g).toBeCloseTo(3 * (1 / 3) * Math.log(1 / 3) + chi * (1 / 3), 10);
    expect(unstable.stable).toBe(false);
    const stable = ternaryRegularSolution(1 / 3, 1 / 3, 2);
    expect(stable.h11).toBeCloseTo(2, 10);
    expect(stable.h12).toBeCloseTo(1, 10);
    expect(stable.det).toBeCloseTo(3, 10);
    expect(stable.stable).toBe(true);
    expect(() => ternaryRegularSolution(0.5, 0.5, 2)).toThrow("input");
    expect(() => ternaryRegularSolution(0, 0.5, 2)).toThrow("input");
    expect(() => ternaryRegularSolution(0.3, 0.3, -1)).toThrow("input");
  });
});

describe("reciprocal-lab: reciprocal lattice, Bragg angles, reflections and Brillouin zone", () => {
  const cubic = latticeFromParameters(5, 5, 5, 90, 90, 90);

  it("computes reciprocal basis, d-spacings and Bragg angles", () => {
    const rl = reciprocalLattice(cubic);
    expect(rl.volume).toBeCloseTo(125, 10);
    expect(rl.reciprocalVolume).toBeCloseTo(((2 * Math.PI) ** 3) / 125, 10);
    expect(rl.reciprocal[0][0]).toBeCloseTo((2 * Math.PI) / 5, 12);
    expect(rl.reciprocal[0][1]).toBeCloseTo(0, 12);
    expect(dSpacing(cubic, 1, 1, 1)).toBeCloseTo(5 / Math.sqrt(3), 10);
    expect(dSpacing(cubic, 1, 0, 0)).toBeCloseTo(5, 10);
    expect(() => dSpacing(cubic, 0, 0, 0)).toThrow("input");
    expect(braggTwoTheta(1.5406, 5 / Math.sqrt(3))).toBeCloseTo(30.9526, 3);
    expect(braggTwoTheta(1.5406, 5)).toBeCloseTo(17.7246, 3);
    expect(braggTwoTheta(1.5406, 0.5)).toBeNull();
    expect(() => braggTwoTheta(0, 5)).toThrow("input");
  });

  it("lists geometric diffraction peaks sorted by 2θ without duplicates", () => {
    const peaks = listReflections(cubic, 1.5406);
    expect(peaks.length).toBeGreaterThanOrEqual(10);
    expect(peaks[0]).toMatchObject({ h: 1, k: 0, l: 0 });
    expect(peaks[0]!.d).toBeCloseTo(5, 8);
    expect(peaks[0]!.twoTheta).toBeCloseTo(17.7246, 3);
    expect(peaks[1]).toMatchObject({ h: 1, k: 1, l: 0 });
    expect(peaks[2]).toMatchObject({ h: 1, k: 1, l: 1 });
    expect(peaks[3]).toMatchObject({ h: 2, k: 0, l: 0 });
    for (let i = 1; i < peaks.length; i += 1) {
      expect(peaks[i]!.twoTheta).toBeGreaterThan(peaks[i - 1]!.twoTheta);
      expect(peaks[i]!.d).toBeLessThan(peaks[i - 1]!.d);
    }
    const limited = listReflections(cubic, 1.5406, { limit: 3, maxTwoTheta: 30 });
    expect(limited).toHaveLength(2);
    expect(() => listReflections(cubic, 1.5406, { maxIndex: 9 })).toThrow("input");
  });

  it("builds the cubic Brillouin zone (Wigner–Seitz) with correct volume", () => {
    const zone = brillouinZone(cubic, 3);
    expect(zone.faces).toHaveLength(6);
    expect(zone.vertices).toHaveLength(8);
    expect(zone.volume).toBeCloseTo(((2 * Math.PI) / 5) ** 3, 10);
    for (const face of zone.faces) expect(face.vertices).toHaveLength(4);
    const vertex = zone.vertices[0]!;
    expect(Math.abs(vertex.x)).toBeCloseTo(Math.PI / 5, 10);
    expect(Math.abs(vertex.y)).toBeCloseTo(Math.PI / 5, 10);
    expect(Math.abs(vertex.z)).toBeCloseTo(Math.PI / 5, 10);
    // 正交晶胞：体积仍等于 (2π)³/V
    const ortho = latticeFromParameters(4, 5, 6, 90, 90, 90);
    const orthoZone = brillouinZone(ortho, 3);
    expect(orthoZone.volume).toBeCloseTo(((2 * Math.PI) ** 3) / 120, 8);
    expect(orthoZone.faces).toHaveLength(6);
    expect(orthoZone.vertices).toHaveLength(8);
  });

  it("handles a general triclinic cell and rejects degenerate cells", () => {
    const triclinic = latticeFromParameters(5, 6, 7, 80, 85, 95);
    const triclinicP = reciprocalLattice(triclinic);
    const zone = brillouinZone(triclinic, 4);
    expect(zone.volume).toBeGreaterThan(0);
    // 布里渊区体积恒等于倒易晶胞体积 (2π)³/V
    expect(zone.volume).toBeCloseTo(triclinicP.reciprocalVolume, 3);
    expect(zone.faces.length).toBeGreaterThanOrEqual(6);
    expect(zone.vertices.length).toBeGreaterThanOrEqual(8);
    // 六方晶胞
    const hex = latticeFromParameters(1, 1, 1.633, 90, 90, 120);
    const hexZone = brillouinZone(hex, 4);
    expect(hexZone.volume).toBeCloseTo(reciprocalLattice(hex).reciprocalVolume, 3);
    expect(hexZone.faces.length).toBeGreaterThanOrEqual(8);
    expect(() => reciprocalLattice([[1, 0, 0], [2, 0, 0], [0, 0, 1]])).toThrow("input");
    expect(() => brillouinZone(cubic, 0)).toThrow("input");
  });
});
