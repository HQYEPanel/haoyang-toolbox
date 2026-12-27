<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveOls,
  type OlsInput,
  type OlsResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface OlsPreset {
  key: "service" | "budget" | "noisy" | "collinear";
  x1: string;
  x2: string;
  y: string;
  alpha: string;
}

const PRESETS: OlsPreset[] = [
  {
    key: "service",
    x1: "1, 2, 3, 4, 5, 6, 7, 8, 9, 10",
    x2: "5, 4, 6, 3, 7, 5, 8, 4, 9, 6",
    y: "7.9, 11.7, 12.5, 16.1, 17.1, 19.0, 21.7, 26.4, 27.5, 33.3",
    alpha: "0.05",
  },
  {
    key: "budget",
    x1: "2, 3, 4, 5, 6, 7, 8, 9, 10, 11",
    x2: "1, 5, 2, 6, 3, 7, 4, 8, 5, 9",
    y: "11.7, 20.0, 17.8, 26.5, 24.3, 32.5, 30.1, 39.8, 35.3, 45.6",
    alpha: "0.05",
  },
  {
    key: "noisy",
    x1: "1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12",
    x2: "2, 5, 3, 6, 4, 8, 5, 9, 7, 10, 8, 11",
    y: "31, 28, 46, 52, 44, 61, 70, 58, 82, 77, 95, 88",
    alpha: "0.05",
  },
  {
    key: "collinear",
    x1: "1, 2, 3, 4, 5, 6, 7, 8, 9, 10",
    x2: "2.1, 3.9, 6.2, 7.8, 10.1, 12.2, 13.8, 16.1, 18.0, 20.2",
    y: "15.2, 20.1, 25.8, 30.4, 35.9, 40.2, 46.5, 50.1, 56.0, 60.4",
    alpha: "0.05",
  },
];

const ALPHAS = ["0.01", "0.05", "0.10", "0.20"];

const x1Text = ref(PRESETS[0]!.x1);
const x2Text = ref(PRESETS[0]!.x2);
const yText = ref(PRESETS[0]!.y);
const alphaInput = ref(PRESETS[0]!.alpha);

function applyPreset(p: OlsPreset): void {
  x1Text.value = p.x1;
  x2Text.value = p.x2;
  yText.value = p.y;
  alphaInput.value = p.alpha;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.x1 === x1Text.value.trim() &&
      p.x2 === x2Text.value.trim() &&
      p.y === yText.value.trim() &&
      Number(p.alpha) === Number(alphaInput.value.trim()),
  );
  return match?.key ?? "";
});

