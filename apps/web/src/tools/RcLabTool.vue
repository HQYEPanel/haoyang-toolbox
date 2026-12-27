<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveRcSection, type RcInput, type RcResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface RcPreset {
  key: "standard" | "min" | "over" | "highstrength";
  fc: string;
  fy: string;
  b: string;
  h: string;
  cover: string;
  moment: string;
}

const PRESETS: RcPreset[] = [
  { key: "standard", fc: "14.3", fy: "360", b: "250", h: "500", cover: "40", moment: "150" },
  { key: "min", fc: "14.3", fy: "360", b: "250", h: "500", cover: "40", moment: "20" },
  { key: "over", fc: "14.3", fy: "360", b: "250", h: "500", cover: "40", moment: "320" },
  { key: "highstrength", fc: "19.1", fy: "435", b: "300", h: "600", cover: "45", moment: "260" },
];

const fcInput = ref(PRESETS[0]!.fc);
const fyInput = ref(PRESETS[0]!.fy);
const bInput = ref(PRESETS[0]!.b);
const hInput = ref(PRESETS[0]!.h);
const coverInput = ref(PRESETS[0]!.cover);
const momentInput = ref(PRESETS[0]!.moment);

function applyPreset(p: RcPreset): void {
  fcInput.value = p.fc;
  fyInput.value = p.fy;
  bInput.value = p.b;
  hInput.value = p.h;
  coverInput.value = p.cover;
  momentInput.value = p.moment;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.fc === fcInput.value.trim() &&
      p.fy === fyInput.value.trim() &&
      p.b === bInput.value.trim() &&
      p.h === hInput.value.trim() &&
      p.cover === coverInput.value.trim() &&
      p.moment === momentInput.value.trim(),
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

function fmtOpt(value: number | null, digits = 2): string {
  return value === null ? "—" : fmt(value, digits);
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

const view = computed<{ result: RcResult | null; error: string }>(() => {
  const nums = [
    readNumber(fcInput.value),
    readNumber(fyInput.value),
    readNumber(bInput.value),
    readNumber(hInput.value),
    readNumber(coverInput.value),
    readNumber(momentInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.rc-lab.invalid") };
  try {
    const [fcNmm2, fyNmm2, widthMm, heightMm, coverMm, momentKnM] = nums as number[];
    const input: RcInput = {
      fcNmm2: fcNmm2!,
      fyNmm2: fyNmm2!,
      widthMm: widthMm!,
      heightMm: heightMm!,
      coverMm: coverMm!,
      momentKnM: momentKnM!,
    };
    return { result: solveRcSection(input), error: "" };
  } catch {
    return { result: null, error: t("tools.rc-lab.invalid") };
  }
});

const SECTION = { W: 540, H: 276 };
const MU = { W: 540, H: 268, left: 64, right: 20, top: 18, bottom: 42 };

const sectionPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const cx = 236;
  const topY = 36;
  const bottomY = 238;
  const hPx = bottomY - topY;
  const bPx = 120;
  const xL = cx - bPx / 2;
  const xR = cx + bPx / 2;
  const ratio = r.xMm !== null ? Math.min(0.92, Math.max(0.02, r.xMm / r.input.heightMm)) : 0.9;
  const blockH = ratio * hPx;
  const steelY = bottomY - (r.input.coverMm / r.input.heightMm) * hPx;
  const compY = topY + blockH / 2;
  const bars = [-36, 0, 36].map((dx) => ({ x: cx + dx, y: steelY }));
  return {
    topY,
    bottomY,
    xL,
    xR,
    bPx,
    hPx,
    cx,
    blockH,
    blockTop: topY,
    steelY,
    bars,
    compY,
    xDim: { x: xR + 30, y1: topY, y2: topY + blockH, labelX: xR + 38, labelY: topY + blockH / 2 + 4 },
    zDim: { x: xL - 34, y1: compY, y2: steelY, labelX: xL - 42, labelY: (compY + steelY) / 2 + 4 },
    arrows: [0.18, 0.38, 0.6, 0.82].map((f) => ({ x: xL + bPx * f })),
  };
});

const muPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = MU.W - MU.left - MU.right;
  const plotH = MU.H - MU.top - MU.bottom;
  const xMax = Math.max(r.rhoCurveMaxPct, r.rhoReqPct !== null ? r.rhoReqPct * 1.06 : r.rhoCurveMaxPct);
  const yMax = Math.max(r.muMaxKnM, r.input.momentKnM, ...r.muCurve.map((p) => p.muKnM), 1) * 1.12;
  const xOf = (rho: number): number => MU.left + (rho / xMax) * plotW;
  const yOf = (mu: number): number => MU.top + (1 - mu / yMax) * plotH;
  const path = r.muCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.rhoPct).toFixed(2)},${yOf(p.muKnM).toFixed(2)}`)
    .join("");
  const marker = r.rhoReqPct !== null ? { x: xOf(r.rhoReqPct), y: yOf(r.muKnM) } : null;
  return {
    path,
    marker,
    mLine: { y: yOf(r.input.momentKnM) },
    minLine: { x: xOf(r.rhoMin * 100) },
    maxLine: { x: xOf(r.rhoMax * 100) },
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.rc-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`rc-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.rc-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.rc-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="rc-fc">{{ t("tools.rc-lab.fields.fcNmm2") }}</label>
          <input id="rc-fc" v-model="fcInput" class="hy-input rc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rc-fy">{{ t("tools.rc-lab.fields.fyNmm2") }}</label>
          <input id="rc-fy" v-model="fyInput" class="hy-input rc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rc-b">{{ t("tools.rc-lab.fields.widthMm") }}</label>
          <input id="rc-b" v-model="bInput" class="hy-input rc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rc-h">{{ t("tools.rc-lab.fields.heightMm") }}</label>
          <input id="rc-h" v-model="hInput" class="hy-input rc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rc-cover">{{ t("tools.rc-lab.fields.coverMm") }}</label>
          <input id="rc-cover" v-model="coverInput" class="hy-input rc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rc-moment">{{ t("tools.rc-lab.fields.momentKnM") }}</label>
          <input id="rc-moment" v-model="momentInput" class="hy-input rc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="rc-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && sectionPlot && muPlot">
        <div class="rc-layout">
          <div class="rc-main">
            <div class="rc-chart-head">
              <span class="rc-sub">{{ t("tools.rc-lab.labels.chartSection") }}</span>
              <span class="rc-legend">
                <span><i class="rc-swatch rc-swatch--block" />{{ t("tools.rc-lab.labels.compBlock") }}</span>
                <span><i class="rc-swatch rc-swatch--steel" />{{ t("tools.rc-lab.labels.steel") }}</span>
              </span>
            </div>
            <svg id="rc-svg-section" class="rc-svg" :viewBox="`0 0 ${SECTION.W} ${SECTION.H}`" role="img" :aria-label="t('tools.rc-lab.labels.chartSection')">
              <rect :x="sectionPlot.xL" :y="sectionPlot.topY" :width="sectionPlot.bPx" :height="sectionPlot.hPx" class="rc-outline" />
              <rect
                id="rc-stress-block"
                :x="sectionPlot.xL"
                :y="sectionPlot.blockTop"
                :width="sectionPlot.bPx"
                :height="sectionPlot.blockH"
                class="rc-block"
              />
              <template v-for="(a, i) in sectionPlot.arrows" :key="`ar${i}`">
                <line :x1="a.x" :y1="sectionPlot.topY - 20" :x2="a.x" :y2="sectionPlot.topY - 4" class="rc-comp-arrow" />
                <polygon :points="`${a.x},${sectionPlot.topY - 1} ${a.x - 3.5},${sectionPlot.topY - 8} ${a.x + 3.5},${sectionPlot.topY - 8}`" class="rc-comp-head" />
              </template>
              <text v-if="sectionPlot.blockH >= 20" :x="sectionPlot.cx" :y="sectionPlot.topY + sectionPlot.blockH / 2 + 4" class="rc-block-text" text-anchor="middle">{{ t("tools.rc-lab.labels.compShort") }}</text>
              <g id="rc-steel-bars">
                <circle v-for="(bar, i) in sectionPlot.bars" :key="`b${i}`" :cx="bar.x" :cy="bar.y" r="5.5" class="rc-bar" />
              </g>
              <text :x="sectionPlot.xR + 8" :y="sectionPlot.steelY + 4" class="rc-note">{{ t("tools.rc-lab.labels.steelShort") }}</text>
              <line id="rc-x-dim" :x1="sectionPlot.xDim.x" :y1="sectionPlot.xDim.y1" :x2="sectionPlot.xDim.x" :y2="sectionPlot.xDim.y2" class="rc-dim" />
              <line :x1="sectionPlot.xDim.x - 5" :y1="sectionPlot.xDim.y1" :x2="sectionPlot.xDim.x + 5" :y2="sectionPlot.xDim.y1" class="rc-dim" />
              <line :x1="sectionPlot.xDim.x - 5" :y1="sectionPlot.xDim.y2" :x2="sectionPlot.xDim.x + 5" :y2="sectionPlot.xDim.y2" class="rc-dim" />
              <text id="rc-x-label" :x="sectionPlot.xDim.labelX" :y="sectionPlot.xDim.labelY" class="rc-dim-text">{{ t("tools.rc-lab.labels.xShort") }} = {{ fmtOpt(view.result.xMm, 1) }} mm</text>
              <line id="rc-z-dim" :x1="sectionPlot.zDim.x" :y1="sectionPlot.zDim.y1" :x2="sectionPlot.zDim.x" :y2="sectionPlot.zDim.y2" class="rc-dim rc-dim--z" />
              <line :x1="sectionPlot.zDim.x - 5" :y1="sectionPlot.zDim.y1" :x2="sectionPlot.zDim.x + 5" :y2="sectionPlot.zDim.y1" class="rc-dim rc-dim--z" />
              <line :x1="sectionPlot.zDim.x - 5" :y1="sectionPlot.zDim.y2" :x2="sectionPlot.zDim.x + 5" :y2="sectionPlot.zDim.y2" class="rc-dim rc-dim--z" />
              <text id="rc-z-label" :x="sectionPlot.zDim.labelX" :y="sectionPlot.zDim.labelY" class="rc-dim-text rc-dim-text--z" text-anchor="end">{{ t("tools.rc-lab.labels.zShort") }} = {{ fmtOpt(view.result.leverArmMm, 1) }} mm</text>
              <text :x="sectionPlot.xL" :y="sectionPlot.bottomY + 22" class="rc-note">{{ t("tools.rc-lab.labels.widthNote", { b: fmt(view.result.input.widthMm, 0), h: fmt(view.result.input.heightMm, 0) }) }}</text>
              <text :x="sectionPlot.cx" :y="sectionPlot.topY - 30" class="rc-note" text-anchor="middle">{{ t("tools.rc-lab.labels.compBlock") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.rc-lab.notes.section") }}</p>

            <div class="rc-chart-head">
              <span class="rc-sub">{{ t("tools.rc-lab.labels.chartMu") }}</span>
              <span class="rc-legend">
                <span><i class="rc-swatch rc-swatch--curve" />{{ t("tools.rc-lab.labels.muCurve") }}</span>
                <span><i class="rc-swatch rc-swatch--design" />{{ t("tools.rc-lab.labels.designLine") }}</span>
                <span><i class="rc-dot-legend" />{{ t("tools.rc-lab.labels.marker") }}</span>
              </span>
            </div>
            <svg id="rc-svg-mu" class="rc-svg" :viewBox="`0 0 ${MU.W} ${MU.H}`" role="img" :aria-label="t('tools.rc-lab.labels.chartMu')">
              <line v-for="(tick, i) in muPlot.yTicks" :key="`my${i}`" :x1="MU.left" :y1="tick.y" :x2="MU.W - MU.right" :y2="tick.y" class="rc-grid" />
              <line v-for="(tick, i) in muPlot.xTicks" :key="`mx${i}`" :x1="tick.x" :y1="MU.top" :x2="tick.x" :y2="MU.H - MU.bottom" class="rc-grid" />
              <line id="rc-min-line" :x1="muPlot.minLine.x" :y1="MU.top" :x2="muPlot.minLine.x" :y2="MU.H - MU.bottom" class="rc-min-line" />
              <line id="rc-max-line" :x1="muPlot.maxLine.x" :y1="MU.top" :x2="muPlot.maxLine.x" :y2="MU.H - MU.bottom" class="rc-max-line" />
              <line id="rc-m-line" :x1="MU.left" :y1="muPlot.mLine.y" :x2="MU.W - MU.right" :y2="muPlot.mLine.y" class="rc-m-line" />
              <path id="rc-mu-curve" :d="muPlot.path" class="rc-curve" fill="none" />
              <circle v-if="muPlot.marker" id="rc-marker" :cx="muPlot.marker.x" :cy="muPlot.marker.y" r="5.2" class="rc-marker" />
              <text v-for="(tick, i) in muPlot.yTicks" :key="`myl${i}`" :x="MU.left - 8" :y="tick.y + 4" class="rc-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in muPlot.xTicks" :key="`mxl${i}`" :x="tick.x" :y="MU.H - 20" class="rc-tick" text-anchor="middle">{{ fmt(tick.v, 2) }}</text>
              <text :x="MU.left + muPlot.plotW / 2" :y="MU.H - 5" class="rc-ax" text-anchor="middle">{{ t("tools.rc-lab.labels.axisRho") }}</text>
              <text :x="14" :y="MU.top + muPlot.plotH / 2" class="rc-ax" text-anchor="middle" :transform="`rotate(-90 14 ${MU.top + muPlot.plotH / 2})`">{{ t("tools.rc-lab.labels.axisMu") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.rc-lab.notes.mu") }}</p>
          </div>

          <div class="rc-side">
            <p class="rc-status" :class="`rc-status--${view.result.status}`">
              <span id="rc-status">{{ t(`tools.rc-lab.statuses.${view.result.status}`) }}</span>
            </p>
            <p v-if="view.result.status === 'over'" id="rc-over-note" class="hy-note rc-warn">{{ t("tools.rc-lab.notes.over") }}</p>
            <p v-else-if="view.result.status === 'min'" id="rc-min-note" class="hy-note rc-warn">{{ t("tools.rc-lab.notes.min") }}</p>
            <h3 class="rc-sub">{{ t("tools.rc-lab.labels.sectionGroup") }}</h3>
            <dl class="hy-kv rc-kv">
              <dt>{{ t("tools.rc-lab.labels.h0") }}</dt>
              <dd><span id="rc-h0" class="hy-code">{{ fmt(view.result.h0Mm, 1) }} mm</span></dd>
              <dt>{{ t("tools.rc-lab.labels.xiB") }}</dt>
              <dd><span id="rc-xib" class="hy-code">{{ fmt(view.result.xiB, 4) }}</span></dd>
              <dt>{{ t("tools.rc-lab.labels.rhoMin") }}</dt>
              <dd><span id="rc-rhomin" class="hy-code">{{ fmt(view.result.rhoMin * 100, 3) }}%</span></dd>
              <dt>{{ t("tools.rc-lab.labels.rhoMax") }}</dt>
              <dd><span id="rc-rhomax" class="hy-code">{{ fmt(view.result.rhoMax * 100, 4) }}%</span></dd>
              <dt>{{ t("tools.rc-lab.labels.asMin") }}</dt>
              <dd><span id="rc-asmin" class="hy-code">{{ fmt(view.result.asMinMm2, 2) }} mm²</span></dd>
              <dt>{{ t("tools.rc-lab.labels.asMax") }}</dt>
              <dd><span id="rc-asmax" class="hy-code">{{ fmt(view.result.asMaxMm2, 2) }} mm²</span></dd>
            </dl>
            <h3 class="rc-sub">{{ t("tools.rc-lab.labels.resultGroup") }}</h3>
            <dl class="hy-kv rc-kv">
              <dt>{{ t("tools.rc-lab.labels.alphaS") }}</dt>
              <dd><span id="rc-alphas" class="hy-code">{{ fmt(view.result.alphaS, 5) }}</span></dd>
              <dt>{{ t("tools.rc-lab.labels.xi") }}</dt>
              <dd><span id="rc-xi" class="hy-code">{{ fmtOpt(view.result.xi, 5) }}</span></dd>
              <dt>{{ t("tools.rc-lab.labels.x") }}</dt>
              <dd><span id="rc-x" class="hy-code">{{ fmtOpt(view.result.xMm, 2) }}{{ view.result.xMm === null ? "" : " mm" }}</span></dd>
              <dt>{{ t("tools.rc-lab.labels.z") }}</dt>
              <dd><span id="rc-z" class="hy-code">{{ fmtOpt(view.result.leverArmMm, 2) }}{{ view.result.leverArmMm === null ? "" : " mm" }}</span></dd>
              <dt>{{ t("tools.rc-lab.labels.as") }}</dt>
              <dd><span id="rc-as" class="hy-code">{{ fmtOpt(view.result.asReqMm2, 2) }}{{ view.result.asReqMm2 === null ? "" : " mm²" }}</span></dd>
              <dt>{{ t("tools.rc-lab.labels.rho") }}</dt>
              <dd><span id="rc-rho" class="hy-code">{{ fmtOpt(view.result.rhoReqPct, 4) }}{{ view.result.rhoReqPct === null ? "" : "%" }}</span></dd>
              <dt>{{ t("tools.rc-lab.labels.mu") }}</dt>
              <dd><span id="rc-mu" class="hy-code">{{ fmt(view.result.muKnM, 2) }} kN·m</span></dd>
              <dt>{{ t("tools.rc-lab.labels.muMax") }}</dt>
              <dd><span id="rc-mumax" class="hy-code">{{ fmt(view.result.muMaxKnM, 2) }} kN·m</span></dd>
              <dt>{{ t("tools.rc-lab.labels.util") }}</dt>
              <dd><span id="rc-util" class="hy-code">{{ fmt(view.result.utilizationPct, 2) }}%</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.rc-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.rc-mono {
  font-family: var(--hy-mono);
}
.rc-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.rc-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.rc-side {
  flex: 0 0 272px;
  min-width: 236px;
}
.rc-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.rc-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.rc-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.rc-outline {
  fill: rgba(148, 163, 184, 0.12);
  stroke: #57534e;
  stroke-width: 2;
}
.rc-block {
  fill: rgba(217, 119, 6, 0.35);
  stroke: #d97706;
  stroke-width: 1.4;
}
.rc-comp-arrow {
  stroke: #d97706;
  stroke-width: 2;
}
.rc-comp-head {
  fill: #d97706;
}
.rc-block-text {
  font-size: 12px;
  fill: #7c2d12;
  font-weight: 600;
}
.rc-bar {
  fill: #1d4ed8;
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.rc-note {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.rc-dim {
  stroke: #0f766e;
  stroke-width: 1.5;
}
.rc-dim--z {
  stroke: #7c3aed;
}
.rc-dim-text {
  font-size: 11px;
  fill: #0f766e;
  font-family: var(--hy-mono);
}
.rc-dim-text--z {
  fill: #6d28d9;
}
.rc-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.rc-curve {
  stroke: #2563eb;
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.rc-m-line {
  stroke: #d97706;
  stroke-width: 1.6;
  stroke-dasharray: 6 4;
}
.rc-min-line {
  stroke: #0f766e;
  stroke-width: 1.4;
  stroke-dasharray: 4 4;
}
.rc-max-line {
  stroke: #dc2626;
  stroke-width: 1.4;
  stroke-dasharray: 6 4;
}
.rc-marker {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.4;
}
.rc-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.rc-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.rc-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.rc-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.rc-swatch--block {
  background: #d97706;
}
.rc-swatch--steel {
  background: #1d4ed8;
}
.rc-swatch--curve {
  background: #2563eb;
}
.rc-swatch--design {
  background: #d97706;
}
.rc-dot-legend {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: #dc2626;
  vertical-align: middle;
}
.rc-status {
  display: inline-block;
  margin: 4px 0 8px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.rc-status--ok {
  background: rgba(22, 163, 74, 0.14);
  color: #15803d;
}
.rc-status--min {
  background: rgba(217, 119, 6, 0.16);
  color: #b45309;
}
.rc-status--over {
  background: rgba(220, 38, 38, 0.14);
  color: #b91c1c;
}
.rc-warn {
  color: #b45309;
}
.rc-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.rc-kv dt {
  font-size: 12.5px;
}
.rc-kv dd {
  font-size: 13px;
}
.rc-kv dt,
.rc-kv dd {
  white-space: nowrap;
}
</style>
