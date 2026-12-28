<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveBishop, type BishopInput, type BishopResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface BiPreset {
  key: "standard" | "soft" | "dry" | "deep";
  h: string;
  m: string;
  gamma: string;
  c: string;
  phi: string;
  ru: string;
  xc: string;
  yc: string;
}

const PRESETS: BiPreset[] = [
  { key: "standard", h: "10", m: "1.5", gamma: "18", c: "20", phi: "20", ru: "0.2", xc: "-3", yc: "12" },
  { key: "soft", h: "10", m: "1.5", gamma: "17", c: "10", phi: "15", ru: "0.3", xc: "-3", yc: "12" },
  { key: "dry", h: "8", m: "2", gamma: "19", c: "15", phi: "25", ru: "0", xc: "-2", yc: "10" },
  { key: "deep", h: "12", m: "1.75", gamma: "18", c: "25", phi: "22", ru: "0.15", xc: "-4", yc: "15" },
];

const hInput = ref(PRESETS[0]!.h);
const mInput = ref(PRESETS[0]!.m);
const gammaInput = ref(PRESETS[0]!.gamma);
const cInput = ref(PRESETS[0]!.c);
const phiInput = ref(PRESETS[0]!.phi);
const ruInput = ref(PRESETS[0]!.ru);
const xcInput = ref(PRESETS[0]!.xc);
const ycInput = ref(PRESETS[0]!.yc);

function applyPreset(p: BiPreset): void {
  hInput.value = p.h;
  mInput.value = p.m;
  gammaInput.value = p.gamma;
  cInput.value = p.c;
  phiInput.value = p.phi;
  ruInput.value = p.ru;
  xcInput.value = p.xc;
  ycInput.value = p.yc;
}

