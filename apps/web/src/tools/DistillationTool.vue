<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { equilibriumY, mccabeThiele, type DistillationResult } from "@haoyang/science-tools";

const { t } = useI18n();

const alphaInput = ref("2.5");
const xfInput = ref("0.4");
const xdInput = ref("0.95");
const xwInput = ref("0.05");
const qInput = ref("1");
const refluxInput = ref("2");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 4): string {
  const fixed = value.toFixed(digits);
  return fixed === "-0.0000" ? "0.0000" : fixed;
}

const view = computed<{ error: string; result: DistillationResult | null }>(() => {
  const alpha = readNumber(alphaInput.value);
  const xF = readNumber(xfInput.value);
  const xD = readNumber(xdInput.value);
  const xW = readNumber(xwInput.value);
  const q = readNumber(qInput.value);
  const reflux = readNumber(refluxInput.value);
  if ([alpha, xF, xD, xW, q, reflux].some((value) => value === null)) {
    return { error: t("tools.distillation.errors.invalid"), result: null };
  }
  try {
    return {
      error: "",
      result: mccabeThiele({
        alpha: alpha as number,
        xF: xF as number,
        xD: xD as number,
        xW: xW as number,
        q: q as number,
        reflux: reflux as number,
      }),
    };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "belowMin") return { error: t("tools.distillation.errors.belowMin"), result: null };
    if (code === "maxStages") return { error: t("tools.distillation.errors.tooMany"), result: null };
    return { error: t("tools.distillation.errors.invalid"), result: null };
  }
});

// 绘图坐标：x、y 均为 0–1，SVG 420×400，左侧留刻度、底部留轴标题
const W = 420;
const H = 400;
const PAD = { left: 44, right: 14, top: 14, bottom: 36 };
const plotW = W - PAD.left - PAD.right;
const plotH = H - PAD.top - PAD.bottom;
function sx(x: number): number {
  return PAD.left + x * plotW;
}
function sy(y: number): number {
  return PAD.top + (1 - y) * plotH;
}

const grid = computed(() => {
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let i = 1; i < 5; i += 1) {
    const v = i * 0.2;
    lines.push({ x1: sx(v), y1: sy(0), x2: sx(v), y2: sy(1) });
    lines.push({ x1: sx(0), y1: sy(v), x2: sx(1), y2: sy(v) });
  }
  return lines;
});

const equilibriumPath = computed(() => {
  const alpha = view.value.result?.alpha ?? 2.5;
  const parts: string[] = [];
  for (let i = 0; i <= 100; i += 1) {
    const x = i / 100;
    const y = equilibriumY(x, alpha);
    parts.push(`${i === 0 ? "M" : "L"}${sx(x).toFixed(2)},${sy(y).toFixed(2)}`);
  }
  return parts.join("");
});

const staircasePath = computed(() => {
  const result = view.value.result;
  if (!result || result.segments.length === 0) return "";
  const first = result.segments[0]!;
  const parts = [`M${sx(first.x1).toFixed(2)},${sy(first.y1).toFixed(2)}`];
  for (const seg of result.segments) {
    parts.push(`L${sx(seg.x2).toFixed(2)},${sy(seg.y2).toFixed(2)}`);
  }
  return parts.join("");
});