function parseList(text: string): number[] | null {
  const cleaned = text.replace(/[，,、;；\s]+/g, " ").trim();
  if (!cleaned) return [];
  const out: number[] = [];
  for (const part of cleaned.split(" ")) {
    const v = Number(part);
    if (!Number.isFinite(v)) return null;
    out.push(v);
  }
  return out;
}

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function fmtP(p: number): string {
  if (!Number.isFinite(p)) return "—";
  if (p < 0.0001) return "<0.0001";
  return p.toFixed(4);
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

const view = computed<{ result: OlsResult | null; error: string }>(() => {
  const x1 = parseList(x1Text.value);
  const x2 = parseList(x2Text.value);
  const y = parseList(yText.value);
  const alpha = Number(alphaInput.value.trim());
  if (x1 === null || x2 === null || y === null || !Number.isFinite(alpha)) {
    return { result: null, error: t("tools.ols-lab.invalid") };
  }
  try {
    const input: OlsInput = { x1, x2, y, alpha };
    return { result: solveOls(input), error: "" };
  } catch {
    return { result: null, error: t("tools.ols-lab.invalid") };
  }
});

const RES = { W: 540, H: 256, left: 52, right: 18, top: 18, bottom: 42 };

const residualPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = RES.W - RES.left - RES.right;
  const plotH = RES.H - RES.top - RES.bottom;
  let xLo = Infinity;
  let xHi = -Infinity;
  let maxAbs = 0;
  for (let i = 0; i < r.n; i += 1) {
    xLo = Math.min(xLo, r.fitted[i]!);
    xHi = Math.max(xHi, r.fitted[i]!);
    maxAbs = Math.max(maxAbs, Math.abs(r.residuals[i]!));
  }
  maxAbs = Math.max(maxAbs, 2 * r.residualStdError) * 1.12;
  const pad = Math.max((xHi - xLo) * 0.08, 0.5);
  xLo -= pad;
  xHi += pad;
  const xOf = (v: number): number => RES.left + ((v - xLo) / (xHi - xLo)) * plotW;
  const yOf = (v: number): number => RES.top + ((maxAbs - v) / (2 * maxAbs)) * plotH;
  return {
    dots: r.fitted.map((f, i) => ({ id: `ols-res-${i}`, cx: xOf(f), cy: yOf(r.residuals[i]!) })),
    xTicks: niceTicks(xLo, xHi, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(-maxAbs, maxAbs, 4).map((v) => ({ v, y: yOf(v) })),
    zeroY: yOf(0),
    bandHi: yOf(2 * r.residualStdError),
    bandLo: yOf(-2 * r.residualStdError),
    plotW,
    plotH,
  };
});

const FIT = { W: 540, H: 256, left: 52, right: 18, top: 18, bottom: 42 };

const fitPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = FIT.W - FIT.left - FIT.right;
  const plotH = FIT.H - FIT.top - FIT.bottom;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < r.n; i += 1) {
    lo = Math.min(lo, r.fitted[i]!, r.input.y[i]!);
    hi = Math.max(hi, r.fitted[i]!, r.input.y[i]!);
  }
  const pad = Math.max((hi - lo) * 0.07, 0.5);
  lo -= pad;
  hi += pad;
  const xOf = (v: number): number => FIT.left + ((v - lo) / (hi - lo)) * plotW;
  const yOf = (v: number): number => FIT.top + ((hi - v) / (hi - lo)) * plotH;
  return {
    dots: r.fitted.map((f, i) => ({ id: `ols-fit-${i}`, cx: xOf(f), cy: yOf(r.input.y[i]!) })),
    xTicks: niceTicks(lo, hi, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(lo, hi, 4).map((v) => ({ v, y: yOf(v) })),
    diag: { x1: xOf(lo), y1: yOf(lo), x2: xOf(hi), y2: yOf(hi) },
    plotW,
    plotH,
  };
});

