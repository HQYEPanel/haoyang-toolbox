<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveSpc, type SpcInput, type SpcResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface SpPreset {
  key: "capable" | "marginal" | "offcenter" | "drift";
  mean: string;
  sigma: string;
  n: string;
  usl: string;
  lsl: string;
  shift: string;
}

const PRESETS: SpPreset[] = [
  { key: "capable", mean: "50", sigma: "1", n: "5", usl: "56", lsl: "44", shift: "0" },
  { key: "marginal", mean: "50", sigma: "1.2", n: "5", usl: "55", lsl: "45", shift: "0" },
  { key: "offcenter", mean: "51.5", sigma: "1", n: "5", usl: "55", lsl: "45", shift: "0" },
  { key: "drift", mean: "50", sigma: "1", n: "4", usl: "55", lsl: "45", shift: "1.5" },
];

const meanInput = ref(PRESETS[0]!.mean);
const sigmaInput = ref(PRESETS[0]!.sigma);
const nInput = ref(PRESETS[0]!.n);
const uslInput = ref(PRESETS[0]!.usl);
const lslInput = ref(PRESETS[0]!.lsl);
const shiftInput = ref(PRESETS[0]!.shift);

function applyPreset(p: SpPreset): void {
  meanInput.value = p.mean;
  sigmaInput.value = p.sigma;
  nInput.value = p.n;
  uslInput.value = p.usl;
  lslInput.value = p.lsl;
  shiftInput.value = p.shift;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.mean === meanInput.value.trim() &&
      p.sigma === sigmaInput.value.trim() &&
      p.n === nInput.value.trim() &&
      p.usl === uslInput.value.trim() &&
      p.lsl === lslInput.value.trim() &&
      p.shift === shiftInput.value.trim(),
  );
  return match?.key ?? "";
});

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const rawStep = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * pow);
  const step = candidates.find((c) => c >= rawStep) ?? candidates[candidates.length - 1]!;
  const start = Math.ceil(min / step - 1e-9) * step;
  const out: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

const view = computed<{ result: SpcResult | null; error: string }>(() => {
  const nums = [
    readNumber(meanInput.value),
    readNumber(sigmaInput.value),
    readNumber(nInput.value),
    readNumber(uslInput.value),
    readNumber(lslInput.value),
    readNumber(shiftInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.spc-lab.invalid") };
  try {
    const [mean, sigma, subgroupSize, usl, lsl, meanShiftSigma] = nums as number[];
    const input: SpcInput = {
      mean: mean!,
      sigma: sigma!,
      subgroupSize: subgroupSize!,
      usl: usl!,
      lsl: lsl!,
      meanShiftSigma: meanShiftSigma!,
    };
    return { result: solveSpc(input), error: "" };
  } catch {
    return { result: null, error: t("tools.spc-lab.invalid") };
  }
});

const XC = { W: 540, H: 250, left: 56, right: 18, top: 18, bottom: 40 };
const RC = { W: 540, H: 226, left: 56, right: 18, top: 18, bottom: 40 };
const CAP = { W: 540, H: 262, left: 52, right: 18, top: 18, bottom: 42 };

const xbarPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = XC.W - XC.left - XC.right;
  const plotH = XC.H - XC.top - XC.bottom;
  const values = r.subgroups.map((s) => s.mean).concat([r.uclX, r.lclX]);
  const lo0 = Math.min(...values);
  const hi0 = Math.max(...values);
  const pad = Math.max(1e-6, (hi0 - lo0) * 0.1);
  const lo = lo0 - pad;
  const hi = hi0 + pad;
  const xOf = (index: number): number => XC.left + ((index - 1) / 24) * plotW;
  const yOf = (v: number): number => XC.top + ((hi - v) / (hi - lo)) * plotH;
  return {
    points: r.subgroups.map((s) => ({ x: xOf(s.index), y: yOf(s.mean), out: s.meanOut, index: s.index })),
    uclY: yOf(r.uclX),
    lclY: yOf(r.lclX),
    clY: yOf(r.clX),
    yTicks: niceTicks(lo, hi, 4).map((v) => ({ v, y: yOf(v) })),
    xTicks: [1, 5, 10, 15, 20, 25].map((i) => ({ i, x: xOf(i) })),
    plotW,
    plotH,
  };
});

const rPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = RC.W - RC.left - RC.right;
  const plotH = RC.H - RC.top - RC.bottom;
  const hi = Math.max(r.uclR, ...r.subgroups.map((s) => s.range)) * 1.12;
  const lo = 0;
  const xOf = (index: number): number => RC.left + ((index - 1) / 24) * plotW;
  const yOf = (v: number): number => RC.top + ((hi - v) / (hi - lo)) * plotH;
  return {
    points: r.subgroups.map((s) => ({ x: xOf(s.index), y: yOf(s.range), out: s.rangeOut, index: s.index })),
    uclY: yOf(r.uclR),
    clY: yOf(r.rBar),
    lclY: yOf(r.lclR),
    yTicks: niceTicks(lo, hi, 4).map((v) => ({ v, y: yOf(v) })),
    xTicks: [1, 5, 10, 15, 20, 25].map((i) => ({ i, x: xOf(i) })),
    plotW,
    plotH,
  };
});

const capPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CAP.W - CAP.left - CAP.right;
  const plotH = CAP.H - CAP.top - CAP.bottom;
  const dist = r.distribution;
  const x0 = dist[0]!.x;
  const x1 = dist[dist.length - 1]!.x;
  const yMax = Math.max(...dist.map((p) => p.pdf)) * 1.12;
  const xOf = (x: number): number => CAP.left + ((x - x0) / (x1 - x0)) * plotW;
  const yOf = (y: number): number => CAP.top + (1 - y / yMax) * plotH;
  const baseY = CAP.top + plotH;
  const pdfAt = (x: number): number => {
    for (let i = 1; i < dist.length; i += 1) {
      const a = dist[i - 1]!;
      const b = dist[i]!;
      if (x <= b.x) {
        const f = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x);
        return a.pdf + (b.pdf - a.pdf) * Math.max(0, Math.min(1, f));
      }
    }
    return dist[dist.length - 1]!.pdf;
  };
  const pdfPath = dist
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.x).toFixed(2)},${yOf(p.pdf).toFixed(2)}`)
    .join("");
  const lslX = xOf(r.input.lsl);
  const uslX = xOf(r.input.usl);
  const leftPts = dist.filter((p) => p.x <= r.input.lsl);
  const rightPts = dist.filter((p) => p.x >= r.input.usl);
  const leftPath =
    `M${xOf(x0).toFixed(2)},${baseY.toFixed(2)}` +
    leftPts.map((p) => `L${xOf(p.x).toFixed(2)},${yOf(p.pdf).toFixed(2)}`).join("") +
    `L${lslX.toFixed(2)},${yOf(pdfAt(r.input.lsl)).toFixed(2)}L${lslX.toFixed(2)},${baseY.toFixed(2)}Z`;
  const rightPath =
    `M${uslX.toFixed(2)},${baseY.toFixed(2)}L${uslX.toFixed(2)},${yOf(pdfAt(r.input.usl)).toFixed(2)}` +
    rightPts.map((p) => `L${xOf(p.x).toFixed(2)},${yOf(p.pdf).toFixed(2)}`).join("") +
    `L${xOf(x1).toFixed(2)},${baseY.toFixed(2)}Z`;
  return {
    pdfPath,
    leftPath,
    rightPath,
    lslX,
    uslX,
    meanX: xOf(r.input.mean),
    xTicks: niceTicks(x0, x1, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: [0, yMax * 0.5].map((v) => ({ v, y: yOf(v) })),
    baseY,
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.spc-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`spc-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.spc-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.spc-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="spc-mean">{{ t("tools.spc-lab.fields.mean") }}</label>
          <input id="spc-mean" v-model="meanInput" class="hy-input spc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="spc-sigma">{{ t("tools.spc-lab.fields.sigma") }}</label>
          <input id="spc-sigma" v-model="sigmaInput" class="hy-input spc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="spc-n">{{ t("tools.spc-lab.fields.subgroupSize") }}</label>
          <input id="spc-n" v-model="nInput" class="hy-input spc-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="spc-usl">{{ t("tools.spc-lab.fields.usl") }}</label>
          <input id="spc-usl" v-model="uslInput" class="hy-input spc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="spc-lsl">{{ t("tools.spc-lab.fields.lsl") }}</label>
          <input id="spc-lsl" v-model="lslInput" class="hy-input spc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="spc-shift">{{ t("tools.spc-lab.fields.meanShiftSigma") }}</label>
          <input id="spc-shift" v-model="shiftInput" class="hy-input spc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="spc-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && xbarPlot && rPlot && capPlot">
        <div class="spc-layout">
          <div class="spc-main">
            <div class="spc-chart-head">
              <span class="spc-sub">{{ t("tools.spc-lab.labels.chartXbar") }}</span>
              <span class="spc-legend">
                <span><i class="spc-swatch spc-swatch--mean" />{{ t("tools.spc-lab.labels.sampleMean") }}</span>
                <span><i class="spc-swatch spc-swatch--limit" />{{ t("tools.spc-lab.labels.controlLimit") }}</span>
                <span><i class="spc-swatch spc-swatch--center" />{{ t("tools.spc-lab.labels.centerLine") }}</span>
              </span>
            </div>
            <svg id="spc-svg-xbar" class="spc-svg" :viewBox="`0 0 ${XC.W} ${XC.H}`" role="img" :aria-label="t('tools.spc-lab.labels.chartXbar')">
              <line v-for="(tick, i) in xbarPlot.yTicks" :key="`xy${i}`" :x1="XC.left" :y1="tick.y" :x2="XC.W - XC.right" :y2="tick.y" class="spc-grid" />
              <line v-for="(tick, i) in xbarPlot.xTicks" :key="`xx${i}`" :x1="tick.x" :y1="XC.top" :x2="tick.x" :y2="XC.H - XC.bottom" class="spc-grid" />
              <line :x1="XC.left" :y1="xbarPlot.uclY" :x2="XC.W - XC.right" :y2="xbarPlot.uclY" class="spc-ucl" />
              <line :x1="XC.left" :y1="xbarPlot.lclY" :x2="XC.W - XC.right" :y2="xbarPlot.lclY" class="spc-lcl" />
              <line :x1="XC.left" :y1="xbarPlot.clY" :x2="XC.W - XC.right" :y2="xbarPlot.clY" class="spc-cl" />
              <polyline :points="xbarPlot.points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')" class="spc-join" fill="none" />
              <circle
                v-for="p in xbarPlot.points"
                :key="`xp${p.index}`"
                :cx="p.x"
                :cy="p.y"
                r="3.6"
                class="spc-pt"
                :class="{ 'spc-pt--out': p.out }"
              />
              <text v-for="(tick, i) in xbarPlot.yTicks" :key="`xyl${i}`" :x="XC.left - 8" :y="tick.y + 4" class="spc-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in xbarPlot.xTicks" :key="`xxl${i}`" :x="tick.x" :y="XC.H - 20" class="spc-tick" text-anchor="middle">{{ tick.i }}</text>
              <text :x="XC.left + xbarPlot.plotW / 2" :y="XC.H - 5" class="spc-ax" text-anchor="middle">{{ t("tools.spc-lab.labels.axisSubgroup") }}</text>
              <text :x="14" :y="XC.top + xbarPlot.plotH / 2" class="spc-ax" text-anchor="middle" :transform="`rotate(-90 14 ${XC.top + xbarPlot.plotH / 2})`">{{ t("tools.spc-lab.labels.axisMean") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.spc-lab.notes.xbar") }}</p>

            <div class="spc-chart-head">
              <span class="spc-sub">{{ t("tools.spc-lab.labels.chartR") }}</span>
              <span class="spc-legend">
                <span><i class="spc-swatch spc-swatch--mean" />{{ t("tools.spc-lab.labels.sampleRange") }}</span>
                <span><i class="spc-swatch spc-swatch--limit" />{{ t("tools.spc-lab.labels.controlLimit") }}</span>
              </span>
            </div>
            <svg id="spc-svg-r" class="spc-svg" :viewBox="`0 0 ${RC.W} ${RC.H}`" role="img" :aria-label="t('tools.spc-lab.labels.chartR')">
              <line v-for="(tick, i) in rPlot.yTicks" :key="`ry${i}`" :x1="RC.left" :y1="tick.y" :x2="RC.W - RC.right" :y2="tick.y" class="spc-grid" />
              <line v-for="(tick, i) in rPlot.xTicks" :key="`rx${i}`" :x1="tick.x" :y1="RC.top" :x2="tick.x" :y2="RC.H - RC.bottom" class="spc-grid" />
              <line :x1="RC.left" :y1="rPlot.uclY" :x2="RC.W - RC.right" :y2="rPlot.uclY" class="spc-ucl" />
              <line :x1="RC.left" :y1="rPlot.lclY" :x2="RC.W - RC.right" :y2="rPlot.lclY" class="spc-ucl" />
              <line :x1="RC.left" :y1="rPlot.clY" :x2="RC.W - RC.right" :y2="rPlot.clY" class="spc-cl" />
              <polyline :points="rPlot.points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')" class="spc-join" fill="none" />
              <circle
                v-for="p in rPlot.points"
                :key="`rp${p.index}`"
                :cx="p.x"
                :cy="p.y"
                r="3.6"
                class="spc-pt spc-pt--range"
                :class="{ 'spc-pt--out': p.out }"
              />
              <text v-for="(tick, i) in rPlot.yTicks" :key="`ryl${i}`" :x="RC.left - 8" :y="tick.y + 4" class="spc-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in rPlot.xTicks" :key="`rxl${i}`" :x="tick.x" :y="RC.H - 20" class="spc-tick" text-anchor="middle">{{ tick.i }}</text>
              <text :x="RC.left + rPlot.plotW / 2" :y="RC.H - 5" class="spc-ax" text-anchor="middle">{{ t("tools.spc-lab.labels.axisSubgroup") }}</text>
              <text :x="14" :y="RC.top + rPlot.plotH / 2" class="spc-ax" text-anchor="middle" :transform="`rotate(-90 14 ${RC.top + rPlot.plotH / 2})`">{{ t("tools.spc-lab.labels.axisRange") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.spc-lab.notes.r") }}</p>

            <div class="spc-chart-head">
              <span class="spc-sub">{{ t("tools.spc-lab.labels.chartCapability") }}</span>
              <span class="spc-legend">
                <span><i class="spc-swatch spc-swatch--pdf" />{{ t("tools.spc-lab.labels.pdfCurve") }}</span>
                <span><i class="spc-swatch spc-swatch--spec" />{{ t("tools.spc-lab.labels.specLine") }}</span>
                <span><i class="spc-swatch spc-swatch--tail" />{{ t("tools.spc-lab.labels.outOfSpec") }}</span>
              </span>
            </div>
            <svg id="spc-svg-cap" class="spc-svg" :viewBox="`0 0 ${CAP.W} ${CAP.H}`" role="img" :aria-label="t('tools.spc-lab.labels.chartCapability')">
              <line v-for="(tick, i) in capPlot.yTicks" :key="`cy${i}`" :x1="CAP.left" :y1="tick.y" :x2="CAP.W - CAP.right" :y2="tick.y" class="spc-grid" />
              <line v-for="(tick, i) in capPlot.xTicks" :key="`cx${i}`" :x1="tick.x" :y1="CAP.top" :x2="tick.x" :y2="capPlot.baseY" class="spc-grid" />
              <line :x1="CAP.left" :y1="capPlot.baseY" :x2="CAP.W - CAP.right" :y2="capPlot.baseY" class="spc-axis" />
              <path :d="capPlot.leftPath" class="spc-tail" />
              <path :d="capPlot.rightPath" class="spc-tail" />
              <path id="spc-pdf-curve" :d="capPlot.pdfPath" class="spc-pdf" fill="none" />
              <line id="spc-lsl-line" :x1="capPlot.lslX" :y1="CAP.top" :x2="capPlot.lslX" :y2="capPlot.baseY" class="spc-spec" />
              <line id="spc-usl-line" :x1="capPlot.uslX" :y1="CAP.top" :x2="capPlot.uslX" :y2="capPlot.baseY" class="spc-spec" />
              <line id="spc-mean-line" :x1="capPlot.meanX" :y1="CAP.top" :x2="capPlot.meanX" :y2="capPlot.baseY" class="spc-mean" />
              <text v-for="(tick, i) in capPlot.xTicks" :key="`cxl${i}`" :x="tick.x" :y="CAP.H - 20" class="spc-tick" text-anchor="middle">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in capPlot.yTicks" :key="`cyl${i}`" :x="CAP.left - 8" :y="tick.y + 4" class="spc-tick" text-anchor="end">{{ fmt(tick.v, 3) }}</text>
              <text :x="CAP.left + capPlot.plotW / 2" :y="CAP.H - 5" class="spc-ax" text-anchor="middle">{{ t("tools.spc-lab.labels.axisValue") }}</text>
              <text :x="14" :y="CAP.top + capPlot.plotH / 2" class="spc-ax" text-anchor="middle" :transform="`rotate(-90 14 ${CAP.top + capPlot.plotH / 2})`">{{ t("tools.spc-lab.labels.axisPdf") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.spc-lab.notes.capability") }}</p>
          </div>

          <div class="spc-side">
            <p class="spc-status" :class="`spc-status--${view.result.status}`">
              <span id="spc-status">{{ t(`tools.spc-lab.statuses.${view.result.status}`) }}</span>
            </p>
            <h3 class="spc-sub">{{ t("tools.spc-lab.labels.limitsGroup") }}</h3>
            <dl class="hy-kv spc-kv">
              <dt>{{ t("tools.spc-lab.labels.uclX") }}</dt>
              <dd><span id="spc-uclx" class="hy-code">{{ fmt(view.result.uclX, 4) }}</span></dd>
              <dt>{{ t("tools.spc-lab.labels.lclX") }}</dt>
              <dd><span id="spc-lclx" class="hy-code">{{ fmt(view.result.lclX, 4) }}</span></dd>
              <dt>{{ t("tools.spc-lab.labels.rBar") }}</dt>
              <dd><span id="spc-rbar" class="hy-code">{{ fmt(view.result.rBar, 4) }}</span></dd>
              <dt>{{ t("tools.spc-lab.labels.uclR") }}</dt>
              <dd><span id="spc-uclr" class="hy-code">{{ fmt(view.result.uclR, 4) }}</span></dd>
              <dt>{{ t("tools.spc-lab.labels.lclR") }}</dt>
              <dd><span id="spc-lclr" class="hy-code">{{ fmt(view.result.lclR, 4) }}</span></dd>
              <dt>{{ t("tools.spc-lab.labels.outPoints") }}</dt>
              <dd><span id="spc-outmean" class="hy-code">{{ view.result.outMean }}</span> · <span id="spc-outrange" class="hy-code">{{ view.result.outRange }}</span></dd>
            </dl>
            <h3 class="spc-sub">{{ t("tools.spc-lab.labels.capGroup") }}</h3>
            <dl class="hy-kv spc-kv">
              <dt>{{ t("tools.spc-lab.labels.cp") }}</dt>
              <dd><span id="spc-cp" class="hy-code">{{ fmt(view.result.cp, 4) }}</span></dd>
              <dt>{{ t("tools.spc-lab.labels.cpk") }}</dt>
              <dd><span id="spc-cpk" class="hy-code">{{ fmt(view.result.cpk, 4) }}</span></dd>
              <dt>{{ t("tools.spc-lab.labels.cpm") }}</dt>
              <dd><span id="spc-cpm" class="hy-code">{{ fmt(view.result.cpm, 4) }}</span></dd>
              <dt>{{ t("tools.spc-lab.labels.offCenter") }}</dt>
              <dd><span id="spc-k" class="hy-code">{{ fmt(view.result.offCenterK, 3) }}</span></dd>
              <dt>{{ t("tools.spc-lab.labels.sigmaLevel") }}</dt>
              <dd><span id="spc-sigma-out" class="hy-code">{{ fmt(view.result.sigmaLevel, 3) }} σ</span></dd>
              <dt>{{ t("tools.spc-lab.labels.ppm") }}</dt>
              <dd><span id="spc-ppm" class="hy-code">{{ fmt(view.result.ppm, 3) }} ppm</span></dd>
              <dt>{{ t("tools.spc-lab.labels.yieldPct") }}</dt>
              <dd><span id="spc-yield" class="hy-code">{{ fmt(view.result.yieldPct, 4) }}%</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.spc-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.spc-mono {
  font-family: var(--hy-mono);
}
.spc-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.spc-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.spc-side {
  flex: 0 0 256px;
  min-width: 224px;
}
.spc-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.spc-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.spc-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.spc-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.spc-axis {
  stroke: #9ca3af;
  stroke-width: 1.2;
}
.spc-ucl,
.spc-lcl {
  stroke: #dc2626;
  stroke-width: 1.5;
  stroke-dasharray: 6 4;
}
.spc-cl {
  stroke: #0f766e;
  stroke-width: 1.5;
}
.spc-join {
  stroke: #94a3b8;
  stroke-width: 1.2;
}
.spc-pt {
  fill: #2563eb;
  stroke: var(--hy-surface);
  stroke-width: 1.2;
}
.spc-pt--range {
  fill: #7c3aed;
}
.spc-pt--out {
  fill: #dc2626;
}
.spc-pdf {
  stroke: #2563eb;
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.spc-tail {
  fill: rgba(220, 38, 38, 0.28);
}
.spc-spec {
  stroke: #d97706;
  stroke-width: 1.6;
  stroke-dasharray: 6 4;
}
.spc-mean {
  stroke: #0f766e;
  stroke-width: 1.5;
  stroke-dasharray: 3 4;
}
.spc-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.spc-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.spc-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.spc-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.spc-swatch--mean {
  background: #2563eb;
}
.spc-swatch--limit {
  background: #dc2626;
}
.spc-swatch--center {
  background: #0f766e;
}
.spc-swatch--pdf {
  background: #2563eb;
}
.spc-swatch--spec {
  background: #d97706;
}
.spc-swatch--tail {
  background: rgba(220, 38, 38, 0.45);
}
.spc-status {
  display: inline-block;
  margin: 4px 0 10px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.spc-status--excellent,
.spc-status--capable {
  background: rgba(22, 163, 74, 0.14);
  color: #15803d;
}
.spc-status--marginal {
  background: rgba(217, 119, 6, 0.16);
  color: #b45309;
}
.spc-status--incapable {
  background: rgba(220, 38, 38, 0.14);
  color: #b91c1c;
}
.spc-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.spc-kv dt,
.spc-kv dd {
  white-space: nowrap;
}
</style>
