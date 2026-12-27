<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  LENS_MODES,
  solveLens,
  type LensInput,
  type LensMode,
  type LensResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface LnPreset {
  key: "real" | "virtual" | "double" | "telescope";
  mode: LensMode;
  f1: string;
  f2: string;
  d: string;
  s: string;
  h: string;
  ap: string;
  coc: string;
}

const PRESETS: LnPreset[] = [
  { key: "real", mode: "single", f1: "100", f2: "80", d: "0", s: "150", h: "20", ap: "30", coc: "0.03" },
  { key: "virtual", mode: "single", f1: "100", f2: "80", d: "0", s: "60", h: "20", ap: "30", coc: "0.03" },
  { key: "double", mode: "double", f1: "100", f2: "80", d: "40", s: "300", h: "20", ap: "40", coc: "0.03" },
  { key: "telescope", mode: "double", f1: "200", f2: "40", d: "240", s: "1000", h: "10", ap: "50", coc: "0.03" },
];

const mode = ref<LensMode>(PRESETS[0]!.mode);
const f1Input = ref(PRESETS[0]!.f1);
const f2Input = ref(PRESETS[0]!.f2);
const dInput = ref(PRESETS[0]!.d);
const sInput = ref(PRESETS[0]!.s);
const hInput = ref(PRESETS[0]!.h);
const apInput = ref(PRESETS[0]!.ap);
const cocInput = ref(PRESETS[0]!.coc);

