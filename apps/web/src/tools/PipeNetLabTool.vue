<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import { solvePipeNet, type PipeNetInput, type PipeNetResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface PnForm {
  r1: string;
  r2: string;
  r3: string;
  r4: string;
  qs: string;
}

const PRESETS: { key: string; form: PnForm }[] = [
  { key: "standard", form: { r1: "100", r2: "200", r3: "150", r4: "250", qs: "0.1" } },
  { key: "balanced", form: { r1: "120", r2: "120", r3: "120", r4: "120", qs: "0.1" } },
  { key: "bottleneck", form: { r1: "50", r2: "800", r3: "150", r4: "150", qs: "0.08" } },
  { key: "small", form: { r1: "200", r2: "100", r3: "300", r4: "250", qs: "0.04" } },
];

const form = reactive<PnForm>({ ...PRESETS[0]!.form });
const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof PnForm)[];

function applyPreset(p: { form: PnForm }): void {
  Object.assign(form, p.form);
}

const activePreset = computed(() => PRESETS.find((p) => FORM_KEYS.every((k) => p.form[k] === form[k]))?.key ?? "");

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 4): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ result: PipeNetResult | null; error: string }>(() => {
  const r1 = readNumber(form.r1);
  const r2 = readNumber(form.r2);
  const r3 = readNumber(form.r3);
  const r4 = readNumber(form.r4);
  const qs = readNumber(form.qs);
  if ([r1, r2, r3, r4, qs].some((v) => v === null)) return { result: null, error: t("tools.pipe-net-lab.invalid") };
  try {
    const input: PipeNetInput = { r1: r1!, r2: r2!, r3: r3!, r4: r4!, flowM3S: qs! };
    return { result: solvePipeNet(input), error: "" };
  } catch {
    return { result: null, error: t("tools.pipe-net-lab.invalid") };
  }
});

