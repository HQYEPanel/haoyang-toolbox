export { dilutionPlan, soluteMass, type DilutionResult, type SoluteMassResult } from "./solution";
export {
  absorbanceFromTransmittance,
  beerAbsorbance,
  beerConcentration,
  transmittanceFromAbsorbance,
  type BeerAbsorbanceResult,
} from "./spectroscopy";
export {
  FARADAY_CONSTANT,
  MOLAR_GAS_CONSTANT,
  nernstPotential,
  type NernstResult,
} from "./electrochem";
export { braggAngle, braggSpacing, type BraggAngleResult } from "./crystallography";
export { ISA, isaTroposphere, type AtmosphereState } from "./atmosphere";
export {
  ORBITAL_BODIES,
  hohmannTransfer,
  type HohmannResult,
  type OrbitalBody,
  type OrbitalBodyKey,
} from "./orbital";
export {
  GRAVITY,
  LAMINAR_MAX_RE,
  TURBULENT_MIN_RE,
  darcyFrictionFactor,
  flowRegime,
  pipeFlow,
  type FlowRegime,
  type PipeFlowInput,
  type PipeFlowResult,
} from "./fluid";
export {
  beamDeflection,
  rectangularInertia,
  type BeamInput,
  type BeamResult,
  type BeamSupport,
} from "./beam";
export {
  erf,
  erfc,
  normalCdf,
  normalInterval,
  normalPdf,
  normalQuantile,
  standardNormalQuantile,
} from "./statistics";
export { exponentialBiomass, growthFromTwoPoints, type GrowthParams } from "./microbiology";
export { clearanceFromHalfLife, eliminationParams, type ClearanceResult, type EliminationResult } from "./pk";
export { dnaFrames, normalizeSequence, reverseComplement, translateFrame, type DnaFrames } from "./dna";
export {
  CODON_ORDER,
  countCodons,
  type CodonCountEntry,
  type CodonCountResult,
} from "./codon-count";
export { analyzeOligo, molesFromMass, type OligoMoles, type OligoStats } from "./oligo";
export { bufferPh, bufferRatio, hydrogenFromPh, phFromHydrogen } from "./buffer";
export { GAS_CONSTANT_KJ, arrheniusRate, type ArrheniusResult } from "./kinetics";
export { scherrerSize, type ScherrerResult } from "./scherrer";
export { BUCKLING_EFFECTIVE_LENGTH, eulerBuckling, type BucklingEnd, type BucklingInput, type BucklingResult } from "./buckling";
export { KW_PER_METRIC_HP, TORQUE_POWER_FACTOR, powerFromTorque, torqueFromPower, type ShaftPowerResult } from "./shaft";
export { linearRegression, parsePointText, predictLinear, type Point, type PointParseResult, type RegressionResult } from "./regression";
export { binomialProbability, lgamma, poissonProbability, type DiscreteDistribution } from "./distributions";

export {
  ensureFinite,
  inputNumber,
  inputText,
  requireNonNegative,
  requirePositive,
  type FormulaField,
  type FormulaInputMode,
  type FormulaOutput,
  type FormulaOutputFormat,
  type FormulaSpec,
} from "./formula-core";
export { FORMULA_SPECS, getFormulaSpec } from "./formula-specs";