const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1];
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.distillation.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.distillation.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="dist-alpha">{{ t("tools.distillation.fields.alpha") }}</label>
          <input id="dist-alpha" v-model="alphaInput" class="hy-input ds-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dist-xf">{{ t("tools.distillation.fields.xf") }}</label>
          <input id="dist-xf" v-model="xfInput" class="hy-input ds-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dist-xd">{{ t("tools.distillation.fields.xd") }}</label>
          <input id="dist-xd" v-model="xdInput" class="hy-input ds-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dist-xw">{{ t("tools.distillation.fields.xw") }}</label>
          <input id="dist-xw" v-model="xwInput" class="hy-input ds-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dist-q">{{ t("tools.distillation.fields.q") }}</label>
          <input id="dist-q" v-model="qInput" class="hy-input ds-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dist-r">{{ t("tools.distillation.fields.reflux") }}</label>
          <input id="dist-r" v-model="refluxInput" class="hy-input ds-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="dist-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result">
        <div class="ds-layout">
          <svg id="dist-svg" class="ds-svg" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="t('tools.distillation.name')">
            <line v-for="(g, i) in grid" :key="`g${i}`" :x1="g.x1" :y1="g.y1" :x2="g.x2" :y2="g.y2" class="ds-grid" />
            <line :x1="sx(0)" :y1="sy(0)" :x2="sx(1)" :y2="sy(0)" class="ds-axis" />
            <line :x1="sx(0)" :y1="sy(0)" :x2="sx(0)" :y2="sy(1)" class="ds-axis" />
            <line :x1="sx(0)" :y1="sy(0)" :x2="sx(1)" :y2="sy(1)" class="ds-diag" />
            <path :d="equilibriumPath" class="ds-curve" fill="none" />
            <line :x1="sx(view.result.xi)" :y1="sy(view.result.yi)" :x2="sx(view.result.xq)" :y2="sy(view.result.yq)" class="ds-qline" />
            <line :x1="sx(view.result.xD)" :y1="sy(view.result.xD)" :x2="sx(view.result.xi)" :y2="sy(view.result.yi)" class="ds-rect" />
            <line :x1="sx(view.result.xW)" :y1="sy(view.result.xW)" :x2="sx(view.result.xi)" :y2="sy(view.result.yi)" class="ds-strip" />
            <path id="dist-staircase" :d="staircasePath" class="ds-stairs" fill="none" />
            <circle :cx="sx(view.result.xD)" :cy="sy(view.result.xD)" r="4" class="ds-dot" />
            <circle :cx="sx(view.result.xW)" :cy="sy(view.result.xW)" r="4" class="ds-dot" />
            <circle :cx="sx(view.result.xF)" :cy="sy(view.result.xF)" r="3.5" class="ds-dot ds-dot--feed" />
            <circle :cx="sx(view.result.xi)" :cy="sy(view.result.yi)" r="4" class="ds-dot ds-dot--int" />
            <text v-for="v in ticks" :key="`tx${v}`" :x="sx(v)" :y="H - 18" class="ds-tick" text-anchor="middle">{{ v }}</text>
            <text v-for="v in ticks" :key="`ty${v}`" :x="PAD.left - 8" :y="sy(v) + 4" class="ds-tick" text-anchor="end">{{ v }}</text>
            <text :x="PAD.left + plotW / 2" :y="H - 4" class="ds-axlabel" text-anchor="middle">x</text>
            <text :x="10" :y="PAD.top + plotH / 2" class="ds-axlabel" text-anchor="middle" transform="rotate(-90 10 192)">y</text>
          </svg>

          <div class="ds-side">
            <dl class="hy-kv ds-kv">
              <dt>{{ t("tools.distillation.outputs.stages") }}</dt>
              <dd><span id="dist-stages" class="hy-code">{{ view.result.stages }}</span></dd>
              <dt>{{ t("tools.distillation.outputs.feedStage") }}</dt>
              <dd><span id="dist-feed" class="hy-code">{{ view.result.feedStage }}</span></dd>
              <dt>{{ t("tools.distillation.outputs.rMin") }}</dt>
              <dd><span id="dist-rmin" class="hy-code">{{ fmt(view.result.rMin) }}</span></dd>
              <dt>{{ t("tools.distillation.outputs.ratio") }}</dt>
              <dd><span id="dist-ratio" class="hy-code">{{ fmt(view.result.refluxRatio) }}</span></dd>
              <dt>{{ t("tools.distillation.outputs.xq") }}</dt>
              <dd><span id="dist-xq" class="hy-code">{{ fmt(view.result.xq) }}</span></dd>
              <dt>{{ t("tools.distillation.outputs.yq") }}</dt>
              <dd><span id="dist-yq" class="hy-code">{{ fmt(view.result.yq) }}</span></dd>
              <dt>{{ t("tools.distillation.outputs.xi") }}</dt>
              <dd><span id="dist-xi" class="hy-code">{{ fmt(view.result.xi) }}</span></dd>
              <dt>{{ t("tools.distillation.outputs.yi") }}</dt>
              <dd><span id="dist-yi" class="hy-code">{{ fmt(view.result.yi) }}</span></dd>
              <dt>{{ t("tools.distillation.outputs.rectSlope") }}</dt>
              <dd><span id="dist-mr" class="hy-code">{{ fmt(view.result.rectifyingSlope) }}</span></dd>
              <dt>{{ t("tools.distillation.outputs.stripSlope") }}</dt>
              <dd><span id="dist-ms" class="hy-code">{{ fmt(view.result.strippingSlope) }}</span></dd>
            </dl>
            <ul class="ds-legend">
              <li><span class="ds-swatch ds-swatch--curve" />{{ t("tools.distillation.labels.curve") }}</li>
              <li><span class="ds-swatch ds-swatch--diag" />{{ t("tools.distillation.labels.diag") }}</li>
              <li><span class="ds-swatch ds-swatch--q" />{{ t("tools.distillation.labels.qline") }}</li>
              <li><span class="ds-swatch ds-swatch--rect" />{{ t("tools.distillation.labels.rect") }}</li>
              <li><span class="ds-swatch ds-swatch--strip" />{{ t("tools.distillation.labels.strip") }}</li>
              <li><span class="ds-swatch ds-swatch--steps" />{{ t("tools.distillation.labels.steps") }}</li>
            </ul>
          </div>
        </div>
        <p class="hy-note">{{ t("tools.distillation.note") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ds-mono {
  font-family: var(--hy-mono);
}
.ds-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.ds-svg {
  width: 100%;
  max-width: 440px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.ds-grid {
  stroke: var(--hy-border);
  stroke-width: 0.6;
  opacity: 0.6;
}
.ds-axis {
  stroke: var(--hy-muted);
  stroke-width: 1.1;
}
.ds-diag {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 4 4;
}
.ds-curve {
  stroke: var(--hy-accent);
  stroke-width: 2;
}
.ds-qline {
  stroke: #8b5cf6;
  stroke-width: 1.6;
}
.ds-rect {
  stroke: #059669;
  stroke-width: 1.6;
}
.ds-strip {
  stroke: #d97706;
  stroke-width: 1.6;
}
.ds-stairs {
  stroke: #dc2626;
  stroke-width: 1.6;
  stroke-linejoin: round;
}
.ds-dot {
  fill: var(--hy-accent);
}
.ds-dot--feed {
  fill: #8b5cf6;
}
.ds-dot--int {
  fill: #dc2626;
}
.ds-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ds-axlabel {
  font-size: 11px;
  fill: var(--hy-muted);
  font-style: italic;
}
.ds-side {
  flex: 1 1 240px;
  min-width: 220px;
}
.ds-kv {
  min-width: 0;
}
.ds-legend {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: grid;
  gap: 5px;
  font-size: 12.5px;
  color: var(--hy-muted);
}
.ds-legend li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ds-swatch {
  display: inline-block;
  width: 20px;
  height: 0;
  border-top: 2px solid currentColor;
}
.ds-swatch--curve {
  color: var(--hy-accent);
}
.ds-swatch--diag {
  border-top-style: dashed;
  color: var(--hy-muted);
}
.ds-swatch--q {
  color: #8b5cf6;
}
.ds-swatch--rect {
  color: #059669;
}
.ds-swatch--strip {
  color: #d97706;
}
.ds-swatch--steps {
  color: #dc2626;
}
</style>
