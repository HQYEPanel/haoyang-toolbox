<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveMultiSource, type MultiSourceInput, type MultiSourceResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface MsForm {
  h1M: string;
  h2M: string;
  q3Lps: string;
  q4Lps: string;
  r13: string;
  r14: string;
  r23: string;
  r24: string;
  r34: string;
}

interface MsPreset {
  key: "symmetric" | "differentHeads" | "backflow" | "asymmetric";
  data: MsForm;
}

const BASE: MsForm = {
  h1M: "60",
  h2M: "60",
  q3Lps: "60",
  q4Lps: "60",
  r13: "0.01",
  r14: "0.01",
  r23: "0.01",
  r24: "0.01",
  r34: "0.02",
};

const PRESETS: MsPreset[] = [
  { key: "symmetric", data: { ...BASE } },
  { key: "differentHeads", data: { ...BASE, h1M: "65", h2M: "50" } },
  { key: "backflow", data: { h1M: "45", h2M: "75", q3Lps: "5", q4Lps: "5", r13: "0.05", r14: "0.05", r23: "0.05", r24: "0.05", r34: "0.001" } },
  { key: "asymmetric", data: { ...BASE, q3Lps: "0", q4Lps: "100" } },
];

const KEYS: (keyof MsForm)[] = ["h1M", "h2M", "q3Lps", "q4Lps", "r13", "r14", "r23", "r24", "r34"];

const form = ref<MsForm>({ ...PRESETS[0]!.data });

function applyPreset(p: MsPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return PRESETS.find((p) => KEYS.every((k) => p.data[k] === f[k]))?.key ?? "";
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

const view = computed<{ result: MultiSourceResult | null; error: string }>(() => {
  const parsed: Partial<Record<keyof MsForm, number>> = {};
  for (const key of KEYS) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.multisource-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: MultiSourceInput = {
      h1M: parsed.h1M!,
      h2M: parsed.h2M!,
      q3Lps: parsed.q3Lps!,
      q4Lps: parsed.q4Lps!,
      r13: parsed.r13!,
      r14: parsed.r14!,
      r23: parsed.r23!,
      r24: parsed.r24!,
      r34: parsed.r34!,
    };
    return { result: solveMultiSource(input), error: "" };
  } catch {
    return { result: null, error: t("tools.multisource-lab.invalid") };
  }
});

const SVG_W = 460;
const SVG_H = 300;
const NODES: Record<"1" | "2" | "3" | "4", { x: number; y: number }> = {
  "1": { x: 74, y: 74 },
  "2": { x: 74, y: 226 },
  "3": { x: 326, y: 74 },
  "4": { x: 326, y: 226 },
};
const EDGE_DEFS: Array<{ key: "13" | "14" | "23" | "24" | "34"; a: "1" | "2" | "3"; b: "3" | "4"; lx: number; ly: number }> = [
  { key: "13", a: "1", b: "3", lx: 0, ly: -16 },
  { key: "14", a: "1", b: "4", lx: -66, ly: 12 },
  { key: "23", a: "2", b: "3", lx: -66, ly: -12 },
  { key: "24", a: "2", b: "4", lx: 0, ly: 20 },
  { key: "34", a: "3", b: "4", lx: 4, ly: 0 },
];

