<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveRootLocus,
  type RootLocusInput,
  type RootLocusResult,
  type StepSample,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface RlPreset {
  key: "std" | "fast" | "lag" | "high";
  k: string;
  a: string;
  b: string;
  z: string;
  p: string;
  kc: string;
}

const PRESETS: RlPreset[] = [
  { key: "std", k: "2", a: "1", b: "4", z: "1", p: "10", kc: "4" },
  { key: "fast", k: "6", a: "1", b: "6", z: "0.8", p: "8", kc: "3" },
  { key: "lag", k: "2", a: "0.8", b: "5", z: "0.25", p: "0.05", kc: "1.2" },
  { key: "high", k: "20", a: "1", b: "4", z: "1", p: "12", kc: "6" },
];

const kInput = ref(PRESETS[0]!.k);
const aInput = ref(PRESETS[0]!.a);
const bInput = ref(PRESETS[0]!.b);
const zInput = ref(PRESETS[0]!.z);
const pInput = ref(PRESETS[0]!.p);
const kcInput = ref(PRESETS[0]!.kc);

function applyPreset(p: RlPreset): void {
  kInput.value = p.k;
  aInput.value = p.a;
  bInput.value = p.b;
  zInput.value = p.z;
  pInput.value = p.p;
  kcInput.value = p.kc;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.k === kInput.value.trim() &&
      p.a === aInput.value.trim() &&
      p.b === bInput.value.trim() &&
      p.z === zInput.value.trim() &&
      p.p === pInput.value.trim() &&
      p.kc === kcInput.value.trim(),
  );
  return match?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((c) => c >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

const view = computed<{ result: RootLocusResult | null; error: string }>(() => {
  const nums = [
    readNumber(kInput.value),
    readNumber(aInput.value),
    readNumber(bInput.value),
    readNumber(zInput.value),
    readNumber(pInput.value),
    readNumber(kcInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.rootlocus-lab.invalid") };
  try {
    const [plantGainK, poleA, poleB, compZero, compPole, compGainKc] = nums as number[];
    const input: RootLocusInput = {
      plantGainK: plantGainK!,
      poleA: poleA!,
      poleB: poleB!,
      compZero: compZero!,
      compPole: compPole!,
      compGainKc: compGainKc!,
    };
    return { result: solveRootLocus(input), error: "" };
  } catch {
    return { result: null, error: t("tools.rootlocus-lab.invalid") };
  }
});

const LOCUS = { W: 540, H: 360, left: 46, right: 14, top: 14, bottom: 32 };

const locusPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  let reMin = Infinity;
  let reMax = -Infinity;
  let imMax = 1;
  for (const s of r.locus) {
    for (const pt of s.roots) {
      reMin = Math.min(reMin, pt.re);
      reMax = Math.max(reMax, pt.re);
      imMax = Math.max(imMax, Math.abs(pt.im));
    }
  }
  for (const pt of [...r.compensatedPoles, ...r.uncompensatedPoles]) {
    reMin = Math.min(reMin, pt.re);
    reMax = Math.max(reMax, pt.re);
    imMax = Math.max(imMax, Math.abs(pt.im));
  }
  reMax = Math.max(reMax, 1);
  reMin -= 0.5;
  reMax += 0.5;
  imMax *= 1.12;
  const plotW = LOCUS.W - LOCUS.left - LOCUS.right;
  const plotH = LOCUS.H - LOCUS.top - LOCUS.bottom;
  const xOf = (re: number): number => LOCUS.left + ((re - reMin) / (reMax - reMin)) * plotW;
  const yOf = (im: number): number => LOCUS.top + ((imMax - im) / (2 * imMax)) * plotH;
  const dots: { x: number; y: number }[] = [];
  for (const s of r.locus) {
    for (const pt of s.roots) dots.push({ x: xOf(pt.re), y: yOf(pt.im) });
  }
  const asym = r.asymptoteDeg
    .filter((deg) => deg !== 180)
    .map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const len = imMax / Math.abs(Math.sin(rad));
      return {
        x1: xOf(r.centroid),
        y1: yOf(0),
        x2: xOf(r.centroid + len * Math.cos(rad)),
        y2: yOf(imMax),
      };
    });
  // 180° 渐近线：沿负实轴到左边框
  asym.push({
    x1: xOf(r.centroid),
    y1: yOf(0),
    x2: LOCUS.left,
    y2: yOf(0),
  });
  const cross = (p: { re: number; im: number }, size = 4): { x1: number; y1: number; x2: number; y2: number }[] => {
    const x = xOf(p.re);
    const y = yOf(p.im);
    return [
      { x1: x - size, y1: y - size, x2: x + size, y2: y + size },
      { x1: x - size, y1: y + size, x2: x + size, y2: y - size },
    ];
  };
  return {
    dots,
    asym,
    zeroX: xOf(0),
    zeroY: yOf(0),
    breakPt: { x: xOf(r.breakaway.re), y: yOf(0) },
    uncompCross: r.uncompensatedPoles.flatMap((pt) => cross(pt, 4)),
    compCross: r.compensatedPoles.flatMap((pt) => cross(pt, 3.2)),
    reTicks: niceTicks(reMin, reMax, 5).map((v) => ({ v, x: xOf(v) })),
    imTicks: niceTicks(-imMax, imMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
    reMin,
    reMax,
    imMax,
    xOf,
    yOf,
  };
});