const activePreset = computed(() => {
  const q = PRESETS.find(
    (p) =>
      p.h === hInput.value.trim() &&
      p.m === mInput.value.trim() &&
      p.gamma === gammaInput.value.trim() &&
      p.c === cInput.value.trim() &&
      p.phi === phiInput.value.trim() &&
      p.ru === ruInput.value.trim() &&
      p.xc === xcInput.value.trim() &&
      p.yc === ycInput.value.trim(),
  );
  return q?.key ?? "";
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

const view = computed<{ result: BishopResult | null; error: string }>(() => {
  const nums = [
    readNumber(hInput.value),
    readNumber(mInput.value),
    readNumber(gammaInput.value),
    readNumber(cInput.value),
    readNumber(phiInput.value),
    readNumber(ruInput.value),
    readNumber(xcInput.value),
    readNumber(ycInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.bishop-lab.invalid") };
  try {
    const [heightM, slopeRatioM, gammaKnM3, cohesionKpa, frictionDeg, poreRatio, centerXM, centerYM] = nums as number[];
    const input: BishopInput = {
      heightM: heightM!,
      slopeRatioM: slopeRatioM!,
      gammaKnM3: gammaKnM3!,
      cohesionKpa: cohesionKpa!,
      frictionDeg: frictionDeg!,
      poreRatio: poreRatio!,
      centerXM: centerXM!,
      centerYM: centerYM!,
    };
    return { result: solveBishop(input), error: "" };
  } catch {
    return { result: null, error: t("tools.bishop-lab.invalid") };
  }
});

const CH = { W: 540, H: 320, left: 44, right: 16, top: 16, bottom: 34 };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const { heightM: H, slopeRatioM: m, centerXM: xc, centerYM: yc } = r.input;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  const xMin = Math.min(xc, r.leftXM) - 0.8;
  const xMax = Math.max(2.5, 0.12 * m * H + 1.5);
  const yMax = Math.max(H, yc) + 0.6;
  const yMin = Math.min(r.bottomYM, 0) - 0.5;
  const xOf = (x: number): number => CH.left + ((x - xMin) / (xMax - xMin)) * plotW;
  const yOf = (y: number): number => CH.top + ((yMax - y) / (yMax - yMin)) * plotH;
  const ground = `${xOf(xMin)},${yOf(H)} ${xOf(r.crestXM)},${yOf(H)} ${xOf(0)},${yOf(0)} ${xOf(xMax)},${yOf(0)}`;
  const N = 56;
  let dSlip = "";
  for (let i = 0; i <= N; i += 1) {
    const x = r.leftXM + ((0 - r.leftXM) * i) / N;
    const rad = Math.max(0, r.radiusM * r.radiusM - (x - xc) * (x - xc));
    const y = yc - Math.sqrt(rad);
    dSlip += `${i === 0 ? "M" : "L"}${xOf(x).toFixed(2)},${yOf(y).toFixed(2)}`;
  }
  const sliceLines = r.slices.map((s) => {
    const rad = Math.max(0, r.radiusM * r.radiusM - (s.xM - xc) * (s.xM - xc));
    const yBot = yc - Math.sqrt(rad);
    const yTop = s.xM <= r.crestXM ? H : -s.xM / m;
    return { x: xOf(s.xM), y1: yOf(yBot), y2: yOf(yTop) };
  });
  return {
    ground,
    dSlip,
    sliceLines,
    center: { x: xOf(xc), y: yOf(yc) },
    toe: { x: xOf(0), y: yOf(0) },
    xTicks: niceTicks(xMin, xMax, 5).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(yMin, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const verdict = computed(() => {
  const r = view.value.result;
  if (!r) return "";
  if (r.factorOfSafety >= 1.3) return "safe";
  if (r.factorOfSafety >= 1.0) return "marginal";
  return "fail";
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.bishop-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`bi-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.bishop-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.bishop-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="bi-h">{{ t("tools.bishop-lab.fields.height") }}</label>
          <input id="bi-h" v-model="hInput" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-m">{{ t("tools.bishop-lab.fields.slopeRatio") }}</label>
          <input id="bi-m" v-model="mInput" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-gamma">{{ t("tools.bishop-lab.fields.gamma") }}</label>
          <input id="bi-gamma" v-model="gammaInput" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-c">{{ t("tools.bishop-lab.fields.cohesion") }}</label>
          <input id="bi-c" v-model="cInput" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-phi">{{ t("tools.bishop-lab.fields.friction") }}</label>
          <input id="bi-phi" v-model="phiInput" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-ru">{{ t("tools.bishop-lab.fields.poreRatio") }}</label>
          <input id="bi-ru" v-model="ruInput" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-xc">{{ t("tools.bishop-lab.fields.centerX") }}</label>
          <input id="bi-xc" v-model="xcInput" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-yc">{{ t("tools.bishop-lab.fields.centerY") }}</label>
          <input id="bi-yc" v-model="ycInput" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="bi-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="bi-layout">
          <div class="bi-main">
            <div class="bi-chart-head">
              <span class="bi-sub">{{ t("tools.bishop-lab.labels.chart") }}</span>
              <span class="bi-legend">
                <span><i class="bi-swatch bi-swatch--slip" />{{ t("tools.bishop-lab.labels.legendSlip") }}</span>
                <span><i class="bi-swatch bi-swatch--slice" />{{ t("tools.bishop-lab.labels.legendSlices") }}</span>
                <span><i class="bi-swatch bi-swatch--center" />{{ t("tools.bishop-lab.labels.legendCenter") }}</span>
              </span>
            </div>
            <svg id="bi-svg-slope" class="bi-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.bishop-lab.labels.chart')">
              <line v-for="(tick, i) in plot.yTicks" :key="`by${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="bi-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`bx${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="bi-grid" />
              <line v-for="(sl, i) in plot.sliceLines" :key="`bs${i}`" :x1="sl.x" :y1="sl.y1" :x2="sl.x" :y2="sl.y2" class="bi-slice" />
              <path id="bi-path-slip" :d="plot.dSlip" class="bi-slip" fill="none" />
              <polyline :points="plot.ground" class="bi-ground" fill="none" />
              <line :x1="plot.center.x" :y1="plot.center.y" :x2="plot.toe.x" :y2="plot.toe.y" class="bi-radius" />
              <line :x1="plot.center.x - 6" :y1="plot.center.y" :x2="plot.center.x + 6" :y2="plot.center.y" class="bi-center" />
              <line :x1="plot.center.x" :y1="plot.center.y - 6" :x2="plot.center.x" :y2="plot.center.y + 6" class="bi-center" />
              <text v-for="(tick, i) in plot.yTicks" :key="`byl${i}`" :x="CH.left - 6" :y="tick.y + 3" class="bi-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`bxl${i}`" :x="tick.x" :y="CH.H - 16" class="bi-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="CH.left + plot.plotW / 2" :y="CH.H - 2" class="bi-ax" text-anchor="middle">{{ t("tools.bishop-lab.labels.axisX") }}</text>
              <text :x="12" :y="CH.top + plot.plotH / 2" class="bi-ax" text-anchor="middle" :transform="`rotate(-90 12 ${CH.top + plot.plotH / 2})`">{{ t("tools.bishop-lab.labels.axisY") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.bishop-lab.notes.arc") }}</p>
          </div>

          <div class="bi-side">
            <h3 class="bi-sub">{{ t("tools.bishop-lab.labels.groupSafety") }}</h3>
            <dl class="hy-kv bi-kv">
              <dt>{{ t("tools.bishop-lab.labels.fos") }}</dt>
              <dd>
                <span id="bi-f" class="hy-code bi-f" :class="verdict === 'safe' ? 'bi-ok' : verdict === 'marginal' ? 'bi-mid' : 'bi-bad'">{{ fmt(view.result.factorOfSafety, 3) }}</span>
              </dd>
              <dt>{{ t("tools.bishop-lab.labels.verdict") }}</dt>
              <dd>
                <span id="bi-status" class="hy-code" :class="verdict === 'safe' ? 'bi-ok' : verdict === 'marginal' ? 'bi-mid' : 'bi-bad'">{{ t(`tools.bishop-lab.labels.v-${verdict}`) }}</span>
              </dd>
              <dt>{{ t("tools.bishop-lab.labels.driving") }}</dt>
              <dd><span id="bi-drv" class="hy-code">{{ fmt(view.result.drivingKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.bishop-lab.labels.resisting") }}</dt>
              <dd><span id="bi-res" class="hy-code">{{ fmt(view.result.resistingKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.bishop-lab.labels.iterations") }}</dt>
              <dd><span id="bi-it" class="hy-code">{{ view.result.iterations }}</span></dd>
            </dl>
            <h3 class="bi-sub">{{ t("tools.bishop-lab.labels.groupArc") }}</h3>
            <dl class="hy-kv bi-kv">
              <dt>{{ t("tools.bishop-lab.labels.radius") }}</dt>
              <dd><span id="bi-r" class="hy-code">{{ fmt(view.result.radiusM, 3) }} m</span></dd>
              <dt>{{ t("tools.bishop-lab.labels.left") }}</dt>
              <dd><span id="bi-xl" class="hy-code">{{ fmt(view.result.leftXM, 3) }} m</span></dd>
              <dt>{{ t("tools.bishop-lab.labels.slices") }}</dt>
              <dd><span id="bi-n" class="hy-code">{{ view.result.sliceCount }}</span></dd>
              <dt>{{ t("tools.bishop-lab.labels.bottom") }}</dt>
              <dd><span id="bi-bottom" class="hy-code">{{ fmt(view.result.bottomYM, 3) }} m</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.bishop-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.bi-mono {
  font-family: var(--hy-mono);
}
.bi-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.bi-main {
  flex: 1 1 420px;
  min-width: 270px;
}
.bi-side {
  flex: 0 0 246px;
  min-width: 214px;
}
.bi-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.bi-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.bi-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.bi-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.bi-ground {
  stroke: #44403c;
  stroke-width: 2;
  stroke-linejoin: round;
}
.bi-slip {
  stroke: #2563eb;
  stroke-width: 2.2;
}
.bi-slice {
  stroke: #a8a29e;
  stroke-width: 0.8;
}
.bi-radius {
  stroke: #f59e0b;
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.bi-center {
  stroke: #b45309;
  stroke-width: 1.4;
}
.bi-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.bi-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.bi-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.bi-swatch {
  display: inline-block;
  margin-right: 4px;
  vertical-align: middle;
}
.bi-swatch--slip {
  width: 14px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
}
.bi-swatch--slice {
  width: 0;
  height: 10px;
  border-left: 1px solid #a8a29e;
}
.bi-swatch--center {
  width: 10px;
  height: 10px;
  background:
    linear-gradient(#b45309, #b45309) center / 10px 1.5px no-repeat,
    linear-gradient(#b45309, #b45309) center / 1.5px 10px no-repeat;
}
.bi-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.bi-kv dt {
  font-size: 12.5px;
}
.bi-kv dd {
  font-size: 13px;
}
.bi-kv dt,
.bi-kv dd {
  white-space: nowrap;
}
.bi-f {
  font-weight: 700;
}
.bi-ok {
  color: #047857;
}
.bi-mid {
  color: #b45309;
}
.bi-bad {
  color: #b91c1c;
}
</style>
