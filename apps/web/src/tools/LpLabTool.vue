<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parseLpConstraints, solveLp, type LpConstraint, type LpResult } from "@haoyang/science-tools";

const { t } = useI18n();

type Sense = "max" | "min";

const sense = ref<Sense>("max");
const c1Input = ref("40");
const c2Input = ref("30");
const constraintsInput = ref("1, 2, <=, 40\n2, 1, <=, 50");

interface LpPreset {
  key: "product" | "diet" | "infeasible" | "unbounded";
  sense: Sense;
  c1: string;
  c2: string;
  constraints: string;
}

const PRESETS: LpPreset[] = [
  { key: "product", sense: "max", c1: "40", c2: "30", constraints: "1, 2, <=, 40\n2, 1, <=, 50" },
  { key: "diet", sense: "min", c1: "2.5", c2: "4", constraints: "3, 1, >=, 6\n1, 2, >=, 4" },
  { key: "infeasible", sense: "max", c1: "1", c2: "1", constraints: "1, 1, <=, 2\n1, 1, >=, 4" },
  { key: "unbounded", sense: "max", c1: "1", c2: "1", constraints: "-1, 1, <=, 2\n1, -2, <=, 2" },
];

function applyPreset(preset: LpPreset): void {
  sense.value = preset.sense;
  c1Input.value = preset.c1;
  c2Input.value = preset.c2;
  constraintsInput.value = preset.constraints;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.sense === sense.value &&
      p.c1 === c1Input.value.trim() &&
      p.c2 === c2Input.value.trim() &&
      p.constraints === constraintsInput.value.trim(),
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

function niceTicks(min: number, max: number, count = 5): number[] {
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

interface LpView {
  error: string;
  result: LpResult | null;
  constraints: LpConstraint[] | null;
  objective: [number, number];
}

const view = computed<LpView>(() => {
  const c1 = readNumber(c1Input.value);
  const c2 = readNumber(c2Input.value);
  if (c1 === null || c2 === null) {
    return { error: t("tools.lp-lab.invalid"), result: null, constraints: null, objective: [0, 0] };
  }
  try {
    const constraints = parseLpConstraints(constraintsInput.value);
    const result = solveLp({ sense: sense.value, objective: [c1, c2], constraints });
    return { error: "", result, constraints, objective: [c1, c2] };
  } catch {
    return { error: t("tools.lp-lab.invalid"), result: null, constraints: null, objective: [0, 0] };
  }
});

const COLORS = ["#2563eb", "#059669", "#d97706", "#dc2626", "#7c3aed", "#0891b2", "#be185d", "#4d7c0f", "#b45309", "#4338ca", "#0f766e", "#9f1239"];

const CH = { W: 560, H: 440, left: 48, right: 22, top: 18, bottom: 42 };

interface Seg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function clipLine(a: number, b: number, rhs: number, xMax: number, yMax: number): Seg | null {
  const eps = 1e-9;
  const pts: { x: number; y: number }[] = [];
  if (Math.abs(b) > 1e-12) {
    for (const x of [0, xMax]) {
      const y = (rhs - a * x) / b;
      if (y >= -eps && y <= yMax + eps) pts.push({ x, y: Math.min(yMax, Math.max(0, y)) });
    }
  }
  if (Math.abs(a) > 1e-12) {
    for (const y of [0, yMax]) {
      const x = (rhs - b * y) / a;
      if (x >= -eps && x <= xMax + eps) pts.push({ x: Math.min(xMax, Math.max(0, x)), y });
    }
  }
  const uniq: { x: number; y: number }[] = [];
  for (const p of pts) {
    if (!uniq.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-7)) uniq.push(p);
  }
  if (uniq.length < 2) return null;
  let best: [number, number] = [0, 1];
  let bestD = -1;
  for (let i = 0; i < uniq.length; i += 1) {
    for (let j = i + 1; j < uniq.length; j += 1) {
      const d = Math.hypot(uniq[j]!.x - uniq[i]!.x, uniq[j]!.y - uniq[i]!.y);
      if (d > bestD) {
        bestD = d;
        best = [i, j];
      }
    }
  }
  const p = uniq[best[0]]!;
  const q = uniq[best[1]]!;
  return { x1: p.x, y1: p.y, x2: q.x, y2: q.y };
}

const plot = computed(() => {
  const v = view.value;
  if (!v.result || !v.constraints) return null;
  const result = v.result;
  const { xMax, yMax } = result.bounds;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  const xOf = (x: number): number => CH.left + (x / xMax) * plotW;
  const yOf = (y: number): number => CH.top + (1 - y / yMax) * plotH;
  const toSeg = (s: Seg | null): Seg | null =>
    s ? { x1: xOf(s.x1), y1: yOf(s.y1), x2: xOf(s.x2), y2: yOf(s.y2) } : null;

  const lines = v.constraints.map((c, i) => {
    const seg = clipLine(c.a, c.b, c.rhs, xMax, yMax);
    const at = seg ? { x: seg.x1 + (seg.x2 - seg.x1) * 0.25, y: seg.y1 + (seg.y2 - seg.y1) * 0.25 } : null;
    return {
      index: i,
      color: COLORS[i % COLORS.length]!,
      seg: toSeg(seg),
      label: at ? { x: xOf(at.x), y: yOf(at.y) } : null,
    };
  });

  const polygon = result.feasiblePolygon.map((p) => ({ x: xOf(p.x), y: yOf(p.y) }));
  const polygonPoints = polygon.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");

  const [c1, c2] = v.objective;
  const hasObjective = Math.hypot(c1, c2) > 1e-12;
  let objectiveLines: { x1: number; y1: number; x2: number; y2: number; kind: string }[] = [];
  if (hasObjective) {
    const levels: { z: number; kind: string }[] = [];
    if (result.optimum) {

      levels.push({ z: result.optimum.value, kind: "opt" });
      if (Math.abs(result.optimum.value) > 1e-12) levels.push({ z: 0, kind: "origin" });
    } else {
      levels.push({ z: 0, kind: "origin" });
    }
    objectiveLines = levels
      .map(({ z, kind }) => {
        const seg = toSeg(clipLine(c1, c2, z, xMax, yMax));
        return seg ? { ...seg, kind } : null;
      })
      .filter((s): s is { x1: number; y1: number; x2: number; y2: number; kind: string } => s !== null);
  }

  const optimumPoint = result.optimum ? { x: xOf(result.optimum.x), y: yOf(result.optimum.y) } : null;
  const optLabel = optimumPoint
    ? {
        x: Math.min(CH.W - CH.right - 4, optimumPoint.x + 8),
        y: Math.max(CH.top + 12, optimumPoint.y - 8),
        anchor: optimumPoint.x > CH.W - CH.right - 90 ? "end" : "start",
      }
    : null;

  return {
    lines,
    polygonPoints,
    polygonCount: polygon.length,
    polygon,
    objectiveLines,
    optimumPoint,
    optLabel,
    xMax,
    yMax,
    xTicks: niceTicks(0, xMax, 5).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, yMax, 5).map((value) => ({ value, y: yOf(value) })),
    xOf,
    yOf,
    plotW,
    plotH,
  };
});