const coefLabel = (name: string): string => t(`tools.ols-lab.labels.coef_${name}`);
const maxVif = computed(() => view.value.result?.vifX1 ?? 0);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.ols-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ols-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.ols-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.ols-lab.hint") }}</p>

      <div class="ols-inputs">
        <div class="hy-field hy-field--plain">
          <label for="ols-x1">{{ t("tools.ols-lab.fields.x1") }}</label>
          <textarea id="ols-x1" v-model="x1Text" class="hy-textarea" rows="3" spellcheck="false" :placeholder="t('tools.ols-lab.placeholders.list')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ols-x2">{{ t("tools.ols-lab.fields.x2") }}</label>
          <textarea id="ols-x2" v-model="x2Text" class="hy-textarea" rows="3" spellcheck="false" :placeholder="t('tools.ols-lab.placeholders.list')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ols-y">{{ t("tools.ols-lab.fields.y") }}</label>
          <textarea id="ols-y" v-model="yText" class="hy-textarea" rows="3" spellcheck="false" :placeholder="t('tools.ols-lab.placeholders.list')" />
        </div>
      </div>
      <div class="ols-alpha-row">
        <label class="ols-alpha-label" for="ols-alpha">{{ t("tools.ols-lab.fields.alpha") }}</label>
        <select id="ols-alpha" v-model="alphaInput" class="hy-input ols-alpha">
          <option v-for="a in ALPHAS" :key="a" :value="a">{{ a }}</option>
        </select>
      </div>

      <p v-if="view.error" id="ols-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && residualPlot && fitPlot">
        <div class="ols-layout">
          <div class="ols-main">
            <div class="ols-chart-head">
              <span class="ols-sub">{{ t("tools.ols-lab.labels.chartResid") }}</span>
              <span class="ols-legend">
                <span><i class="ols-dot-legend" />{{ t("tools.ols-lab.labels.legendResid") }}</span>
                <span><i class="ols-swatch ols-swatch--band" />{{ t("tools.ols-lab.labels.legendBand") }}</span>
              </span>
            </div>
            <svg id="ols-svg-resid" class="ols-svg" :viewBox="`0 0 ${RES.W} ${RES.H}`" role="img" :aria-label="t('tools.ols-lab.labels.chartResid')">
              <line v-for="(tick, i) in residualPlot.yTicks" :key="`ry${i}`" :x1="RES.left" :y1="tick.y" :x2="RES.W - RES.right" :y2="tick.y" class="ols-grid" />
              <line v-for="(tick, i) in residualPlot.xTicks" :key="`rx${i}`" :x1="tick.x" :y1="RES.top" :x2="tick.x" :y2="RES.H - RES.bottom" class="ols-grid" />
              <line :x1="RES.left" :y1="residualPlot.zeroY" :x2="RES.W - RES.right" :y2="residualPlot.zeroY" class="ols-zero" />
              <line :x1="RES.left" :y1="residualPlot.bandHi" :x2="RES.W - RES.right" :y2="residualPlot.bandHi" class="ols-band" />
              <line :x1="RES.left" :y1="residualPlot.bandLo" :x2="RES.W - RES.right" :y2="residualPlot.bandLo" class="ols-band" />
              <circle v-for="d in residualPlot.dots" :id="d.id" :key="d.id" :cx="d.cx" :cy="d.cy" r="3.4" class="ols-dot" />
              <text v-for="(tick, i) in residualPlot.yTicks" :key="`ryl${i}`" :x="RES.left - 8" :y="tick.y + 4" class="ols-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text v-for="(tick, i) in residualPlot.xTicks" :key="`rxl${i}`" :x="tick.x" :y="RES.H - 22" class="ols-tick" text-anchor="middle">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="RES.left + residualPlot.plotW / 2" :y="RES.H - 5" class="ols-ax" text-anchor="middle">{{ t("tools.ols-lab.labels.axisFitted") }}</text>
              <text :x="14" :y="RES.top + residualPlot.plotH / 2" class="ols-ax" text-anchor="middle" :transform="`rotate(-90 14 ${RES.top + residualPlot.plotH / 2})`">{{ t("tools.ols-lab.labels.axisResid") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.ols-lab.notes.resid") }}</p>

            <div class="ols-chart-head">
              <span class="ols-sub">{{ t("tools.ols-lab.labels.chartFit") }}</span>
              <span class="ols-legend">
                <span><i class="ols-swatch ols-swatch--diag" />{{ t("tools.ols-lab.labels.legendDiag") }}</span>
                <span><i class="ols-dot-legend" />{{ t("tools.ols-lab.labels.legendSample") }}</span>
              </span>
            </div>
            <svg id="ols-svg-fit" class="ols-svg" :viewBox="`0 0 ${FIT.W} ${FIT.H}`" role="img" :aria-label="t('tools.ols-lab.labels.chartFit')">
              <line v-for="(tick, i) in fitPlot.yTicks" :key="`fy${i}`" :x1="FIT.left" :y1="tick.y" :x2="FIT.W - FIT.right" :y2="tick.y" class="ols-grid" />
              <line v-for="(tick, i) in fitPlot.xTicks" :key="`fx${i}`" :x1="tick.x" :y1="FIT.top" :x2="tick.x" :y2="FIT.H - FIT.bottom" class="ols-grid" />
              <line :x1="fitPlot.diag.x1" :y1="fitPlot.diag.y1" :x2="fitPlot.diag.x2" :y2="fitPlot.diag.y2" class="ols-diag" />
              <circle v-for="d in fitPlot.dots" :id="d.id" :key="d.id" :cx="d.cx" :cy="d.cy" r="3.4" class="ols-dot" />
              <text v-for="(tick, i) in fitPlot.yTicks" :key="`fyl${i}`" :x="FIT.left - 8" :y="tick.y + 4" class="ols-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text v-for="(tick, i) in fitPlot.xTicks" :key="`fxl${i}`" :x="tick.x" :y="FIT.H - 22" class="ols-tick" text-anchor="middle">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="FIT.left + fitPlot.plotW / 2" :y="FIT.H - 5" class="ols-ax" text-anchor="middle">{{ t("tools.ols-lab.labels.axisPred") }}</text>
              <text :x="14" :y="FIT.top + fitPlot.plotH / 2" class="ols-ax" text-anchor="middle" :transform="`rotate(-90 14 ${FIT.top + fitPlot.plotH / 2})`">{{ t("tools.ols-lab.labels.axisActual") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.ols-lab.notes.fit") }}</p>

            <h3 class="ols-sub">{{ t("tools.ols-lab.labels.tableTitle") }}</h3>
            <div class="ols-table-wrap">
              <table class="ols-table">
                <thead>
                  <tr>
                    <th>{{ t("tools.ols-lab.labels.colTerm") }}</th>
                    <th>{{ t("tools.ols-lab.labels.colEstimate") }}</th>
                    <th>{{ t("tools.ols-lab.labels.colSe") }}</th>
                    <th>{{ t("tools.ols-lab.labels.colT") }}</th>
                    <th>{{ t("tools.ols-lab.labels.colP") }}</th>
                    <th>{{ t("tools.ols-lab.labels.colSig") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(c, i) in view.result.coefficients" :key="c.name">
                    <td>{{ coefLabel(c.name) }}</td>
                    <td><span :id="`ols-b${i}`">{{ fmt(c.estimate, 4) }}</span></td>
                    <td><span :id="`ols-se${i}`">{{ fmt(c.se, 4) }}</span></td>
                    <td><span :id="`ols-t${i}`">{{ fmt(c.t, 3) }}</span></td>
                    <td><span :id="`ols-p${i}`">{{ fmtP(c.p) }}</span></td>
                    <td>
                      <span :id="`ols-sig${i}`" :class="c.significant ? 'ols-sig--yes' : 'ols-sig--no'">
                        {{ t(c.significant ? "tools.ols-lab.labels.sigYes" : "tools.ols-lab.labels.sigNo") }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="hy-note">{{ t("tools.ols-lab.notes.table") }}</p>
          </div>

          <div class="ols-side">
            <h3 class="ols-sub">{{ t("tools.ols-lab.labels.groupFit") }}</h3>
            <dl class="hy-kv ols-kv">
              <dt>{{ t("tools.ols-lab.labels.samples") }}</dt>
              <dd><span id="ols-n" class="hy-code">{{ view.result.n }}</span></dd>
              <dt>{{ t("tools.ols-lab.labels.r2") }}</dt>
              <dd><span id="ols-r2" class="hy-code">{{ fmt(view.result.r2, 4) }}</span></dd>
              <dt>{{ t("tools.ols-lab.labels.adjR2") }}</dt>
              <dd><span id="ols-adj" class="hy-code">{{ fmt(view.result.adjR2, 4) }}</span></dd>
              <dt>{{ t("tools.ols-lab.labels.sse") }}</dt>
              <dd><span id="ols-sse" class="hy-code">{{ fmt(view.result.sse, 3) }}</span></dd>
              <dt>{{ t("tools.ols-lab.labels.residualStd") }}</dt>
              <dd><span id="ols-s" class="hy-code">{{ fmt(view.result.residualStdError, 4) }}</span></dd>
              <dt>{{ t("tools.ols-lab.labels.rmse") }}</dt>
              <dd><span id="ols-rmse" class="hy-code">{{ fmt(view.result.rmse, 4) }}</span></dd>
            </dl>
            <h3 class="ols-sub">{{ t("tools.ols-lab.labels.groupTest") }}</h3>
            <dl class="hy-kv ols-kv">
              <dt>{{ t("tools.ols-lab.labels.fStat") }}</dt>
              <dd><span id="ols-f" class="hy-code">{{ fmt(view.result.fStatistic, 3) }}</span></dd>
              <dt>{{ t("tools.ols-lab.labels.fP") }}</dt>
              <dd><span id="ols-fp" class="hy-code">{{ fmtP(view.result.fPValue) }}</span></dd>
              <dt>{{ t("tools.ols-lab.labels.vifX1") }}</dt>
              <dd><span id="ols-vif" class="hy-code">{{ fmt(view.result.vifX1, 2) }}</span></dd>
              <dt>{{ t("tools.ols-lab.labels.vifX2") }}</dt>
              <dd><span id="ols-vif2" class="hy-code">{{ fmt(view.result.vifX2, 2) }}</span></dd>
            </dl>
            <p v-if="maxVif > 10" id="ols-vif-warn" class="hy-note ols-warn">{{ t("tools.ols-lab.notes.vifWarn") }}</p>
            <p class="hy-note">{{ t("tools.ols-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ols-mono {
  font-family: var(--hy-mono);
}
.ols-inputs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px 14px;
}
.ols-inputs textarea {
  width: 100%;
  min-height: 78px;
  resize: vertical;
}
.ols-alpha-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 0 4px;
}
.ols-alpha-label {
  font-size: 12.5px;
  color: var(--hy-muted);
}
.ols-alpha {
  width: 92px;
  font-family: var(--hy-mono);
}
.ols-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ols-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.ols-side {
  flex: 0 0 236px;
  min-width: 208px;
}
.ols-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.ols-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.ols-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ols-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ols-zero {
  stroke: #57534e;
  stroke-width: 1.2;
}
.ols-band {
  stroke: #d97706;
  stroke-width: 1;
  stroke-dasharray: 5 4;
  opacity: 0.75;
}
.ols-diag {
  stroke: #059669;
  stroke-width: 1.4;
  stroke-dasharray: 6 4;
}
.ols-dot {
  fill: #2563eb;
  stroke: #fff;
  stroke-width: 0.9;
}
.ols-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ols-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ols-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ols-dot-legend {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: #2563eb;
  vertical-align: middle;
}
.ols-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.ols-swatch--band {
  background: repeating-linear-gradient(90deg, #d97706 0 4px, transparent 4px 7px);
}
.ols-swatch--diag {
  background: repeating-linear-gradient(90deg, #059669 0 4px, transparent 4px 7px);
}
.ols-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
.ols-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.ols-table th,
.ols-table td {
  padding: 5px 8px;
  text-align: right;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.ols-table th:first-child,
.ols-table td:first-child {
  text-align: left;
}
.ols-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
}
.ols-table tbody td:nth-child(n + 2) {
  font-family: var(--hy-mono);
}
.ols-table tr:last-child td {
  border-bottom: 0;
}
.ols-sig--yes {
  color: #047857;
  font-weight: 600;
}
.ols-sig--no {
  color: var(--hy-muted);
}
.ols-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ols-kv dt {
  font-size: 12.5px;
}
.ols-kv dd {
  font-size: 13px;
}
.ols-kv dt,
.ols-kv dd {
  white-space: nowrap;
}
.ols-warn {
  color: #b45309;
}
</style>