const graph = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const flows: Record<string, number> = {
    "13": r.flows.q13,
    "14": r.flows.q14,
    "23": r.flows.q23,
    "24": r.flows.q24,
    "34": r.flows.q34,
  };
  const maxAbs = Math.max(1e-6, ...Object.values(flows).map((v) => Math.abs(v)));
  const edges = EDGE_DEFS.map((e) => {
    const a = NODES[e.a];
    const b = NODES[e.b];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const x1 = a.x + ux * 19;
    const y1 = a.y + uy * 19;
    const x2 = b.x - ux * 19;
    const y2 = b.y - uy * 19;
    const q = flows[e.key]!;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI + (q < 0 ? 180 : 0);
    const width = Math.max(1.2, Math.min(9, 1.2 + (Math.abs(q) / maxAbs) * 7));
    return {
      key: e.key,
      x1,
      y1,
      x2,
      y2,
      q,
      width,
      directionColor: q < -1e-6 ? "#f97316" : Math.abs(q) <= 1e-6 ? "#94a3b8" : "#2563eb",
      angle,
      ax: mx + ux * (q < 0 ? -4 : 4),
      ay: my + uy * (q < 0 ? -4 : 4),
      labelX: mx + e.lx,
      labelY: my + e.ly,
    };
  });
  return {
    edges,
    nodes: (["1", "2", "3", "4"] as const).map((id) => {
      const pos = NODES[id];
      const isSource = id === "1" || id === "2";
      const head = id === "1" ? r.input.h1M : id === "2" ? r.input.h2M : id === "3" ? r.h3M : r.h4M;
      const topText = isSource ? `H${id} = ${fmt(head, 1)} m` : `H${id} = ${fmt(head, 1)} m`;
      const subText = isSource ? "" : `Q${id} = ${fmt(id === "3" ? r.input.q3Lps : r.input.q4Lps, 1)} L/s`;
      return { id, x: pos.x, y: pos.y, isSource, topText, subText };
    }),
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.multisource-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ms-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.multisource-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.multisource-lab.hint") }}</p>

      <div class="hy-form-row">
        <div v-for="key in KEYS" :key="key" class="hy-field hy-field--plain">
          <label :for="`ms-${key}`">{{ t(`tools.multisource-lab.fields.${key}`) }}</label>
          <input :id="`ms-${key}`" v-model="form[key]" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ms-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && graph">
        <div class="ms-layout">
          <div class="ms-main">
            <span class="ms-sub">{{ t("tools.multisource-lab.labels.chartNet") }}</span>
            <svg id="ms-svg" class="ms-svg" :viewBox="`0 0 ${SVG_W} ${SVG_H}`" role="img" :aria-label="t('tools.multisource-lab.labels.chartNet')">
              <g v-for="edge in graph.edges" :key="edge.key">
                <line :id="`ms-edge-${edge.key}`" :x1="edge.x1" :y1="edge.y1" :x2="edge.x2" :y2="edge.y2" :stroke="edge.directionColor" :stroke-width="edge.width" stroke-linecap="round" />
                <polygon points="-5,-4 6,0 -5,4" :fill="edge.directionColor" :transform="`translate(${edge.ax.toFixed(1)},${edge.ay.toFixed(1)}) rotate(${edge.angle.toFixed(1)})`" />
                <text :id="`ms-svgq${edge.key}`" :x="edge.labelX" :y="edge.labelY" class="ms-tick" text-anchor="middle">{{ fmt(edge.q, 1) }} L/s</text>
              </g>
              <g v-for="node in graph.nodes" :key="node.id">
                <circle :id="`ms-node-${node.id}`" :cx="node.x" :cy="node.y" r="17" :class="node.isSource ? 'ms-src' : 'ms-use'" />
                <text :x="node.x" :y="node.y + 4" class="ms-node-num" text-anchor="middle">{{ node.id }}</text>
                <text :id="`ms-svgn${node.id}`" :x="node.x" :y="node.y + (node.isSource ? -25 : -25)" class="ms-tick" text-anchor="middle">{{ node.topText }}</text>
                <text v-if="node.subText" :x="node.x" :y="node.y + 34" class="ms-tick ms-tick--demand" text-anchor="middle">{{ node.subText }}</text>
              </g>
            </svg>
            <p class="hy-note">{{ t("tools.multisource-lab.notes.chart") }}</p>
          </div>

          <div class="ms-side">
            <h3 class="ms-sub">{{ t("tools.multisource-lab.labels.groupNode") }}</h3>
            <dl class="hy-kv ms-kv">
              <dt>{{ t("tools.multisource-lab.labels.h3") }}</dt>
              <dd><span id="ms-h3" class="hy-code">{{ fmt(view.result.h3M, 4) }} m</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.h4") }}</dt>
              <dd><span id="ms-h4" class="hy-code">{{ fmt(view.result.h4M, 4) }} m</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.minHead") }}</dt>
              <dd><span id="ms-min" class="hy-code">{{ view.result.minHeadNode }} · {{ fmt(view.result.minHeadM, 3) }} m</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.iter") }}</dt>
              <dd><span id="ms-iter" class="hy-code">{{ view.result.iterations }}</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.converged") }}</dt>
              <dd><span id="ms-conv" class="hy-code" :class="view.result.converged ? 'ms-ok' : 'ms-bad'">{{ t(view.result.converged ? "tools.multisource-lab.labels.yes" : "tools.multisource-lab.labels.no") }}</span></dd>
            </dl>

            <h3 class="ms-sub">{{ t("tools.multisource-lab.labels.groupSource") }}</h3>
            <dl class="hy-kv ms-kv">
              <dt>{{ t("tools.multisource-lab.labels.q1") }}</dt>
              <dd><span id="ms-q1" class="hy-code">{{ fmt(view.result.qSource1Lps, 3) }} L/s</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.q2") }}</dt>
              <dd><span id="ms-q2" class="hy-code">{{ fmt(view.result.qSource2Lps, 3) }} L/s</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.total") }}</dt>
              <dd><span id="ms-total" class="hy-code">{{ fmt(view.result.totalSupplyLps, 3) }} L/s</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.demand") }}</dt>
              <dd><span id="ms-demand" class="hy-code">{{ fmt(view.result.totalDemandLps, 3) }} L/s</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.backflow") }}</dt>
              <dd><span id="ms-back" class="hy-code" :class="view.result.source1Backflow || view.result.source2Backflow ? 'ms-bad' : 'ms-ok'">{{ t(view.result.source1Backflow || view.result.source2Backflow ? "tools.multisource-lab.labels.yes" : "tools.multisource-lab.labels.no") }}</span></dd>
            </dl>

            <h3 class="ms-sub">{{ t("tools.multisource-lab.labels.groupFlows") }}</h3>
            <dl class="hy-kv ms-kv">
              <dt>{{ t("tools.multisource-lab.labels.q13") }}</dt>
              <dd><span id="ms-q13" class="hy-code">{{ fmt(view.result.flows.q13, 3) }} L/s</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.q14") }}</dt>
              <dd><span id="ms-q14" class="hy-code">{{ fmt(view.result.flows.q14, 3) }} L/s</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.q23") }}</dt>
              <dd><span id="ms-q23" class="hy-code">{{ fmt(view.result.flows.q23, 3) }} L/s</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.q24") }}</dt>
              <dd><span id="ms-q24" class="hy-code">{{ fmt(view.result.flows.q24, 3) }} L/s</span></dd>
              <dt>{{ t("tools.multisource-lab.labels.q34") }}</dt>
              <dd><span id="ms-q34" class="hy-code">{{ fmt(view.result.flows.q34, 3) }} L/s</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.multisource-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ms-mono { font-family: var(--hy-mono); }
.ms-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.ms-main { flex: 1 1 420px; min-width: 280px; }
.ms-side { flex: 0 0 236px; min-width: 210px; }
.ms-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.ms-svg { width: 100%; max-width: 470px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.ms-src { fill: #dbeafe; stroke: #2563eb; stroke-width: 1.6; }
.ms-use { fill: #fff7ed; stroke: #ea580c; stroke-width: 1.6; }
.ms-node-num { font-size: 12px; font-weight: 600; fill: #1e293b; font-family: var(--hy-mono); }
.ms-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.ms-tick--demand { fill: #c2410c; }
.ms-kv { min-width: 0; margin: 0 0 8px; }
.ms-kv dt { font-size: 12.5px; }
.ms-kv dd { font-size: 13px; }
.ms-ok { color: #047857; }
.ms-bad { color: #dc2626; }
</style>
