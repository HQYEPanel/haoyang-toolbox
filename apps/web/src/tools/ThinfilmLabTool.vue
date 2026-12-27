<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveThinFilm, type ThinFilmInput, type ThinFilmResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface TfPreset {
  key: "mgf2" | "ideal" | "tio2" | "oblique";
  n1: string;
  d: string;
  n2: string;
  wl: string;
  ang: string;
}

const PRESETS: TfPreset[] = [
  { key: "mgf2", n1: "1.38", d: "100", n2: "1.52", wl: "550", ang: "0" },
  { key: "ideal", n1: "1.233", d: "111.5", n2: "1.52", wl: "550", ang: "0" },
  { key: "tio2", n1: "2.3", d: "60", n2: "1.52", wl: "550", ang: "0" },
  { key: "oblique", n1: "1.38", d: "120", n2: "1.52", wl: "550", ang: "45" },
];

const n1Input = ref(PRESETS[0]!.n1);
const dInput = ref(PRESETS[0]!.d);
const n2Input = ref(PRESETS[0]!.n2);
const wlInput = ref(PRESETS[0]!.wl);
const angInput = ref(PRESETS[0]!.ang);

function applyPreset(p: TfPreset): void {
  n1Input.value = p.n1;
  dInput.value = p.d;
  n2Input.value = p.n2;
  wlInput.value = p.wl;
  angInput.value = p.ang;
}

