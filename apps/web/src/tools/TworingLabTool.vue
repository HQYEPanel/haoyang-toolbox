<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveTwoRing, type TwoRingInput, type TwoRingResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface TrForm {
  q: string;
  r1: string;
  r2: string;
  r3: string;
  r4: string;
  r5: string;
}

type FieldKey = keyof TrForm;
const KEYS: FieldKey[] = ["q", "r1", "r2", "r3", "r4", "r5"];

interface TrPreset {
  key: "standard" | "balanced" | "hardBridge" | "cross";
  data: TrForm;
}

const PRESETS: TrPreset[] = [
  { key: "standard", data: { q: "0.1", r1: "100", r2: "200", r3: "150", r4: "250", r5: "80" } },
  { key: "balanced", data: { q: "0.1", r1: "120", r2: "120", r3: "120", r4: "120", r5: "120" } },
  { key: "hardBridge", data: { q: "0.1", r1: "100", r2: "200", r3: "150", r4: "250", r5: "800" } },
  { key: "cross", data: { q: "0.1", r1: "80", r2: "300", r3: "260", r4: "120", r5: "40" } },
];

const form = ref<TrForm>({ ...PRESETS[0]!.data });

function applyPreset(p: TrPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => PRESETS.find((p) => KEYS.every((k) => form.value[k].trim() === p.data[k]))?.key ?? "");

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

const view = computed<{ result: TwoRingResult | null; error: string }>(() => {
  const nums = KEYS.map((k) => readNumber(form.value[k]));
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.tworing-lab.invalid") };
  const [vq, vr1, vr2, vr3, vr4, vr5] = nums as number[];
  try {
    const input: TwoRingInput = { flowM3S: vq!, r1: vr1!, r2: vr2!, r3: vr3!, r4: vr4!, r5: vr5! };
    return { result: solveTwoRing(input), error: "" };
  } catch {
    return { result: null, error: t("tools.tworing-lab.invalid") };
  }
});

const NODES = {
  a: { x: 36, y: 108 },
  b: { x: 168, y: 40 },
  c: { x: 168, y: 176 },
  d: { x: 300, y: 108 },
};

