<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveAnova, type AnovaInput, type AnovaResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface AnPreset {
  key: "process" | "similar" | "outlier" | "skewed";
  groups: string;
}

const PRESETS: AnPreset[] = [
  { key: "process", groups: "82, 85, 79, 84, 88\n75, 78, 72, 77, 74\n90, 93, 88, 91, 95" },
  { key: "similar", groups: "80, 84, 78, 82, 81\n79, 82, 85, 77, 83\n83, 80, 81, 86, 79" },
  { key: "outlier", groups: "50, 52, 49, 51, 48\n60, 62, 58, 61, 59\n70, 72, 68, 71, 95" },
  {
    key: "skewed",
    groups: "12, 15, 14, 13, 16, 14, 15, 13\n20, 22, 18, 21, 19, 23, 17, 20\n30, 35, 28, 33, 31, 90, 29, 32",
  },
];

const ALPHAS = ["0.01", "0.05", "0.10", "0.20"];

const groupsText = ref(PRESETS[0]!.groups);
const alphaInput = ref("0.05");

function applyPreset(p: AnPreset): void {
  groupsText.value = p.groups;
}

const activePreset = computed(() => {
  const match = PRESETS.find((p) => p.groups === groupsText.value.trim());
  return match?.key ?? "";
});

function parseNumbers(text: string): number[] | null {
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

function parseGroups(text: string): number[][] | null {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return [];
  const groups: number[][] = [];
  for (const line of lines) {
    const nums = parseNumbers(line);
    if (nums === null) return null;
    groups.push(nums);
  }
  return groups;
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

const view = computed<{ result: AnovaResult | null; error: string }>(() => {
  const groups = parseGroups(groupsText.value);
  const alpha = Number(alphaInput.value.trim());
  if (groups === null || !Number.isFinite(alpha)) return { result: null, error: t("tools.anova-lab.invalid") };
  try {
    const input: AnovaInput = { groups, alpha };
    return { result: solveAnova(input), error: "" };
  } catch {
    return { result: null, error: t("tools.anova-lab.invalid") };
  }
});

const STRIP = { W: 540, H: 286, left: 54, right: 18, top: 18, bottom: 42 };

const stripPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = STRIP.W - STRIP.left - STRIP.right;
  const plotH = STRIP.H - STRIP.top - STRIP.bottom;
  const span = r.yMax - r.yMin;
  const pad = span > 0 ? span * 0.1 : Math.max(1, Math.abs(r.yMax) * 0.1);
  const yLo = r.yMin - pad;
  const yHi = r.yMax + pad;
  const groupW = plotW / r.k;
  const xOf = (g: number): number => STRIP.left + groupW * (g + 0.5);
  const yOf = (v: number): number => STRIP.top + ((yHi - v) / (yHi - yLo)) * plotH;
  const groups = r.groups.map((g) => ({
    index: g.index,
    cx: xOf(g.index),
    x1: xOf(g.index) - groupW * 0.26,
    x2: xOf(g.index) + groupW * 0.26,
    minY: yOf(g.min),
    maxY: yOf(g.max),
    meanY: yOf(g.mean),
  }));
  const dots = r.strip.map((s, i) => ({
    id: `an-dot-${i}`,
    cx: xOf(s.group) + s.jitter * groupW,
    cy: yOf(s.value),
  }));
  return {
    groups,
    dots,
    grandY: yOf(r.grandMean),
    xTicks: r.groups.map((g) => ({ label: `G${g.index + 1}`, x: xOf(g.index) })),
    yTicks: niceTicks(yLo, yHi, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.anova-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`an-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.anova-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.anova-lab.hint") }}</p>

      <div class="an-input-row">
        <div class="hy-field hy-field--plain an-groups">
          <label for="an-groups">{{ t("tools.anova-lab.fields.groups") }}</label>
          <textarea id="an-groups" v-model="groupsText" class="hy-textarea" rows="4" spellcheck="false" :placeholder="t('tools.anova-lab.placeholders.groups')" />
        </div>
        <div class="an-alpha-box">
          <label class="an-alpha-label" for="an-alpha">{{ t("tools.anova-lab.fields.alpha") }}</label>
          <select id="an-alpha" v-model="alphaInput" class="hy-input an-alpha">
            <option v-for="a in ALPHAS" :key="a" :value="a">{{ a }}</option>
          </select>
        </div>
      </div>

      <p v-if="view.error" id="an-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && stripPlot">
        <div class="an-layout">
          <div class="an-main">
            <div class="an-chart-head">
              <span class="an-sub">{{ t("tools.anova-lab.labels.chartStrip") }}</span>
              <span class="an-legend">
                <span><i class="an-dot-legend" />{{ t("tools.anova-lab.labels.legendPoints") }}</span>
                <span><i class="an-swatch an-swatch--mean" />{{ t("tools.anova-lab.labels.legendMean") }}</span>
                <span><i class="an-swatch an-swatch--grand" />{{ t("tools.anova-lab.labels.legendGrand") }}</span>
              </span>
            </div>
            <svg id="an-svg-strip" class="an-svg" :viewBox="`0 0 ${STRIP.W} ${STRIP.H}`" role="img" :aria-label="t('tools.anova-lab.labels.chartStrip')">
              <line v-for="(tick, i) in stripPlot.yTicks" :key="`y${i}`" :x1="STRIP.left" :y1="tick.y" :x2="STRIP.W - STRIP.right" :y2="tick.y" class="an-grid" />
              <line :x1="STRIP.left" :y1="stripPlot.grandY" :x2="STRIP.W - STRIP.right" :y2="stripPlot.grandY" class="an-grand" />
              <template v-for="g in stripPlot.groups" :key="g.index">
                <line :x1="g.cx" :y1="g.minY" :x2="g.cx" :y2="g.maxY" class="an-range" />
                <line :x1="g.x1" :y1="g.meanY" :x2="g.x2" :y2="g.meanY" class="an-mean" />
              </template>
              <circle v-for="d in stripPlot.dots" :id="d.id" :key="d.id" :cx="d.cx" :cy="d.cy" r="3.2" class="an-dot" />
              <text v-for="tick in stripPlot.xTicks" :key="tick.label" :x="tick.x" :y="STRIP.H - 22" class="an-tick" text-anchor="middle">{{ tick.label }}</text>
              <text v-for="(tick, i) in stripPlot.yTicks" :key="`yl${i}`" :x="STRIP.left - 8" :y="tick.y + 4" class="an-tick" text-anchor="end">{{ fmt(tick.v, tick.v < 10 ? 1 : 0) }}</text>
              <text :x="STRIP.left + stripPlot.plotW / 2" :y="STRIP.H - 5" class="an-ax" text-anchor="middle">{{ t("tools.anova-lab.labels.axisGroup") }}</text>
              <text :x="14" :y="STRIP.top + stripPlot.plotH / 2" class="an-ax" text-anchor="middle" :transform="`rotate(-90 14 ${STRIP.top + stripPlot.plotH / 2})`">{{ t("tools.anova-lab.labels.axisValue") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.anova-lab.notes.chart") }}</p>

            <h3 class="an-sub">{{ t("tools.anova-lab.labels.groupTable") }}</h3>
            <div class="an-table-wrap">
              <table class="an-table">
                <thead>
                  <tr>
                    <th>{{ t("tools.anova-lab.labels.colGroup") }}</th>
                    <th>{{ t("tools.anova-lab.labels.colN") }}</th>
                    <th>{{ t("tools.anova-lab.labels.colMean") }}</th>
                    <th>{{ t("tools.anova-lab.labels.colSd") }}</th>
                    <th>{{ t("tools.anova-lab.labels.colMedian") }}</th>
                    <th>{{ t("tools.anova-lab.labels.colRank") }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="g in view.result.groups" :key="g.index">
                    <td>G{{ g.index + 1 }}</td>
                    <td><span :id="`an-n-${g.index}`">{{ g.n }}</span></td>
                    <td><span :id="`an-mean-${g.index}`">{{ fmt(g.mean, 3) }}</span></td>
                    <td><span :id="`an-sd-${g.index}`">{{ fmt(g.sd, 3) }}</span></td>
                    <td><span :id="`an-med-${g.index}`">{{ fmt(g.median, 2) }}</span></td>
                    <td><span :id="`an-rm-${g.index}`">{{ fmt(g.rankMean, 3) }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="hy-note">{{ t("tools.anova-lab.notes.readout") }}</p>
          </div>

          <div class="an-side">
            <h3 class="an-sub">{{ t("tools.anova-lab.labels.groupAnova") }}</h3>
            <dl class="hy-kv an-kv">
              <dt>{{ t("tools.anova-lab.labels.totalN") }}</dt>
              <dd><span id="an-n" class="hy-code">{{ view.result.totalN }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.grandMean") }}</dt>
              <dd><span id="an-grand" class="hy-code">{{ fmt(view.result.grandMean, 3) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.ssBetween") }}</dt>
              <dd><span id="an-ssb" class="hy-code">{{ fmt(view.result.ssBetween, 3) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.ssWithin") }}</dt>
              <dd><span id="an-ssw" class="hy-code">{{ fmt(view.result.ssWithin, 3) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.ssTotal") }}</dt>
              <dd><span id="an-sst" class="hy-code">{{ fmt(view.result.ssTotal, 3) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.dfBetween") }}</dt>
              <dd><span id="an-dfb" class="hy-code">{{ view.result.dfBetween }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.dfWithin") }}</dt>
              <dd><span id="an-dfw" class="hy-code">{{ view.result.dfWithin }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.msBetween") }}</dt>
              <dd><span id="an-msb" class="hy-code">{{ fmt(view.result.msBetween, 3) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.msWithin") }}</dt>
              <dd><span id="an-msw" class="hy-code">{{ fmt(view.result.msWithin, 3) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.fStat") }}</dt>
              <dd><span id="an-f" class="hy-code">{{ Number.isFinite(view.result.fStat) ? fmt(view.result.fStat, 3) : "∞" }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.fP") }}</dt>
              <dd><span id="an-fp" class="hy-code">{{ fmtP(view.result.fP) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.eta2") }}</dt>
              <dd><span id="an-eta" class="hy-code">{{ fmt(view.result.eta2, 4) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.decision") }}</dt>
              <dd>
                <span id="an-decision" class="hy-code" :class="view.result.anovaReject ? 'an-reject' : 'an-retain'">
                  {{ t(view.result.anovaReject ? "tools.anova-lab.labels.reject" : "tools.anova-lab.labels.retain") }}
                </span>
              </dd>
            </dl>
            <h3 class="an-sub">{{ t("tools.anova-lab.labels.groupKw") }}</h3>
            <dl class="hy-kv an-kv">
              <dt>{{ t("tools.anova-lab.labels.kwH") }}</dt>
              <dd><span id="an-h" class="hy-code">{{ fmt(view.result.kwH, 4) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.kwTie") }}</dt>
              <dd><span id="an-tie" class="hy-code">{{ fmt(view.result.kwTieCorrection, 5) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.kwHc") }}</dt>
              <dd><span id="an-hc" class="hy-code">{{ fmt(view.result.kwHCorrected, 4) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.kwDf") }}</dt>
              <dd><span id="an-kwdf" class="hy-code">{{ view.result.kwDf }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.kwP") }}</dt>
              <dd><span id="an-kp" class="hy-code">{{ fmtP(view.result.kwP) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.epsilon2") }}</dt>
              <dd><span id="an-eps" class="hy-code">{{ fmt(view.result.epsilon2, 4) }}</span></dd>
              <dt>{{ t("tools.anova-lab.labels.kwDecision") }}</dt>
              <dd>
                <span id="an-kw-decision" class="hy-code" :class="view.result.kwReject ? 'an-reject' : 'an-retain'">
                  {{ t(view.result.kwReject ? "tools.anova-lab.labels.reject" : "tools.anova-lab.labels.retain") }}
                </span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.anova-lab.notes.anova") }}</p>
            <p class="hy-note">{{ t("tools.anova-lab.notes.kw") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.an-input-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 16px;
  align-items: flex-start;
}
.an-groups {
  flex: 1 1 420px;
}
.an-groups textarea {
  width: 100%;
  min-height: 88px;
  resize: vertical;
}
.an-alpha-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 110px;
}
.an-alpha-label {
  font-size: 12.5px;
  color: var(--hy-muted);
}
.an-alpha {
  width: 100px;
  font-family: var(--hy-mono);
}
.an-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.an-main {
  flex: 1 1 440px;
  min-width: 280px;
}
.an-side {
  flex: 0 0 244px;
  min-width: 216px;
}
.an-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.an-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.an-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.an-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.an-grand {
  stroke: #dc2626;
  stroke-width: 1.3;
  stroke-dasharray: 6 4;
}
.an-range {
  stroke: var(--hy-border);
  stroke-width: 3;
  stroke-linecap: round;
}
.an-mean {
  stroke: #059669;
  stroke-width: 3;
  stroke-linecap: round;
}
.an-dot {
  fill: #2563eb;
  stroke: #fff;
  stroke-width: 0.8;
}
.an-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.an-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.an-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.an-dot-legend {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: #2563eb;
  vertical-align: middle;
}
.an-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.an-swatch--mean {
  background: #059669;
}
.an-swatch--grand {
  background: repeating-linear-gradient(90deg, #dc2626 0 4px, transparent 4px 7px);
}
.an-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
.an-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.an-table th,
.an-table td {
  padding: 5px 8px;
  text-align: right;
  border-bottom: 1px solid var(--hy-border);
  white-space: nowrap;
}
.an-table th:first-child,
.an-table td:first-child {
  text-align: left;
}
.an-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
}
.an-table tbody td:nth-child(n + 2) {
  font-family: var(--hy-mono);
}
.an-table tr:last-child td {
  border-bottom: 0;
}
.an-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.an-kv dt {
  font-size: 12.5px;
}
.an-kv dd {
  font-size: 13px;
}
.an-kv dt,
.an-kv dd {
  white-space: nowrap;
}
.an-reject {
  color: #b91c1c;
}
.an-retain {
  color: #047857;
}
</style>