const NET = { W: 520, H: 340 };
const NODES = [
  { x: 96, y: 74, label: 1 },
  { x: 424, y: 74, label: 2 },
  { x: 424, y: 266, label: 3 },
  { x: 96, y: 266, label: 4 },
];
const LABEL_OFFSETS: [number, number][] = [
  [0, -20],
  [46, 4],
  [0, 34],
  [-46, 4],
];

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const maxAbs = Math.max(...r.absFlows, 1e-9);
  const pipes = r.flows.map((q, i) => {
    const a = NODES[i]!;
    const b = NODES[(i + 1) % 4]!;
    const width = 2 + 8 * (Math.abs(q) / maxAbs);
    const dir = q >= 0 ? 1 : -1;
    const dx = (b.x - a.x) * dir;
    const dy = (b.y - a.y) * dir;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const tipX = mx + ux * 10;
    const tipY = my + uy * 10;
    const bx = mx - ux * 8;
    const by = my - uy * 8;
    const nx = -uy;
    const ny = ux;
    const p1 = `${tipX.toFixed(1)},${tipY.toFixed(1)}`;
    const p2 = `${(bx + nx * 6).toFixed(1)},${(by + ny * 6).toFixed(1)}`;
    const p3 = `${(bx - nx * 6).toFixed(1)},${(by - ny * 6).toFixed(1)}`;
    const [ox, oy] = LABEL_OFFSETS[i]!;
    return {
      index: i + 1,
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      width,
      arrow: `${p1} ${p2} ${p3}`,
      labelX: mx + ox,
      labelY: my + oy,
      q,
    };
  });
  return { pipes, nodes: NODES };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pipe-net-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pn-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.pipe-net-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pipe-net-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pn-r1">{{ t("tools.pipe-net-lab.fields.r1") }}</label>
          <input id="pn-r1" v-model="form.r1" class="hy-input pn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pn-r2">{{ t("tools.pipe-net-lab.fields.r2") }}</label>
          <input id="pn-r2" v-model="form.r2" class="hy-input pn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pn-r3">{{ t("tools.pipe-net-lab.fields.r3") }}</label>
          <input id="pn-r3" v-model="form.r3" class="hy-input pn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pn-r4">{{ t("tools.pipe-net-lab.fields.r4") }}</label>
          <input id="pn-r4" v-model="form.r4" class="hy-input pn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pn-qs">{{ t("tools.pipe-net-lab.fields.flow") }}</label>
          <input id="pn-qs" v-model="form.qs" class="hy-input pn-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="pn-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="pn-layout">
          <div class="pn-main">
            <div class="pn-chart-head">
              <span class="pn-sub">{{ t("tools.pipe-net-lab.labels.chartNet") }}</span>
              <span class="pn-legend">
                <span><i class="pn-arrow-icon" />{{ t("tools.pipe-net-lab.labels.legendArrow") }}</span>
                <span><i class="pn-node-icon" />{{ t("tools.pipe-net-lab.labels.legendNode") }}</span>
              </span>
            </div>
            <svg id="pn-svg-net" class="pn-svg" :viewBox="`0 0 ${NET.W} ${NET.H}`" role="img" :aria-label="t('tools.pipe-net-lab.labels.chartNet')">
              <line v-for="p in plot.pipes" :key="`pl${p.index}`" :x1="p.x1" :y1="p.y1" :x2="p.x2" :y2="p.y2" class="pn-pipe" :stroke-width="p.width" />
              <polygon v-for="p in plot.pipes" :key="`pa${p.index}`" :points="p.arrow" class="pn-arrow" />
              <text v-for="p in plot.pipes" :key="`pq${p.index}`" :x="p.labelX" :y="p.labelY" class="pn-q" text-anchor="middle">Q{{ p.index }}={{ fmt(p.q, 4) }}</text>
              <g v-for="node in plot.nodes" :key="`nd${node.label}`">
                <circle :cx="node.x" :cy="node.y" r="14" class="pn-node" />
                <text :x="node.x" :y="node.y + 4" class="pn-node-text" text-anchor="middle">{{ node.label }}</text>
              </g>
              <text :x="plot.nodes[0]!.x - 20" :y="plot.nodes[0]!.y - 22" class="pn-badge" text-anchor="middle">{{ t("tools.pipe-net-lab.labels.source") }}</text>
              <text :x="plot.nodes[2]!.x + 24" :y="plot.nodes[2]!.y + 34" class="pn-badge pn-badge--sink" text-anchor="middle">{{ t("tools.pipe-net-lab.labels.sink") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.pipe-net-lab.notes.chart") }}</p>
          </div>

          <div class="pn-side">
            <h3 class="pn-sub">{{ t("tools.pipe-net-lab.labels.groupFlows") }}</h3>
            <dl class="hy-kv pn-kv">
              <dt>Q1（1→2）</dt>
              <dd><span id="pn-q1" class="hy-code">{{ fmt(view.result.flows[0]!, 4) }} m³/s</span></dd>
              <dt>Q2（2→3）</dt>
              <dd><span id="pn-q2" class="hy-code">{{ fmt(view.result.flows[1]!, 4) }} m³/s</span></dd>
              <dt>Q3（3→4）</dt>
              <dd><span id="pn-q3" class="hy-code">{{ fmt(view.result.flows[2]!, 4) }} m³/s</span></dd>
              <dt>Q4（4→1）</dt>
              <dd><span id="pn-q4" class="hy-code">{{ fmt(view.result.flows[3]!, 4) }} m³/s</span></dd>
            </dl>
            <h3 class="pn-sub">{{ t("tools.pipe-net-lab.labels.groupHeads") }}</h3>
            <dl class="hy-kv pn-kv">
              <dt>h1</dt>
              <dd><span id="pn-h1" class="hy-code">{{ fmt(view.result.absHeadLosses[0]!, 3) }} m</span></dd>
              <dt>h2</dt>
              <dd><span id="pn-h2" class="hy-code">{{ fmt(view.result.absHeadLosses[1]!, 3) }} m</span></dd>
              <dt>h3</dt>
              <dd><span id="pn-h3" class="hy-code">{{ fmt(view.result.absHeadLosses[2]!, 3) }} m</span></dd>
              <dt>h4</dt>
              <dd><span id="pn-h4" class="hy-code">{{ fmt(view.result.absHeadLosses[3]!, 3) }} m</span></dd>
              <dt>{{ t("tools.pipe-net-lab.labels.totalHead") }}</dt>
              <dd><span id="pn-total" class="hy-code">{{ fmt(view.result.totalHeadLossM, 4) }} m</span></dd>
            </dl>
            <h3 class="pn-sub">{{ t("tools.pipe-net-lab.labels.groupSolver") }}</h3>
            <dl class="hy-kv pn-kv">
              <dt>{{ t("tools.pipe-net-lab.labels.iterations") }}</dt>
              <dd><span id="pn-it" class="hy-code">{{ view.result.iterations }}</span></dd>
              <dt>{{ t("tools.pipe-net-lab.labels.initialClosure") }}</dt>
              <dd><span id="pn-init" class="hy-code">{{ fmt(view.result.initialClosure, 4) }} m</span></dd>
              <dt>{{ t("tools.pipe-net-lab.labels.finalClosure") }}</dt>
              <dd><span id="pn-final" class="hy-code">{{ fmt(view.result.finalClosure, 6) }} m</span></dd>
              <dt>{{ t("tools.pipe-net-lab.labels.converged") }}</dt>
              <dd>
                <span id="pn-conv" class="hy-code" :class="view.result.converged ? 'pn-ok' : 'pn-bad'">{{ t(view.result.converged ? "tools.pipe-net-lab.labels.yes" : "tools.pipe-net-lab.labels.no") }}</span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.pipe-net-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pn-mono {
  font-family: var(--hy-mono);
}
.pn-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.pn-main {
  flex: 1 1 420px;
  min-width: 270px;
}
.pn-side {
  flex: 0 0 246px;
  min-width: 214px;
}
.pn-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.pn-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.pn-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.pn-pipe {
  stroke: #60a5fa;
  stroke-linecap: round;
}
.pn-arrow {
  fill: #1d4ed8;
}
.pn-q {
  font-size: 11px;
  fill: #1e3a8a;
  font-family: var(--hy-mono);
}
.pn-node {
  fill: #ffffff;
  stroke: #1d4ed8;
  stroke-width: 2.4;
}
.pn-node-text {
  font-size: 13px;
  font-weight: 700;
  fill: #1e3a8a;
}
.pn-badge {
  font-size: 11px;
  font-weight: 600;
  fill: #047857;
}
.pn-badge--sink {
  fill: #b91c1c;
}
.pn-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.pn-arrow-icon {
  display: inline-block;
  width: 0;
  height: 0;
  border-left: 7px solid #1d4ed8;
  border-top: 5px solid transparent;
  border-bottom: 5px solid transparent;
  margin-right: 4px;
  vertical-align: middle;
}
.pn-node-icon {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid #1d4ed8;
  background: #fff;
  box-sizing: border-box;
  margin-right: 4px;
  vertical-align: middle;
}
.pn-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.pn-kv dt {
  font-size: 12.5px;
}
.pn-kv dd {
  font-size: 13px;
}
.pn-kv dt,
.pn-kv dd {
  white-space: nowrap;
}
.pn-ok {
  color: #047857;
}
.pn-bad {
  color: #b91c1c;
}
</style>
