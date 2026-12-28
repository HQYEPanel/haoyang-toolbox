/**
 * 桩基础竖向承载力实验室（经验参数法）。
 * 单桩极限承载力标准值 Quk = up·Σqsik·li + qpk·Ap，特征值 Ra = Quk/2；
 * 桩身轴压承载力估算 fc·Ap；按桩数均分上部荷载并验算。
 */

export interface PileLayerInput {
  /** 土层厚度（m） */
  thicknessM: number;
  /** 桩侧阻力特征值 qsik（kPa） */
  sideKpa: number;
  /** 桩端阻力特征值 qpk（kPa），仅桩端所在层有效 */
  tipKpa: number;
}

export interface PileInput {
  diameterMm: number;
  lengthM: number;
  layers: PileLayerInput[];
  pileCount: number;
  /** 上部竖向荷载（含承台自重，kN） */
  loadKn: number;
  /** 桩身混凝土轴心抗压强度设计值（MPa） */
  concreteFcMpa: number;
}

export interface PileLayerResult {
  index: number;
  thicknessM: number;
  /** 桩在该层内的入土长度（m） */
  embedM: number;
  sideKpa: number;
  tipKpa: number;
  /** 该层侧阻力承担的极限承载力（kN） */
  sideCapacityKn: number;
  cumulativeKn: number;
}

export interface PileResult {
  input: PileInput;
  diameterM: number;
  perimeterM: number;
  areaM2: number;
  embedM: number;
  tipLayerIndex: number;
  shaftTotalKn: number;
  tipTotalKn: number;
  ultimateKn: number;
  characteristicKn: number;
  concreteCapacityKn: number;
  designCapacityKn: number;
  governing: "shaft" | "tip" | "concrete";
  perPileKn: number;
  totalCapacityKn: number;
  util: number;
  passes: boolean;
  layerResults: PileLayerResult[];
  maxDepthM: number;
}

export function solvePile(input: PileInput): PileResult {
  const { diameterMm, lengthM, layers, pileCount, loadKn, concreteFcMpa } = input;
  if ([diameterMm, lengthM, pileCount, loadKn, concreteFcMpa].some((v) => !Number.isFinite(v))) {
    throw new Error("input");
  }
  if (!Number.isInteger(pileCount) || pileCount < 1 || pileCount > 60) throw new Error("input");
  if (diameterMm < 300 || diameterMm > 2000) throw new Error("input");
  if (lengthM < 3 || lengthM > 80) throw new Error("input");
  if (loadKn < 50 || loadKn > 300000) throw new Error("input");
  if (concreteFcMpa < 10 || concreteFcMpa > 60) throw new Error("input");
  if (!Array.isArray(layers) || layers.length < 1 || layers.length > 5) throw new Error("input");
  let totalDepth = 0;
  for (const l of layers) {
    if (![l.thicknessM, l.sideKpa, l.tipKpa].every((v) => Number.isFinite(v))) throw new Error("input");
    if (l.thicknessM < 0.5 || l.thicknessM > 40) throw new Error("input");
    if (l.sideKpa < 5 || l.sideKpa > 220) throw new Error("input");
    if (l.tipKpa < 50 || l.tipKpa > 15000) throw new Error("input");
    totalDepth += l.thicknessM;
  }
  if (lengthM > totalDepth + 1e-9) throw new Error("input");

  const d = diameterMm / 1000;
  const ap = (Math.PI * d * d) / 4;
  const up = Math.PI * d;

  let remaining = lengthM;
  let shaft = 0;
  let tipLayerIndex = 0;
  let tipResistance = 0;
  const layerResults: PileLayerResult[] = [];
  for (let i = 0; i < layers.length; i += 1) {
    const layer = layers[i]!;
    const embed = Math.max(0, Math.min(remaining, layer.thicknessM));
    const cap = up * layer.sideKpa * embed;
    if (embed > 0) {
      shaft += cap;
      remaining -= embed;
      tipLayerIndex = i;
      if (remaining <= 1e-9) {
        tipResistance = layer.tipKpa * ap;
        layerResults.push({
          index: i,
          thicknessM: layer.thicknessM,
          embedM: embed,
          sideKpa: layer.sideKpa,
          tipKpa: layer.tipKpa,
          sideCapacityKn: cap,
          cumulativeKn: shaft,
        });
        break;
      }
    } else if (remaining <= 1e-9) {
      break;
    }
    layerResults.push({
      index: i,
      thicknessM: layer.thicknessM,
      embedM: embed,
      sideKpa: layer.sideKpa,
      tipKpa: layer.tipKpa,
      sideCapacityKn: cap,
      cumulativeKn: shaft,
    });
  }

  const ultimate = shaft + tipResistance;
  const characteristic = ultimate / 2;
  const concreteCapacity = concreteFcMpa * 1000 * ap;
  const designCapacity = Math.min(characteristic, concreteCapacity);
  const governing: PileResult["governing"] =
    concreteCapacity < characteristic ? "concrete" : tipResistance >= shaft ? "tip" : "shaft";
  const perPile = loadKn / pileCount;
  const util = perPile / designCapacity;

  return {
    input,
    diameterM: d,
    perimeterM: up,
    areaM2: ap,
    embedM: lengthM,
    tipLayerIndex,
    shaftTotalKn: shaft,
    tipTotalKn: tipResistance,
    ultimateKn: ultimate,
    characteristicKn: characteristic,
    concreteCapacityKn: concreteCapacity,
    designCapacityKn: designCapacity,
    governing,
    perPileKn: perPile,
    totalCapacityKn: characteristic * pileCount,
    util,
    passes: util <= 1,
    layerResults,
    maxDepthM: totalDepth,
  };
}