function applyPreset(p: LnPreset): void {
  mode.value = p.mode;
  f1Input.value = p.f1;
  f2Input.value = p.f2;
  dInput.value = p.d;
  sInput.value = p.s;
  hInput.value = p.h;
  apInput.value = p.ap;
  cocInput.value = p.coc;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.mode === mode.value &&
      p.f1 === f1Input.value.trim() &&
      p.f2 === f2Input.value.trim() &&
      p.d === dInput.value.trim() &&
      p.s === sInput.value.trim() &&
      p.h === hInput.value.trim() &&
      p.ap === apInput.value.trim() &&
      p.coc === cocInput.value.trim(),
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

const view = computed<{ result: LensResult | null; error: string }>(() => {
  const nums = [
    readNumber(f1Input.value),
    readNumber(f2Input.value),
    readNumber(dInput.value),
    readNumber(sInput.value),
    readNumber(hInput.value),
    readNumber(apInput.value),
    readNumber(cocInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.lens-lab.invalid") };
  try {
    const [f1, f2, d, s, h, ap, coc] = nums as number[];
    const input: LensInput = {
      mode: mode.value,
      f1Mm: f1!,
      f2Mm: f2!,
      spacingMm: d!,
      objectDistMm: s!,
      objectHeightMm: h!,
      apertureMm: ap!,
      cocMm: coc!,
    };
    return { result: solveLens(input), error: "" };
  } catch {
    return { result: null, error: t("tools.lens-lab.invalid") };
  }
});

const CHART = { W: 560, H: 300, left: 22, right: 22, top: 26, bottom: 24 };
const RAY_COLORS = ["#2563eb", "#059669", "#7c3aed"];

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CHART.W - CHART.left - CHART.right;
  const plotH = CHART.H - CHART.top - CHART.bottom;
  const yMid = CHART.top + plotH / 2;
  const xOf = (x: number): number => CHART.left + ((x - r.xMin) / (r.xMax - r.xMin)) * plotW;
  const yOf = (y: number): number => yMid - (y / r.yMax) * (plotH / 2);
  const rays = r.rays.map((ray, idx) => ({
    color: RAY_COLORS[idx] ?? "#57534e",
    d: ray.map((pt, i) => `${i === 0 ? "M" : "L"}${xOf(pt.xMm).toFixed(2)},${yOf(pt.yMm).toFixed(2)}`).join(""),
  }));
  const hasImage = r.imageX !== null && r.imageHeightMm !== null;
  return {
    plotW,
    plotH,
    yMid,
    axisY: yMid,
    rays,
    lensXs: r.lensXsMm.map((x) => xOf(x)),
    objectX: xOf(r.objectX),
    objectBaseY: yOf(0),
    objectTipY: yOf(r.input.objectHeightMm),
    objectLabelY: Math.min(CHART.H - CHART.bottom - 4, yOf(0) + 14),
    imageX: hasImage ? xOf(r.imageX!) : null,
    imageTipY: hasImage ? yOf(r.imageHeightMm!) : null,
    imageBaseY: yOf(0),
    imageVirtual: hasImage && r.imageKind === "virtual",
    yTop: CHART.top,
    yBottom: CHART.H - CHART.bottom,
  };
});

const imageLabel = computed(() => {
  const r = view.value.result;
  if (!r) return "";
  return t(`tools.lens-lab.labels.kinds.${r.imageKind}`);
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.lens-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ln-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.lens-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.lens-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ln-mode">{{ t("tools.lens-lab.fields.mode") }}</label>
          <select id="ln-mode" v-model="mode" class="hy-input ln-mono">
            <option v-for="m in LENS_MODES" :key="m" :value="m">
              {{ t(`tools.lens-lab.modes.${m}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ln-f1">{{ t("tools.lens-lab.fields.f1Mm") }}</label>
          <input id="ln-f1" v-model="f1Input" class="hy-input ln-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ln-f2">{{ t("tools.lens-lab.fields.f2Mm") }}</label>
          <input id="ln-f2" v-model="f2Input" class="hy-input ln-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="mode === 'single'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ln-d">{{ t("tools.lens-lab.fields.spacingMm") }}</label>
          <input id="ln-d" v-model="dInput" class="hy-input ln-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :disabled="mode === 'single'" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ln-s">{{ t("tools.lens-lab.fields.objectDistMm") }}</label>
          <input id="ln-s" v-model="sInput" class="hy-input ln-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ln-h">{{ t("tools.lens-lab.fields.objectHeightMm") }}</label>
          <input id="ln-h" v-model="hInput" class="hy-input ln-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ln-ap">{{ t("tools.lens-lab.fields.apertureMm") }}</label>
          <input id="ln-ap" v-model="apInput" class="hy-input ln-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ln-coc">{{ t("tools.lens-lab.fields.cocMm") }}</label>
          <input id="ln-coc" v-model="cocInput" class="hy-input ln-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ln-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="ln-layout">
          <div class="ln-main">
            <div class="ln-chart-head">
              <span class="ln-sub">{{ t("tools.lens-lab.labels.chartRays") }}</span>
              <span class="ln-legend">
                <span v-for="(key, i) in ['rayParallel', 'rayCenter', 'rayFocal']" :key="key">
                  <i class="ln-swatch" :style="{ background: RAY_COLORS[i] }" />{{ t(`tools.lens-lab.labels.${key}`) }}
                </span>
              </span>
            </div>
            <svg id="ln-svg-rays" class="ln-svg" :viewBox="`0 0 ${CHART.W} ${CHART.H}`" role="img" :aria-label="t('tools.lens-lab.labels.chartRays')">
              <line :x1="CHART.left" :y1="plot.axisY" :x2="CHART.W - CHART.right" :y2="plot.axisY" class="ln-axis" />
              <rect
                v-for="(lx, i) in plot.lensXs"
                :key="`lens${i}`"
                :x="lx - 4"
                :y="plot.yTop + 16"
                width="8"
                :height="plot.yBottom - plot.yTop - 32"
                rx="4"
                class="ln-lens"
              />
              <text v-for="(lx, i) in plot.lensXs" :key="`lensl${i}`" :x="lx" :y="CHART.top + 10" class="ln-tick" text-anchor="middle">L{{ i + 1 }}</text>
              <path v-for="(ray, i) in plot.rays" :key="`ray${i}`" :d="ray.d" class="ln-ray" :stroke="ray.color" fill="none" />
              <line :x1="plot.objectX" :y1="plot.objectBaseY" :x2="plot.objectX" :y2="plot.objectTipY" class="ln-object" />
              <circle :cx="plot.objectX" :cy="plot.objectTipY" r="3.2" class="ln-object" />
              <text :x="plot.objectX" :y="plot.objectLabelY" class="ln-label ln-label--obj" text-anchor="middle">{{ t("tools.lens-lab.labels.objectMark") }}</text>
              <template v-if="plot.imageX !== null && plot.imageTipY !== null">
                <line
                  :x1="plot.imageX"
                  :y1="plot.imageBaseY"
                  :x2="plot.imageX"
                  :y2="plot.imageTipY"
                  class="ln-image"
                  :class="{ 'ln-image--virtual': plot.imageVirtual }"
                />
                <circle :cx="plot.imageX" :cy="plot.imageTipY" r="3.2" class="ln-image" :class="{ 'ln-image--virtual': plot.imageVirtual }" />
                <text
                  :x="plot.imageX"
                  :y="plot.imageTipY < plot.imageBaseY ? plot.imageTipY - 8 : plot.imageTipY + 16"
                  class="ln-label ln-label--img"
                  text-anchor="middle"
                >
                  {{ t("tools.lens-lab.labels.imageMark") }}
                </text>
              </template>
              <text :x="CHART.left" :y="CHART.H - 6" class="ln-tick">{{ t("tools.lens-lab.labels.axisOptical") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.lens-lab.notes.chart") }}</p>
            <p v-if="view.result.imageKind === 'virtual'" id="ln-virtual-note" class="hy-note ln-warn">{{ t("tools.lens-lab.notes.kindVirtual") }}</p>
            <p v-if="view.result.imageKind === 'infinity'" id="ln-infinity-note" class="hy-note ln-warn">{{ t("tools.lens-lab.notes.kindInfinity") }}</p>
            <p v-if="view.result.systemFocalMm === null" id="ln-afocal-note" class="hy-note ln-warn">{{ t("tools.lens-lab.notes.afocal") }}</p>
          </div>

          <div class="ln-side">
            <h3 class="ln-sub">{{ t("tools.lens-lab.labels.groupImage") }}</h3>
            <dl class="hy-kv ln-kv">
              <dt>{{ t("tools.lens-lab.labels.kind") }}</dt>
              <dd>
                <span id="ln-kind" class="hy-code" :class="`ln-kind--${view.result.imageKind}`">{{ imageLabel }}</span>
              </dd>
              <dt>{{ t("tools.lens-lab.labels.imageDist") }}</dt>
              <dd><span id="ln-si" class="hy-code">{{ view.result.imageDistMm !== null ? `${fmt(view.result.imageDistMm, 2)} mm` : "—" }}</span></dd>
              <dt>{{ t("tools.lens-lab.labels.magnification") }}</dt>
              <dd><span id="ln-m" class="hy-code">{{ view.result.magnification !== null ? fmt(view.result.magnification, 4) : "—" }}</span></dd>
              <dt>{{ t("tools.lens-lab.labels.imageHeight") }}</dt>
              <dd><span id="ln-hi" class="hy-code">{{ view.result.imageHeightMm !== null ? `${fmt(view.result.imageHeightMm, 2)} mm` : "—" }}</span></dd>
            </dl>
            <h3 class="ln-sub">{{ t("tools.lens-lab.labels.groupSystem") }}</h3>
            <dl class="hy-kv ln-kv">
              <dt>{{ t("tools.lens-lab.labels.systemFocal") }}</dt>
              <dd><span id="ln-f" class="hy-code">{{ view.result.systemFocalMm !== null ? `${fmt(view.result.systemFocalMm, 2)} mm` : "—" }}</span></dd>
              <dt>{{ t("tools.lens-lab.labels.bfl") }}</dt>
              <dd><span id="ln-bfl" class="hy-code">{{ view.result.bflMm !== null ? `${fmt(view.result.bflMm, 2)} mm` : "—" }}</span></dd>
              <dt>{{ t("tools.lens-lab.labels.fNumber") }}</dt>
              <dd><span id="ln-fnum" class="hy-code">{{ view.result.fNumber !== null ? `f/${fmt(view.result.fNumber, 2)}` : "—" }}</span></dd>
              <dt>{{ t("tools.lens-lab.labels.dof") }}</dt>
              <dd><span id="ln-dof" class="hy-code">{{ view.result.dofMm !== null ? `${fmt(view.result.dofMm, 3)} mm` : "—" }}</span></dd>
              <dt>{{ t("tools.lens-lab.labels.na") }}</dt>
              <dd><span id="ln-na" class="hy-code">{{ fmt(view.result.objectNa, 4) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.lens-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ln-mono {
  font-family: var(--hy-mono);
}
.ln-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ln-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.ln-side {
  flex: 0 0 236px;
  min-width: 208px;
}
.ln-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.ln-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.ln-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ln-axis {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 6 4;
  opacity: 0.7;
}
.ln-lens {
  fill: rgba(37, 99, 235, 0.16);
  stroke: #2563eb;
  stroke-width: 1.4;
}
.ln-ray {
  stroke-width: 1.7;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.ln-object {
  stroke: #059669;
  stroke-width: 2.4;
  fill: #059669;
  stroke-linecap: round;
}
.ln-image {
  stroke: #dc2626;
  stroke-width: 2.4;
  fill: #dc2626;
  stroke-linecap: round;
}
.ln-image--virtual {
  stroke-dasharray: 5 3;
}
circle.ln-image--virtual {
  stroke-dasharray: none;
  fill: #fff;
  stroke-width: 2;
}
.ln-label {
  font-size: 11.5px;
  font-weight: 600;
}
.ln-label--obj {
  fill: #047857;
}
.ln-label--img {
  fill: #b91c1c;
}
.ln-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ln-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ln-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.ln-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ln-kv dt {
  font-size: 12.5px;
}
.ln-kv dd {
  font-size: 13px;
}
.ln-kv dt,
.ln-kv dd {
  white-space: nowrap;
}
.ln-kind--real {
  color: #047857;
}
.ln-kind--virtual {
  color: #b45309;
}
.ln-kind--infinity {
  color: #7c3aed;
}
.ln-warn {
  color: #b45309;
}
</style>