const diagram = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const f = r.flows;
  const mk = (x1: number, y1: number, x2: number, y2: number, q: number) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const sign = q >= 0 ? 1 : -1;
    const ux = ((x2 - x1) / len) * sign;
    const uy = ((y2 - y1) / len) * sign;
    const px = x1 + (x2 - x1) * 0.58;
    const py = y1 + (y2 - y1) * 0.58;
    const tipX = px + ux * 8;
    const tipY = py + uy * 8;
    const bx = px - ux * 4;
    const by = py - uy * 4;
    const nx = -uy * 4;
    const ny = ux * 4;
    return {
      line: { x1, y1, x2, y2 },
      arrow: `${tipX.toFixed(1)},${tipY.toFixed(1)} ${(bx + nx).toFixed(1)},${(by + ny).toFixed(1)} ${(bx - nx).toFixed(1)},${(by - ny).toFixed(1)}`,
    };
  };
  const edges = [
    { key: "1", ...mk(NODES.a.x, NODES.a.y, NODES.b.x, NODES.b.y, f.q1), lx: 88, ly: 52 },
    { key: "2", ...mk(NODES.a.x, NODES.a.y, NODES.c.x, NODES.c.y, f.q2), lx: 88, ly: 178 },
    { key: "3", ...mk(NODES.b.x, NODES.b.y, NODES.d.x, NODES.d.y, f.q3), lx: 236, ly: 52 },
    { key: "4", ...mk(NODES.c.x, NODES.c.y, NODES.d.x, NODES.d.y, f.q4), lx: 236, ly: 178 },
    { key: "5", ...mk(NODES.b.x, NODES.b.y, NODES.c.x, NODES.c.y, f.q5), lx: 188, ly: 112 },
  ];
  return { edges, nodes: NODES };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.tworing-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`tr-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.tworing-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.tworing-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tr-q">{{ t("tools.tworing-lab.fields.q") }}</label>
          <input id="tr-q" v-model="form.q" class="hy-input tr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div v-for="k in ['r1', 'r2', 'r3', 'r4', 'r5']" :key="k" class="hy-field hy-field--plain">
          <label :for="`tr-${k}`">{{ k }}</label>
          <input :id="`tr-${k}`" v-model="form[k as FieldKey]" class="hy-input tr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="tr-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && diagram">
        <div class="tr-layout">
          <div class="tr-main">
            <span class="tr-sub">{{ t("tools.tworing-lab.labels.chartNet") }}</span>
            <svg id="tr-svg-net" class="tr-svg" viewBox="0 0 340 216" role="img" :aria-label="t('tools.tworing-lab.labels.chartNet')">
              <line
                v-for="e in diagram.edges"
                :key="`ln${e.key}`"
                :x1="e.line.x1"
                :y1="e.line.y1"
                :x2="e.line.x2"
                :y2="e.line.y2"
                class="tr-pipe"
              />
              <polygon v-for="e in diagram.edges" :key="`ar${e.key}`" :points="e.arrow" class="tr-arrow" />
              <text v-for="e in diagram.edges" :key="`lb${e.key}`" :x="e.lx" :y="e.ly" class="tr-label" text-anchor="middle">p{{ e.key }}</text>
              <g v-for="(n, name) in diagram.nodes" :key="name">
                <circle :cx="n.x" :cy="n.y" r="6" class="tr-node" />
                <text :x="n.x" :y="n.y - 11" class="tr-node-label" text-anchor="middle">{{ name.toUpperCase() }}</text>
              </g>
              <line x1="8" y1="108" x2="26" y2="108" class="tr-flow" />
              <polygon points="32,108 24,104 24,112" class="tr-arrow" />
              <text x="14" y="126" class="tr-label" text-anchor="middle">Q</text>
              <line x1="310" y1="108" x2="328" y2="108" class="tr-flow" />
              <polygon points="334,108 326,104 326,112" class="tr-arrow" />
              <text x="322" y="126" class="tr-label" text-anchor="middle">Q</text>
              <text x="170" y="206" class="tr-ax" text-anchor="middle">{{ t("tools.tworing-lab.labels.chartNote") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.tworing-lab.notes.method") }}</p>
          </div>

          <div class="tr-side">
            <h3 class="tr-sub">{{ t("tools.tworing-lab.labels.groupFlows") }}</h3>
            <dl class="hy-kv tr-kv">
              <dt>q1</dt>
              <dd><span id="tr-q1" class="hy-code">{{ fmt(view.result.flows.q1, 5) }} m³/s</span></dd>
              <dt>q2</dt>
              <dd><span id="tr-q2" class="hy-code">{{ fmt(view.result.flows.q2, 5) }} m³/s</span></dd>
              <dt>q3</dt>
              <dd><span id="tr-q3" class="hy-code">{{ fmt(view.result.flows.q3, 5) }} m³/s</span></dd>
              <dt>q4</dt>
              <dd><span id="tr-q4" class="hy-code">{{ fmt(view.result.flows.q4, 5) }} m³/s</span></dd>
              <dt>q5</dt>
              <dd><span id="tr-q5" class="hy-code">{{ fmt(view.result.flows.q5, 5) }} m³/s</span></dd>
            </dl>
            <h3 class="tr-sub">{{ t("tools.tworing-lab.labels.groupHead") }}</h3>
            <dl class="hy-kv tr-kv">
              <dt>{{ t("tools.tworing-lab.labels.totalHead") }}</dt>
              <dd><span id="tr-total" class="hy-code">{{ fmt(view.result.totalHeadLossM, 4) }} m</span></dd>
              <dt>{{ t("tools.tworing-lab.labels.headA") }}</dt>
              <dd><span id="tr-ha" class="hy-code">{{ fmt(view.result.nodeHeads.a, 4) }} m</span></dd>
              <dt>{{ t("tools.tworing-lab.labels.headB") }}</dt>
              <dd><span id="tr-hb" class="hy-code">{{ fmt(view.result.nodeHeads.b, 4) }} m</span></dd>
              <dt>{{ t("tools.tworing-lab.labels.headC") }}</dt>
              <dd><span id="tr-hc" class="hy-code">{{ fmt(view.result.nodeHeads.c, 4) }} m</span></dd>
            </dl>
            <h3 class="tr-sub">{{ t("tools.tworing-lab.labels.groupSolve") }}</h3>
            <dl class="hy-kv tr-kv">
              <dt>{{ t("tools.tworing-lab.labels.iterations") }}</dt>
              <dd><span id="tr-it" class="hy-code">{{ view.result.iterations }}</span></dd>
              <dt>{{ t("tools.tworing-lab.labels.initClosure") }}</dt>
              <dd><span id="tr-init" class="hy-code">{{ fmt(view.result.initialClosure.c1, 4) }}</span></dd>
              <dt>{{ t("tools.tworing-lab.labels.finalClosure") }}</dt>
              <dd><span id="tr-final" class="hy-code">{{ fmt(view.result.finalClosure.c1, 8) }}</span></dd>
              <dt>{{ t("tools.tworing-lab.labels.converged") }}</dt>
              <dd>
                <span id="tr-conv" class="hy-code" :class="view.result.converged ? 'tr-ok' : 'tr-bad'">{{ t(view.result.converged ? "tools.tworing-lab.labels.yes" : "tools.tworing-lab.labels.no") }}</span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.tworing-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.tr-mono {
  font-family: var(--hy-mono);
}
.tr-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.tr-main {
  flex: 1 1 380px;
  min-width: 270px;
}
.tr-side {
  flex: 0 0 252px;
  min-width: 214px;
}
.tr-sub {
  font-size: 14px;
  font-weight: 600;
  display: block;
  margin: 10px 0 4px;
}
.tr-svg {
  width: 100%;
  max-width: 430px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.tr-pipe {
  stroke: #64748b;
  stroke-width: 5;
  stroke-linecap: round;
}
.tr-flow {
  stroke: #0f766e;
  stroke-width: 4;
  stroke-linecap: round;
}
.tr-arrow {
  fill: #f97316;
}
.tr-node {
  fill: #ffffff;
  stroke: #334155;
  stroke-width: 2;
}
.tr-node-label {
  font-size: 10px;
  font-weight: 600;
  fill: #334155;
}
.tr-label {
  font-size: 11px;
  fill: #334155;
  font-family: var(--hy-mono);
}
.tr-ax {
  font-size: 10px;
  fill: var(--hy-muted);
}
.tr-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.tr-kv dt {
  font-size: 12.5px;
}
.tr-kv dd {
  font-size: 13px;
}
.tr-kv dt,
.tr-kv dd {
  white-space: nowrap;
}
.tr-ok {
  color: #047857;
}
.tr-bad {
  color: #b91c1c;
}
</style>