const STEP = { W: 540, H: 250, left: 46, right: 14, top: 14, bottom: 36 };

const stepPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = STEP.W - STEP.left - STEP.right;
  const plotH = STEP.H - STEP.top - STEP.bottom;
  const tEnd = r.stepComp[r.stepComp.length - 1]!.t;
  let yMax = 1.1;
  let yMin = 0;
  for (const s of [...r.stepComp, ...r.stepUncomp]) {
    yMax = Math.max(yMax, s.y);
    yMin = Math.min(yMin, s.y);
  }
  yMax *= 1.06;
  yMin -= 0.04 * (yMax - yMin);
  const xOf = (time: number): number => STEP.left + (time / tEnd) * plotW;
  const yOf = (value: number): number => STEP.top + ((yMax - value) / (yMax - yMin)) * plotH;
  const pathOf = (series: StepSample[]): string => {
    let d = "";
    for (let i = 0; i < series.length; i += 1) {
      d += `${i === 0 ? "M" : "L"}${xOf(series[i]!.t).toFixed(2)},${yOf(series[i]!.y).toFixed(2)}`;
    }
    return d;
  };
  return {
    dComp: pathOf(r.stepComp),
    dUncomp: pathOf(r.stepUncomp),
    spY: yOf(1),
    xTicks: niceTicks(0, tEnd, 5).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(yMin, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.rootlocus-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`rl-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.rootlocus-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.rootlocus-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="rl-k">{{ t("tools.rootlocus-lab.fields.plantGainK") }}</label>
          <input id="rl-k" v-model="kInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rl-a">{{ t("tools.rootlocus-lab.fields.poleA") }}</label>
          <input id="rl-a" v-model="aInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rl-b">{{ t("tools.rootlocus-lab.fields.poleB") }}</label>
          <input id="rl-b" v-model="bInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rl-z">{{ t("tools.rootlocus-lab.fields.compZero") }}</label>
          <input id="rl-z" v-model="zInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rl-p">{{ t("tools.rootlocus-lab.fields.compPole") }}</label>
          <input id="rl-p" v-model="pInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rl-kc">{{ t("tools.rootlocus-lab.fields.compGainKc") }}</label>
          <input id="rl-kc" v-model="kcInput" class="hy-input rl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="rl-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && locusPlot && stepPlot">
        <div class="rl-layout">
          <div class="rl-main">
            <div class="rl-chart-head">
              <span class="rl-sub">{{ t("tools.rootlocus-lab.labels.chartLocus") }}</span>
              <span class="rl-legend">
                <span><i class="rl-dot" />{{ t("tools.rootlocus-lab.labels.legendLocus") }}</span>
                <span><i class="rl-cross-icon" />{{ t("tools.rootlocus-lab.labels.legendPoles") }}</span>
                <span><i class="rl-ring-icon" />{{ t("tools.rootlocus-lab.labels.legendCompPoles") }}</span>
                <span><i class="rl-diamond-icon" />{{ t("tools.rootlocus-lab.labels.legendBreak") }}</span>
                <span><i class="rl-dash-icon" />{{ t("tools.rootlocus-lab.labels.legendAsymp") }}</span>
              </span>
            </div>
            <svg id="rl-svg-locus" class="rl-svg" :viewBox="`0 0 ${LOCUS.W} ${LOCUS.H}`" role="img" :aria-label="t('tools.rootlocus-lab.labels.chartLocus')">
              <line v-for="(tick, i) in locusPlot.imTicks" :key="`ry${i}`" :x1="LOCUS.left" :y1="tick.y" :x2="LOCUS.W - LOCUS.right" :y2="tick.y" class="rl-grid" />
              <line v-for="(tick, i) in locusPlot.reTicks" :key="`rx${i}`" :x1="tick.x" :y1="LOCUS.top" :x2="tick.x" :y2="LOCUS.H - LOCUS.bottom" class="rl-grid" />
              <line :x1="LOCUS.left" :y1="locusPlot.zeroY" :x2="LOCUS.W - LOCUS.right" :y2="locusPlot.zeroY" class="rl-axis" />
              <line :x1="locusPlot.zeroX" :y1="LOCUS.top" :x2="locusPlot.zeroX" :y2="LOCUS.H - LOCUS.bottom" class="rl-axis" />
              <line v-for="(a, i) in locusPlot.asym" :key="`ra${i}`" :x1="a.x1" :y1="a.y1" :x2="a.x2" :y2="a.y2" class="rl-asym" />
              <circle v-for="(d, i) in locusPlot.dots" :key="`rd${i}`" :cx="d.x" :cy="d.y" r="1.25" class="rl-locus-dot" />
              <line v-for="(c, i) in locusPlot.uncompCross" :key="`rc${i}`" :x1="c.x1" :y1="c.y1" :x2="c.x2" :y2="c.y2" class="rl-cross-uncomp" />
              <line v-for="(c, i) in locusPlot.compCross" :key="`rk${i}`" :x1="c.x1" :y1="c.y1" :x2="c.x2" :y2="c.y2" class="rl-cross-comp" />
              <circle :cx="locusPlot.breakPt.x" :cy="locusPlot.breakPt.y" r="3.4" class="rl-break" />
              <text v-for="(tick, i) in locusPlot.reTicks" :key="`rxl${i}`" :x="tick.x" :y="LOCUS.H - 18" class="rl-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text v-for="(tick, i) in locusPlot.imTicks" :key="`ryl${i}`" :x="LOCUS.left - 6" :y="tick.y + 3" class="rl-tick" text-anchor="end">{{ fmt(tick.v, 1) }}</text>
              <text :x="LOCUS.left + locusPlot.plotW / 2" :y="LOCUS.H - 4" class="rl-ax" text-anchor="middle">{{ t("tools.rootlocus-lab.labels.axisReal") }}</text>
              <text :x="12" :y="LOCUS.top + locusPlot.plotH / 2" class="rl-ax" text-anchor="middle" :transform="`rotate(-90 12 ${LOCUS.top + locusPlot.plotH / 2})`">{{ t("tools.rootlocus-lab.labels.axisImag") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.rootlocus-lab.notes.locus") }}</p>

            <div class="rl-chart-head">
              <span class="rl-sub">{{ t("tools.rootlocus-lab.labels.chartStep") }}</span>
              <span class="rl-legend">
                <span><i class="rl-swatch rl-swatch--u" />{{ t("tools.rootlocus-lab.labels.legendUncompStep") }}</span>
                <span><i class="rl-swatch rl-swatch--c" />{{ t("tools.rootlocus-lab.labels.legendCompStep") }}</span>
              </span>
            </div>
            <svg id="rl-svg-step" class="rl-svg" :viewBox="`0 0 ${STEP.W} ${STEP.H}`" role="img" :aria-label="t('tools.rootlocus-lab.labels.chartStep')">
              <line v-for="(tick, i) in stepPlot.yTicks" :key="`sy${i}`" :x1="STEP.left" :y1="tick.y" :x2="STEP.W - STEP.right" :y2="tick.y" class="rl-grid" />
              <line v-for="(tick, i) in stepPlot.xTicks" :key="`sx${i}`" :x1="tick.x" :y1="STEP.top" :x2="tick.x" :y2="STEP.H - STEP.bottom" class="rl-grid" />
              <line :x1="STEP.left" :y1="stepPlot.spY" :x2="STEP.W - STEP.right" :y2="stepPlot.spY" class="rl-sp" />
              <path id="rl-path-uncomp" :d="stepPlot.dUncomp" class="rl-curve-u" fill="none" />
              <path id="rl-path-comp" :d="stepPlot.dComp" class="rl-curve-c" fill="none" />
              <text v-for="(tick, i) in stepPlot.yTicks" :key="`syl${i}`" :x="STEP.left - 6" :y="tick.y + 3" class="rl-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in stepPlot.xTicks" :key="`sxl${i}`" :x="tick.x" :y="STEP.H - 18" class="rl-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="STEP.left + stepPlot.plotW / 2" :y="STEP.H - 4" class="rl-ax" text-anchor="middle">{{ t("tools.rootlocus-lab.labels.axisTime") }}</text>
              <text :x="12" :y="STEP.top + stepPlot.plotH / 2" class="rl-ax" text-anchor="middle" :transform="`rotate(-90 12 ${STEP.top + stepPlot.plotH / 2})`">{{ t("tools.rootlocus-lab.labels.axisY") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.rootlocus-lab.notes.step") }}</p>
          </div>

          <div class="rl-side">
            <h3 class="rl-sub">{{ t("tools.rootlocus-lab.labels.groupMargins") }}</h3>
            <table class="rl-table">
              <thead>
                <tr>
                  <th>{{ t("tools.rootlocus-lab.labels.colItem") }}</th>
                  <th>{{ t("tools.rootlocus-lab.labels.colUncomp") }}</th>
                  <th>{{ t("tools.rootlocus-lab.labels.colComp") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{{ t("tools.rootlocus-lab.labels.pm") }}</td>
                  <td><span id="rl-pm-u">{{ fmt(view.result.uncompensated.pmDeg, 2) }}</span></td>
                  <td><span id="rl-pm-c">{{ fmt(view.result.compensated.pmDeg, 2) }}</span></td>
                </tr>
                <tr>
                  <td>{{ t("tools.rootlocus-lab.labels.gm") }}</td>
                  <td><span id="rl-gm-u">{{ fmt(view.result.uncompensated.gmDb, 2) }}</span></td>
                  <td><span id="rl-gm-c">{{ fmt(view.result.compensated.gmDb, 2) }}</span></td>
                </tr>
                <tr>
                  <td>{{ t("tools.rootlocus-lab.labels.wc") }}</td>
                  <td><span id="rl-wc-u">{{ fmt(view.result.uncompensated.wc, 3) }}</span></td>
                  <td><span id="rl-wc-c">{{ fmt(view.result.compensated.wc, 3) }}</span></td>
                </tr>
                <tr>
                  <td>{{ t("tools.rootlocus-lab.labels.wg") }}</td>
                  <td><span id="rl-wg-u">{{ fmt(view.result.uncompensated.wg, 3) }}</span></td>
                  <td><span id="rl-wg-c">{{ fmt(view.result.compensated.wg, 3) }}</span></td>
                </tr>
                <tr>
                  <td>{{ t("tools.rootlocus-lab.labels.status") }}</td>
                  <td>
                    <span id="rl-stable-u" :class="view.result.uncompensated.stable ? 'rl-ok' : 'rl-bad'">
                      {{ t(view.result.uncompensated.stable ? "tools.rootlocus-lab.labels.stable" : "tools.rootlocus-lab.labels.unstable") }}
                    </span>
                  </td>
                  <td>
                    <span id="rl-stable-c" :class="view.result.compensated.stable ? 'rl-ok' : 'rl-bad'">
                      {{ t(view.result.compensated.stable ? "tools.rootlocus-lab.labels.stable" : "tools.rootlocus-lab.labels.unstable") }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>

            <h3 class="rl-sub">{{ t("tools.rootlocus-lab.labels.groupLocus") }}</h3>
            <dl class="hy-kv rl-kv">
              <dt>{{ t("tools.rootlocus-lab.labels.critK") }}</dt>
              <dd><span id="rl-crit-k" class="hy-code">{{ fmt(view.result.criticalK, 3) }}</span></dd>
              <dt>{{ t("tools.rootlocus-lab.labels.critOmega") }}</dt>
              <dd><span id="rl-crit-w" class="hy-code">{{ fmt(view.result.criticalOmega, 3) }}</span></dd>
              <dt>{{ t("tools.rootlocus-lab.labels.breakaway") }}</dt>
              <dd><span id="rl-break" class="hy-code">{{ fmt(view.result.breakaway.re, 4) }}</span></dd>
              <dt>{{ t("tools.rootlocus-lab.labels.centroid") }}</dt>
              <dd><span id="rl-centroid" class="hy-code">{{ fmt(view.result.centroid, 3) }}</span></dd>
            </dl>

            <h3 class="rl-sub">{{ t("tools.rootlocus-lab.labels.groupComp") }}</h3>
            <dl class="hy-kv rl-kv">
              <dt>{{ t("tools.rootlocus-lab.labels.compPoles") }}</dt>
              <dd><span id="rl-comp-poles" class="hy-code">{{ view.result.compensatedPoles.length }}</span></dd>
              <dt>{{ t("tools.rootlocus-lab.labels.overshoot") }}</dt>
              <dd><span id="rl-os" class="hy-code">{{ fmt(view.result.compOvershootPct, 2) }}%</span></dd>
              <dt>{{ t("tools.rootlocus-lab.labels.settling") }}</dt>
              <dd><span id="rl-ts" class="hy-code">{{ fmt(view.result.compSettlingS, 2) }} s</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.rootlocus-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.rl-mono {
  font-family: var(--hy-mono);
}
.rl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.rl-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.rl-side {
  flex: 0 0 258px;
  min-width: 226px;
}
.rl-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.rl-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.rl-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.rl-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.rl-axis {
  stroke: #78716c;
  stroke-width: 1.1;
}
.rl-sp {
  stroke: #57534e;
  stroke-width: 1.1;
  stroke-dasharray: 6 4;
}
.rl-asym {
  stroke: #a8a29e;
  stroke-width: 1.1;
  stroke-dasharray: 5 4;
}
.rl-locus-dot {
  fill: #2563eb;
  opacity: 0.72;
}
.rl-cross-uncomp {
  stroke: #b91c1c;
  stroke-width: 1.6;
}
.rl-cross-comp {
  stroke: #047857;
  stroke-width: 1.6;
}
.rl-break {
  fill: #f59e0b;
  stroke: #92400e;
  stroke-width: 1;
}
.rl-curve-u {
  stroke: #94a3b8;
  stroke-width: 1.6;
  stroke-dasharray: 5 3;
}
.rl-curve-c {
  stroke: #2563eb;
  stroke-width: 2;
}
.rl-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.rl-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.rl-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.rl-dot,
.rl-cross-icon,
.rl-ring-icon,
.rl-diamond-icon,
.rl-dash-icon,
.rl-swatch {
  display: inline-block;
  margin-right: 4px;
  vertical-align: middle;
}
.rl-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #2563eb;
}
.rl-cross-icon {
  width: 8px;
  height: 8px;
  background:
    linear-gradient(45deg, transparent 40%, #b91c1c 40%, #b91c1c 60%, transparent 60%),
    linear-gradient(-45deg, transparent 40%, #b91c1c 40%, #b91c1c 60%, transparent 60%);
}
.rl-ring-icon {
  width: 8px;
  height: 8px;
  border: 2px solid #047857;
  border-radius: 2px;
  box-sizing: border-box;
}
.rl-diamond-icon {
  width: 7px;
  height: 7px;
  background: #f59e0b;
  transform: rotate(45deg);
}
.rl-dash-icon {
  width: 14px;
  height: 0;
  border-top: 1.5px dashed #a8a29e;
}
.rl-swatch {
  width: 15px;
  height: 3px;
  border-radius: 2px;
}
.rl-swatch--u {
  background: repeating-linear-gradient(90deg, #94a3b8 0 4px, transparent 4px 7px);
}
.rl-swatch--c {
  background: #2563eb;
}
.rl-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  overflow: hidden;
  margin-bottom: 6px;
}
.rl-table th,
.rl-table td {
  padding: 4px 7px;
  border-bottom: 1px solid var(--hy-border);
  text-align: right;
  white-space: nowrap;
}
.rl-table th:first-child,
.rl-table td:first-child {
  text-align: left;
  color: var(--hy-muted);
}
.rl-table td {
  font-family: var(--hy-mono);
}
.rl-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
}
.rl-table tr:last-child td {
  border-bottom: 0;
}
.rl-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.rl-kv dt {
  font-size: 12.5px;
}
.rl-kv dd {
  font-size: 13px;
}
.rl-kv dt,
.rl-kv dd {
  white-space: nowrap;
}
.rl-ok {
  color: #047857;
}
.rl-bad {
  color: #b91c1c;
}
</style>