const activePreset = computed(() => {
  const m = PRESETS.find(
    (p) =>
      p.n1 === n1Input.value.trim() &&
      p.d === dInput.value.trim() &&
      p.n2 === n2Input.value.trim() &&
      p.wl === wlInput.value.trim() &&
      p.ang === angInput.value.trim(),
  );
  return m?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 3): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function pct(r: number): number {
  return r * 100;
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

const view = computed<{ result: ThinFilmResult | null; error: string }>(() => {
  const nums = [
    readNumber(n1Input.value),
    readNumber(dInput.value),
    readNumber(n2Input.value),
    readNumber(wlInput.value),
    readNumber(angInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.thinfilm-lab.invalid") };
  try {
    const [nFilm, thicknessNm, nSubstrate, wavelengthNm, angleDeg] = nums as number[];
    const input: ThinFilmInput = {
      nFilm: nFilm!,
      thicknessNm: thicknessNm!,
      nSubstrate: nSubstrate!,
      wavelengthNm: wavelengthNm!,
      angleDeg: angleDeg!,
    };
    return { result: solveThinFilm(input), error: "" };
  } catch {
    return { result: null, error: t("tools.thinfilm-lab.invalid") };
  }
});

const WL = { W: 540, H: 250, left: 52, right: 16, top: 16, bottom: 40 };
const TH = { W: 540, H: 250, left: 52, right: 16, top: 16, bottom: 40 };

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const wlPts = r.wavelengthCurve;
  const thPts = r.thicknessCurve;
  let maxVal = 0;
  for (const p of [...wlPts, ...thPts]) maxVal = Math.max(maxVal, pct(p.r));
  const yMax = Math.max(2, maxVal * 1.1);
  const wlX = { min: 400, max: 800 };
  const thX = { min: 0, max: 600 };

  const build = (
    spec: { W: number; H: number; left: number; right: number; top: number; bottom: number },
    pts: { x: number; r: number }[],
    xr: { min: number; max: number },
    curX: number,
    curVal: number,
  ) => {
    const plotW = spec.W - spec.left - spec.right;
    const plotH = spec.H - spec.top - spec.bottom;
    const xOf = (v: number): number => spec.left + ((v - xr.min) / (xr.max - xr.min)) * plotW;
    const yOf = (v: number): number => spec.top + ((yMax - v) / yMax) * plotH;
    let d = "";
    pts.forEach((p, i) => {
      d += `${i === 0 ? "M" : "L"}${xOf(p.x).toFixed(2)},${yOf(pct(p.r)).toFixed(2)}`;
    });
    return {
      d,
      curX: xOf(curX),
      curY: yOf(pct(curVal)),
      xTicks: niceTicks(xr.min, xr.max, 4).map((v) => ({ v, x: xOf(v) })),
      yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
      plotW,
      plotH,
    };
  };

  return {
    wl: build(WL, wlPts, wlX, r.input.wavelengthNm, r.reflectanceAvg),
    th: build(TH, thPts, thX, r.input.thicknessNm, r.reflectanceAvg),
    yMax,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.thinfilm-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`tf-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.thinfilm-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.thinfilm-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tf-n1">{{ t("tools.thinfilm-lab.fields.nFilm") }}</label>
          <input id="tf-n1" v-model="n1Input" class="hy-input tf-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-d">{{ t("tools.thinfilm-lab.fields.thickness") }}</label>
          <input id="tf-d" v-model="dInput" class="hy-input tf-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-n2">{{ t("tools.thinfilm-lab.fields.nSubstrate") }}</label>
          <input id="tf-n2" v-model="n2Input" class="hy-input tf-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-wl">{{ t("tools.thinfilm-lab.fields.wavelength") }}</label>
          <input id="tf-wl" v-model="wlInput" class="hy-input tf-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-ang">{{ t("tools.thinfilm-lab.fields.angle") }}</label>
          <input id="tf-ang" v-model="angInput" class="hy-input tf-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="tf-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="tf-layout">
          <div class="tf-main">
            <div class="tf-chart-head">
              <span class="tf-sub">{{ t("tools.thinfilm-lab.labels.chartWl") }}</span>
              <span class="tf-legend">
                <span><i class="tf-swatch" />{{ t("tools.thinfilm-lab.labels.legendCurve") }}</span>
                <span><i class="tf-dot" />{{ t("tools.thinfilm-lab.labels.legendPoint") }}</span>
              </span>
            </div>
            <svg id="tf-svg-wl" class="tf-svg" :viewBox="`0 0 ${WL.W} ${WL.H}`" role="img" :aria-label="t('tools.thinfilm-lab.labels.chartWl')">
              <line v-for="(tick, i) in chart.wl.yTicks" :key="`wy${i}`" :x1="WL.left" :y1="tick.y" :x2="WL.W - WL.right" :y2="tick.y" class="tf-grid" />
              <line v-for="(tick, i) in chart.wl.xTicks" :key="`wx${i}`" :x1="tick.x" :y1="WL.top" :x2="tick.x" :y2="WL.H - WL.bottom" class="tf-grid" />
              <path id="tf-path-wl" :d="chart.wl.d" class="tf-curve" fill="none" />
              <line :x1="chart.wl.curX" :y1="WL.top" :x2="chart.wl.curX" :y2="WL.H - WL.bottom" class="tf-mark" />
              <circle :cx="chart.wl.curX" :cy="chart.wl.curY" r="3.6" class="tf-point" />
              <text v-for="(tick, i) in chart.wl.yTicks" :key="`wyl${i}`" :x="WL.left - 7" :y="tick.y + 3" class="tf-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text v-for="(tick, i) in chart.wl.xTicks" :key="`wxl${i}`" :x="tick.x" :y="WL.H - 20" class="tf-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="WL.left + chart.wl.plotW / 2" :y="WL.H - 4" class="tf-ax" text-anchor="middle">{{ t("tools.thinfilm-lab.labels.axisWl") }}</text>
              <text :x="13" :y="WL.top + chart.wl.plotH / 2" class="tf-ax" text-anchor="middle" :transform="`rotate(-90 13 ${WL.top + chart.wl.plotH / 2})`">{{ t("tools.thinfilm-lab.labels.axisR") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.thinfilm-lab.notes.wl") }}</p>

            <div class="tf-chart-head">
              <span class="tf-sub">{{ t("tools.thinfilm-lab.labels.chartTh") }}</span>
              <span class="tf-legend">
                <span><i class="tf-swatch" />{{ t("tools.thinfilm-lab.labels.legendCurve") }}</span>
                <span><i class="tf-dot" />{{ t("tools.thinfilm-lab.labels.legendPoint") }}</span>
              </span>
            </div>
            <svg id="tf-svg-th" class="tf-svg" :viewBox="`0 0 ${TH.W} ${TH.H}`" role="img" :aria-label="t('tools.thinfilm-lab.labels.chartTh')">
              <line v-for="(tick, i) in chart.th.yTicks" :key="`hy${i}`" :x1="TH.left" :y1="tick.y" :x2="TH.W - TH.right" :y2="tick.y" class="tf-grid" />
              <line v-for="(tick, i) in chart.th.xTicks" :key="`hx${i}`" :x1="tick.x" :y1="TH.top" :x2="tick.x" :y2="TH.H - TH.bottom" class="tf-grid" />
              <path id="tf-path-th" :d="chart.th.d" class="tf-curve" fill="none" />
              <line :x1="chart.th.curX" :y1="TH.top" :x2="chart.th.curX" :y2="TH.H - TH.bottom" class="tf-mark" />
              <circle :cx="chart.th.curX" :cy="chart.th.curY" r="3.6" class="tf-point" />
              <text v-for="(tick, i) in chart.th.yTicks" :key="`hyl${i}`" :x="TH.left - 7" :y="tick.y + 3" class="tf-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text v-for="(tick, i) in chart.th.xTicks" :key="`hxl${i}`" :x="tick.x" :y="TH.H - 20" class="tf-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="TH.left + chart.th.plotW / 2" :y="TH.H - 4" class="tf-ax" text-anchor="middle">{{ t("tools.thinfilm-lab.labels.axisTh") }}</text>
              <text :x="13" :y="TH.top + chart.th.plotH / 2" class="tf-ax" text-anchor="middle" :transform="`rotate(-90 13 ${TH.top + chart.th.plotH / 2})`">{{ t("tools.thinfilm-lab.labels.axisR") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.thinfilm-lab.notes.th") }}</p>
          </div>

          <div class="tf-side">
            <h3 class="tf-sub">{{ t("tools.thinfilm-lab.labels.groupPoint") }}</h3>
            <dl class="hy-kv tf-kv">
              <dt>{{ t("tools.thinfilm-lab.labels.rs") }}</dt>
              <dd><span id="tf-rs" class="hy-code">{{ fmt(pct(view.result.reflectanceS), 2) }}%</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.rp") }}</dt>
              <dd><span id="tf-rp" class="hy-code">{{ fmt(pct(view.result.reflectanceP), 2) }}%</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.ravg") }}</dt>
              <dd><span id="tf-ravg" class="hy-code">{{ fmt(pct(view.result.reflectanceAvg), 2) }}%</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.rn") }}</dt>
              <dd><span id="tf-rn" class="hy-code">{{ fmt(pct(view.result.reflectanceNormal), 2) }}%</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.angleFilm") }}</dt>
              <dd><span id="tf-af" class="hy-code">{{ fmt(view.result.angleFilmDeg, 2) }}°</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.phase") }}</dt>
              <dd><span id="tf-ph" class="hy-code">{{ fmt(view.result.phaseDeg, 1) }}°</span></dd>
            </dl>
            <h3 class="tf-sub">{{ t("tools.thinfilm-lab.labels.groupScan") }}</h3>
            <dl class="hy-kv tf-kv">
              <dt>{{ t("tools.thinfilm-lab.labels.rMin") }}</dt>
              <dd><span id="tf-rmin" class="hy-code">{{ fmt(pct(view.result.rMin), 2) }}%</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.lMin") }}</dt>
              <dd><span id="tf-lmin" class="hy-code">{{ fmt(view.result.lambdaMinNm, 0) }} nm</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.rMax") }}</dt>
              <dd><span id="tf-rmax" class="hy-code">{{ fmt(pct(view.result.rMax), 2) }}%</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.lMax") }}</dt>
              <dd><span id="tf-lmax" class="hy-code">{{ fmt(view.result.lambdaMaxNm, 0) }} nm</span></dd>
            </dl>
            <h3 class="tf-sub">{{ t("tools.thinfilm-lab.labels.groupDesign") }}</h3>
            <dl class="hy-kv tf-kv">
              <dt>{{ t("tools.thinfilm-lab.labels.qd") }}</dt>
              <dd><span id="tf-qd" class="hy-code">{{ fmt(view.result.quarterWaveD, 1) }} nm</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.qr") }}</dt>
              <dd><span id="tf-qr" class="hy-code">{{ fmt(pct(view.result.quarterWaveR), 2) }}%</span></dd>
              <dt>{{ t("tools.thinfilm-lab.labels.ideal") }}</dt>
              <dd><span id="tf-ideal" class="hy-code">{{ fmt(view.result.idealIndex, 3) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.thinfilm-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.tf-mono {
  font-family: var(--hy-mono);
}
.tf-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  margin-top: 6px;
}
.tf-main {
  flex: 1 1 440px;
  min-width: 270px;
}
.tf-side {
  flex: 0 0 248px;
  min-width: 216px;
}
.tf-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.tf-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.tf-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.tf-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.tf-curve {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.tf-mark {
  stroke: #f59e0b;
  stroke-width: 1.2;
  stroke-dasharray: 4 3;
}
.tf-point {
  fill: #f59e0b;
  stroke: #92400e;
  stroke-width: 1;
}
.tf-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.tf-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.tf-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.tf-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.tf-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f59e0b;
  margin-right: 4px;
  vertical-align: middle;
}
.tf-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.tf-kv dt {
  font-size: 12.5px;
}
.tf-kv dd {
  font-size: 13px;
}
.tf-kv dt,
.tf-kv dd {
  white-space: nowrap;
}
</style>