function activeLabel(index: number): string {
  const r = view.value.result;
  if (!r) return "";
  if (index < r.userConstraints) return `C${index + 1}`;
  return index === r.userConstraints ? "x ≥ 0" : "y ≥ 0";
}

const activeText = computed(() => {
  const opt = view.value.result?.optimum;
  if (!opt) return "—";
  return opt.active.map(activeLabel).join(", ");
});

const objectiveText = computed(() => {
  const v = view.value;
  if (v.error) return "—";
  const [c1, c2] = v.objective;
  const sign = c2 >= 0 ? "+" : "-";
  const lead = sense.value === "max" ? "max" : "min";
  return `${lead} ${fmt(c1, 2)}x ${sign} ${fmt(Math.abs(c2), 2)}y`;
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.lp-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`lp-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.lp-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.lp-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="lp-sense">{{ t("tools.lp-lab.fields.sense") }}</label>
          <select id="lp-sense" v-model="sense" class="hy-input lp-mono">
            <option value="max">{{ t("tools.lp-lab.labels.max") }}</option>
            <option value="min">{{ t("tools.lp-lab.labels.min") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lp-c1">{{ t("tools.lp-lab.fields.c1") }}</label>
          <input id="lp-c1" v-model="c1Input" class="hy-input lp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lp-c2">{{ t("tools.lp-lab.fields.c2") }}</label>
          <input id="lp-c2" v-model="c2Input" class="hy-input lp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>
      <div class="hy-field hy-field--plain lp-constraints-field">
        <label for="lp-constraints">{{ t("tools.lp-lab.fields.constraints") }}</label>
        <textarea
          id="lp-constraints"
          v-model="constraintsInput"
          class="hy-input lp-mono lp-textarea"
          rows="3"
          spellcheck="false"
          autocomplete="off"
        />
      </div>

      <p v-if="view.error" id="lp-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="lp-layout">
          <div class="lp-main">
            <svg id="lp-svg" class="lp-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.lp-lab.labels.chart')">
              <line v-for="(tick, i) in plot.yTicks" :key="`ly${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="lp-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`lx${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="lp-grid" />
              <line :x1="CH.left" :y1="CH.top" :x2="CH.left" :y2="CH.H - CH.bottom" class="lp-axis" />
              <line :x1="CH.left" :y1="CH.H - CH.bottom" :x2="CH.W - CH.right" :y2="CH.H - CH.bottom" class="lp-axis" />

              <polygon v-if="plot.polygonCount >= 3" :points="plot.polygonPoints" class="lp-feasible" />
              <polyline v-else-if="plot.polygonCount === 2" :points="plot.polygonPoints" class="lp-feasible-line" fill="none" />
              <circle v-else-if="plot.polygonCount === 1" :cx="plot.polygon[0]!.x" :cy="plot.polygon[0]!.y" r="4" class="lp-feasible-dot" />

              <template v-for="line in plot.lines" :key="line.index">
                <line
                  v-if="line.seg"
                  :x1="line.seg.x1"
                  :y1="line.seg.y1"
                  :x2="line.seg.x2"
                  :y2="line.seg.y2"
                  class="lp-line"
                  :stroke="line.color"
                />
                <text
                  v-if="line.seg && line.label"
                  :x="Math.min(CH.W - CH.right - 8, Math.max(CH.left + 10, line.label.x + 4))"
                  :y="Math.max(CH.top + 12, Math.min(CH.H - CH.bottom - 6, line.label.y - 6))"
                  class="lp-line-label"
                  :fill="line.color"
                  text-anchor="middle"
                >C{{ line.index + 1 }}</text>
              </template>

              <line
                v-for="(obj, i) in plot.objectiveLines"
                :key="`obj${i}`"
                :x1="obj.x1"
                :y1="obj.y1"
                :x2="obj.x2"
                :y2="obj.y2"
                class="lp-objective-line"
                :class="obj.kind === 'opt' ? 'lp-objective-line--opt' : 'lp-objective-line--origin'"
              />

              <template v-if="plot.optimumPoint">
                <circle id="lp-opt" :cx="plot.optimumPoint.x" :cy="plot.optimumPoint.y" r="6" class="lp-opt-dot" />
                <text
                  v-if="plot.optLabel"
                  :x="plot.optLabel.x"
                  :y="plot.optLabel.y"
                  class="lp-opt-label"
                  :text-anchor="plot.optLabel.anchor"
                >Z = {{ fmt(view.result.optimum?.value ?? 0, 2) }}</text>
              </template>

              <text v-for="(tick, i) in plot.xTicks" :key="`lxl${i}`" :x="tick.x" :y="CH.H - 20" class="lp-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in plot.yTicks" :key="`lyl${i}`" :x="CH.left - 7" :y="tick.y + 4" class="lp-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text :x="CH.left + plot.plotW / 2" :y="CH.H - 5" class="lp-ax" text-anchor="middle">x</text>
              <text :x="13" :y="CH.top + plot.plotH / 2" class="lp-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CH.top + plot.plotH / 2})`">y</text>
            </svg>
            <p class="hy-note">{{ t("tools.lp-lab.notes.chart") }}</p>
          </div>

          <div class="lp-side">
            <p
              id="lp-status"
              class="lp-badge"
              :class="{
                'lp-badge--ok': view.result.status === 'optimal',
                'lp-badge--warn': view.result.status === 'unbounded',
                'lp-badge--bad': view.result.status === 'infeasible',
              }"
            >{{ t(`tools.lp-lab.status.${view.result.status}`) }}</p>
            <dl class="hy-kv lp-kv">
              <dt>{{ t("tools.lp-lab.labels.objective") }}</dt>
              <dd><span id="lp-objective" class="hy-code">{{ objectiveText }}</span></dd>
              <dt>x*</dt>
              <dd><span id="lp-opt-x" class="hy-code">{{ view.result.optimum ? fmt(view.result.optimum.x, 3) : "—" }}</span></dd>
              <dt>y*</dt>
              <dd><span id="lp-opt-y" class="hy-code">{{ view.result.optimum ? fmt(view.result.optimum.y, 3) : "—" }}</span></dd>
              <dt>{{ t("tools.lp-lab.labels.optValue") }}</dt>
              <dd><span id="lp-opt-value" class="hy-code">{{ view.result.optimum ? fmt(view.result.optimum.value, 2) : "—" }}</span></dd>
              <dt>{{ t("tools.lp-lab.labels.active") }}</dt>
              <dd><span id="lp-active" class="hy-code">{{ activeText }}</span></dd>
              <dt>{{ t("tools.lp-lab.labels.vertexCount") }}</dt>
              <dd><span id="lp-vertices" class="hy-code">{{ view.result.vertices.length }}</span></dd>
            </dl>
            <h3 class="lp-sub">{{ t("tools.lp-lab.labels.vertices") }}</h3>
            <ul class="lp-vertices">
              <li v-for="(v, i) in view.result.vertices" :id="`lp-vertex-${i}`" :key="i">
                <span class="hy-code">({{ fmt(v.x, 2) }}, {{ fmt(v.y, 2) }})</span>
                <span class="lp-z">Z = {{ fmt(v.value, 2) }}</span>
              </li>
              <li v-if="view.result.vertices.length === 0" class="hy-note">{{ t("tools.lp-lab.labels.noVertex") }}</li>
            </ul>
            <p class="hy-note">{{ t("tools.lp-lab.notes.status") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.lp-mono {
  font-family: var(--hy-mono);
}
.lp-constraints-field {
  margin-top: 10px;
  max-width: 520px;
}
.lp-textarea {
  resize: vertical;
  min-height: 72px;
  line-height: 1.6;
  font-family: var(--hy-mono);
}
.lp-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  margin-top: 12px;
}
.lp-main {
  flex: 1 1 440px;
  min-width: 280px;
}
.lp-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.lp-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.lp-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.lp-axis {
  stroke: var(--hy-muted);
  stroke-width: 1.2;
}
.lp-feasible {
  fill: rgba(37, 99, 235, 0.14);
  stroke: #2563eb;
  stroke-width: 1.6;
}
.lp-feasible-line {
  stroke: #2563eb;
  stroke-width: 3;
}
.lp-feasible-dot {
  fill: #2563eb;
}
.lp-line {
  stroke-width: 1.7;
  opacity: 0.85;
}
.lp-line-label {
  font-size: 10px;
  font-family: var(--hy-mono);
  font-weight: 600;
}
.lp-objective-line {
  stroke-width: 1.3;
  stroke-dasharray: 6 4;
}
.lp-objective-line--opt {
  stroke: #7c3aed;
}
.lp-objective-line--origin {
  stroke: #94a3b8;
}
.lp-opt-dot {
  fill: #7c3aed;
  stroke: #ffffff;
  stroke-width: 1.6;
}
.lp-opt-label {
  font-size: 11px;
  fill: #6d28d9;
  font-weight: 600;
  font-family: var(--hy-mono);
}
.lp-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.lp-ax {
  font-size: 11px;
  fill: var(--hy-muted);
  font-style: italic;
}
.lp-badge {
  display: inline-block;
  font-size: 13px;
  font-weight: 600;
  padding: 4px 12px;
  border-radius: 8px;
  margin: 0 0 8px;
  border: 1px solid var(--hy-border);
}
.lp-badge--ok {
  color: #047857;
  border-color: #059669;
  background: rgba(5, 150, 105, 0.08);
}
.lp-badge--warn {
  color: #b45309;
  border-color: #d97706;
  background: rgba(217, 119, 6, 0.08);
}
.lp-badge--bad {
  color: #b91c1c;
  border-color: #dc2626;
  background: rgba(220, 38, 38, 0.08);
}
.lp-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.lp-kv dt,
.lp-kv dd {
  white-space: nowrap;
}
.lp-sub {
  font-size: 13px;
  font-weight: 600;
  margin: 8px 0 4px;
}
.lp-vertices {
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
}
.lp-vertices li {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 3px 8px;
  border: 1px solid var(--hy-border);
  border-radius: 6px;
  background: var(--hy-surface-2);
}
.lp-z {
  color: var(--hy-muted);
  font-family: var(--hy-mono);
  white-space: nowrap;
}
@media (max-width: 560px) {
  .lp-layout {
    flex-direction: column;
  }
  .lp-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
