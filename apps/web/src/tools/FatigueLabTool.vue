<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveFatigue, type FatigueInput, type FatigueResult } from "@haoyang/science-tools";

const { t } = useI18n();

const sRefInput = ref("180");
const slopeInput = ref("-0.085");
const enduranceInput = ref("100");

interface BlockRow {
  stress: string;
  count: string;
}

const blocks = ref<BlockRow[]>([]);

interface FtPreset {
  key: "steel" | "overload" | "aluminum" | "welded";
  sRef: string;
  slope: string;
  endurance: string;
  blocks: { stress: string; count: string }[];
}

const PRESETS: FtPreset[] = [
  {
    key: "steel",
    sRef: "180",
    slope: "-0.085",
    endurance: "100",
    blocks: [
      { stress: "220", count: "20000" },
      { stress: "150", count: "50000" },
      { stress: "90", count: "100000" },
    ],
  },
  {
    key: "overload",
    sRef: "180",
    slope: "-0.085",
    endurance: "100",
    blocks: [
      { stress: "280", count: "50000" },
      { stress: "200", count: "80000" },
      { stress: "150", count: "100000" },
    ],
  },
  {
    key: "aluminum",
    sRef: "150",
    slope: "-0.11",
    endurance: "0",
    blocks: [
      { stress: "120", count: "100000" },
      { stress: "90", count: "500000" },
    ],
  },
  {
    key: "welded",
    sRef: "90",
    slope: "-0.13",
    endurance: "0",
    blocks: [
      { stress: "110", count: "200000" },
      { stress: "70", count: "300000" },
    ],
  },
];

function applyPreset(preset: FtPreset): void {
  sRefInput.value = preset.sRef;
  slopeInput.value = preset.slope;
  enduranceInput.value = preset.endurance;
  blocks.value = preset.blocks.map((b) => ({ stress: b.stress, count: b.count }));
}

applyPreset(PRESETS[0]!);

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.sRef === sRefInput.value.trim() &&
      p.slope === slopeInput.value.trim() &&
      p.endurance === enduranceInput.value.trim() &&
      p.blocks.length === blocks.value.length &&
      p.blocks.every((b, i) => b.stress === blocks.value[i]?.stress.trim() && b.count === blocks.value[i]?.count.trim()),
  );
  return match?.key ?? "";
});

function addBlock(): void {
  if (blocks.value.length >= 6) return;
  blocks.value.push({ stress: "120", count: "10000" });
}

function removeBlock(index: number): void {
  if (blocks.value.length <= 1) return;
  blocks.value = blocks.value.filter((_, i) => i !== index);
}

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

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };

function sup(exp: number): string {
  return `10${String(exp)
    .split("")
    .map((ch) => SUP[ch] ?? ch)
    .join("")}`;
}

interface FtView {
  error: string;
  result: FatigueResult | null;
}

const view = computed<FtView>(() => {
  const sRef = readNumber(sRefInput.value);
  const slope = readNumber(slopeInput.value);
  const endurance = readNumber(enduranceInput.value);
  if (sRef === null || slope === null || endurance === null) {
    return { error: t("tools.fatigue-lab.invalid"), result: null };
  }
  const rows: FatigueInput["blocks"] = [];
  for (const row of blocks.value) {
    const stressAmp = readNumber(row.stress);
    const count = readNumber(row.count);
    if (stressAmp === null || count === null) {
      return { error: t("tools.fatigue-lab.invalid"), result: null };
    }
    rows.push({ stressAmp, count });
  }
  try {
    return { error: "", result: solveFatigue({ sRef, slope, endurance, blocks: rows }) };
  } catch {
    return { error: t("tools.fatigue-lab.invalid"), result: null };
  }
});

const CH = { W: 560, H: 296, left: 56, right: 20, top: 18, bottom: 42 };
const LOG_MIN = 3;
const LOG_MAX = 9;

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  let yMax = Math.max(r.endurance, r.snCurve[0]?.stress ?? 0);
  for (const b of r.blocks) yMax = Math.max(yMax, b.stressAmp);
  yMax *= 1.08;
  if (!(yMax > 0)) yMax = 1;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  const xOf = (logN: number): number => CH.left + ((logN - LOG_MIN) / (LOG_MAX - LOG_MIN)) * plotW;
  const yOf = (stress: number): number => CH.top + (1 - stress / yMax) * plotH;
  const curvePts = r.snCurve.filter((pt) => r.endurance <= 0 || pt.stress >= r.endurance * (1 - 1e-9));
  const path = curvePts
    .map((pt, i) => `${i === 0 ? "M" : "L"}${xOf(Math.log10(pt.n)).toFixed(2)},${yOf(pt.stress).toFixed(2)}`)
    .join("");
  const markers = r.blocks
    .map((b, i) => {
      if (b.infinite) return null;
      const logN = Math.min(LOG_MAX, Math.max(LOG_MIN, Math.log10(b.life)));
      return { i, x: xOf(logN), y: yOf(b.stressAmp) };
    })
    .filter((m): m is { i: number; x: number; y: number } => m !== null);
  return {
    path,
    markers,
    enduranceY: yOf(r.endurance),
    hasEndurance: r.endurance > 0,
    xTicks: [3, 4, 5, 6, 7, 8, 9].map((exp) => ({ exp, x: xOf(exp), label: sup(exp) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.fatigue-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ft-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.fatigue-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.fatigue-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ft-sref">{{ t("tools.fatigue-lab.fields.sRef") }}</label>
          <input id="ft-sref" v-model="sRefInput" class="hy-input ft-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ft-slope">{{ t("tools.fatigue-lab.fields.slope") }}</label>
          <input id="ft-slope" v-model="slopeInput" class="hy-input ft-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ft-end">{{ t("tools.fatigue-lab.fields.endurance") }}</label>
          <input id="ft-end" v-model="enduranceInput" class="hy-input ft-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ft-error" class="hy-error" role="alert">{{ view.error }}</p>

      <div class="ft-blocks-head">
        <span class="ft-sub">{{ t("tools.fatigue-lab.labels.blocks") }}</span>
        <button id="ft-add" type="button" class="hy-chip hy-chip--btn" :disabled="blocks.length >= 6" @click="addBlock">
          {{ t("tools.fatigue-lab.labels.addBlock") }}
        </button>
      </div>
      <div class="ft-table-wrap">
        <table id="ft-blocks" class="ft-table">
          <thead>
            <tr>
              <th>{{ t("tools.fatigue-lab.labels.stressAmp") }}</th>
              <th>{{ t("tools.fatigue-lab.labels.count") }}</th>
              <th>{{ t("tools.fatigue-lab.labels.life") }}</th>
              <th>{{ t("tools.fatigue-lab.labels.damage") }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in blocks" :key="i">
              <td>
                <input :id="`ft-s-${i}`" v-model="row.stress" class="hy-input ft-cell ft-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
              </td>
              <td>
                <input :id="`ft-c-${i}`" v-model="row.count" class="hy-input ft-cell ft-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
              </td>
              <td>
                <span :id="`ft-life-${i}`" class="hy-code">{{ view.result ? (view.result.blocks[i]?.infinite ? "∞" : fmt(view.result.blocks[i]?.life ?? 0, 0)) : "—" }}</span>
              </td>
              <td>
                <span :id="`ft-dmg-${i}`" class="hy-code">{{ view.result ? fmt(view.result.blocks[i]?.damage ?? 0, 4) : "—" }}</span>
              </td>
              <td>
                <button :id="`ft-remove-${i}`" type="button" class="hy-chip hy-chip--btn" :disabled="blocks.length <= 1" @click="removeBlock(i)">
                  {{ t("tools.fatigue-lab.labels.removeBlock") }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <template v-if="view.result && plot">
        <div class="ft-layout">
          <div class="ft-main">
            <div class="ft-chart-head">
              <span class="ft-sub">{{ t("tools.fatigue-lab.labels.chart") }}</span>
              <span class="ft-legend">
                <span><i class="ft-swatch ft-swatch--curve" />{{ t("tools.fatigue-lab.labels.snCurve") }}</span>
                <span v-if="plot.hasEndurance"><i class="ft-swatch ft-swatch--end" />{{ t("tools.fatigue-lab.labels.enduranceLine") }}</span>
                <span><i class="ft-swatch ft-swatch--mark" />{{ t("tools.fatigue-lab.labels.blockPoint") }}</span>
              </span>
            </div>
            <svg id="ft-svg" class="ft-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.fatigue-lab.labels.chart')">
              <line v-for="(tick, i) in plot.yTicks" :key="`fy${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="ft-grid" />
              <line v-for="(tick, i) in plot.xTicks" :key="`fx${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="ft-grid" />
              <line v-if="plot.hasEndurance" :x1="CH.left" :y1="plot.enduranceY" :x2="CH.W - CH.right" :y2="plot.enduranceY" class="ft-endurance" />
              <path :d="plot.path" class="ft-curve" fill="none" />
              <circle v-for="m in plot.markers" :key="`fm${m.i}`" :cx="m.x" :cy="m.y" r="4.6" class="ft-mark" />
              <text v-for="(tick, i) in plot.yTicks" :key="`fyl${i}`" :x="CH.left - 7" :y="tick.y + 4" class="ft-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in plot.xTicks" :key="`fxl${i}`" :x="tick.x" :y="CH.H - 20" class="ft-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="CH.left + plot.plotW / 2" :y="CH.H - 5" class="ft-ax" text-anchor="middle">{{ t("tools.fatigue-lab.labels.axisN") }}</text>
              <text :x="13" :y="CH.top + plot.plotH / 2" class="ft-ax" text-anchor="middle" :transform="`rotate(-90 13 ${CH.top + plot.plotH / 2})`">{{ t("tools.fatigue-lab.labels.axisStress") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.fatigue-lab.notes.chart") }}</p>
          </div>

          <div class="ft-side">
            <h3 class="ft-sub">{{ t("tools.fatigue-lab.labels.readouts") }}</h3>
            <p id="ft-status" class="ft-badge" :class="view.result.failed ? 'ft-badge--bad' : 'ft-badge--ok'">
              {{ view.result.failed ? t("tools.fatigue-lab.labels.failed") : t("tools.fatigue-lab.labels.safe") }}
            </p>
            <dl class="hy-kv ft-kv">
              <dt>{{ t("tools.fatigue-lab.labels.totalDamage") }}</dt>
              <dd><span id="ft-damage" class="hy-code">{{ fmt(view.result.totalDamage, 4) }}</span></dd>
              <dt>{{ t("tools.fatigue-lab.labels.remaining") }}</dt>
              <dd><span id="ft-remain" class="hy-code">{{ fmt(view.result.remainingLife * 100, 1) }}%</span></dd>
              <dt>{{ t("tools.fatigue-lab.labels.times") }}</dt>
              <dd>
                <span id="ft-mult" class="hy-code">{{ view.result.blocksToFailure === null ? "—" : fmt(view.result.blocksToFailure, 2) }}</span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.fatigue-lab.notes.miner") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ft-mono {
  font-family: var(--hy-mono);
}
.ft-blocks-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 10px 0 4px;
}
.ft-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0;
}
.ft-table-wrap {
  overflow-x: auto;
  margin-bottom: 10px;
}
.ft-table {
  border-collapse: collapse;
  font-size: 12.5px;
}
.ft-table th {
  color: var(--hy-muted);
  font-weight: 600;
  text-align: left;
  padding: 4px 8px 4px 0;
  white-space: nowrap;
}
.ft-table td {
  padding: 3px 14px 3px 0;
  white-space: nowrap;
}
.ft-cell {
  width: 86px;
  padding: 4px 6px;
  text-align: right;
  font-size: 12.5px;
}
.ft-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ft-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.ft-side {
  flex: 0 0 230px;
  min-width: 210px;
}
.ft-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.ft-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ft-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ft-curve {
  stroke: #2563eb;
  stroke-width: 2.3;
  stroke-linejoin: round;
}
.ft-endurance {
  stroke: #dc2626;
  stroke-width: 1.3;
  stroke-dasharray: 6 4;
}
.ft-mark {
  fill: #d97706;
  stroke: var(--hy-surface);
  stroke-width: 1.2;
}
.ft-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ft-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ft-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.ft-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.ft-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.ft-swatch--curve {
  background: #2563eb;
}
.ft-swatch--end {
  background: #dc2626;
}
.ft-swatch--mark {
  background: #d97706;
}
.ft-badge {
  display: inline-block;
  font-size: 13px;
  font-weight: 600;
  padding: 4px 12px;
  border-radius: 8px;
  margin: 0 0 8px;
  border: 1px solid var(--hy-border);
}
.ft-badge--ok {
  color: #047857;
  border-color: #059669;
  background: rgba(5, 150, 105, 0.08);
}
.ft-badge--bad {
  color: #b91c1c;
  border-color: #dc2626;
  background: rgba(220, 38, 38, 0.08);
}
.ft-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.ft-kv dt,
.ft-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .ft-layout {
    flex-direction: column;
  }
  .ft-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
