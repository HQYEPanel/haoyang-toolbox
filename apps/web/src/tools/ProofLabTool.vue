<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  SCHNORR_GROUP,
  gaussReduce,
  schnorrTranscript,
  type GaussResult,
  type LatticeVec2,
  type SchnorrTranscript,
} from "@haoyang/science-tools";

const { t } = useI18n();
const tab = ref<"schnorr" | "lattice">("schnorr");

function readInt(text: string): number | null {
  const value = text.trim();
  if (!/^-?\d+$/.test(value)) return null;
  return Number(value);
}

// ---------------- Schnorr ----------------
const xInput = ref("7");
const kInput = ref("4");
const cInput = ref("5");
const tamper = ref(false);

const schnorrResult = computed<{ error: string; data: SchnorrTranscript | null }>(() => {
  const x = readInt(xInput.value);
  const k = readInt(kInput.value);
  const c = readInt(cInput.value);
  if (x === null || k === null || c === null) return { error: t("tools.proof-lattice.schnorrError"), data: null };
  try {
    return { error: "", data: schnorrTranscript({ x, k, c, tamper: tamper.value }) };
  } catch {
    return { error: t("tools.proof-lattice.schnorrError"), data: null };
  }
});

// ---------------- Gauss lattice ----------------
const b1x = ref("105");
const b1y = ref("33");
const b2x = ref("74");
const b2y = ref("13");

interface LatticeView {
  error: string;
  original: [LatticeVec2, LatticeVec2] | null;
  data: GaussResult | null;
}

const latticeResult = computed<LatticeView>(() => {
  const x1 = readInt(b1x.value);
  const y1 = readInt(b1y.value);
  const x2 = readInt(b2x.value);
  const y2 = readInt(b2y.value);
  if (x1 === null || y1 === null || x2 === null || y2 === null) {
    return { error: t("tools.proof-lattice.latticeError"), original: null, data: null };
  }
  try {
    const first: LatticeVec2 = { x: x1, y: y1 };
    const second: LatticeVec2 = { x: x2, y: y2 };
    return { error: "", original: [first, second], data: gaussReduce(first, second) };
  } catch {
    return { error: t("tools.proof-lattice.latticeError"), original: null, data: null };
  }
});

function vecText(v: LatticeVec2): string {
  return `(${v.x}, ${v.y})`;
}

const latticePlot = computed(() => {
  const data = latticeResult.value.data;
  const original = latticeResult.value.original;
  if (!data || !original) return { points: [] as Array<{ cx: number; cy: number }>, bars: [] as Array<{ key: string; label: string; x1: number; y1: number; x2: number; y2: number; color: string; dashed: boolean; lx: number; ly: number }> };
  const [r1, r2] = data.reduced;
  const rawPoints: LatticeVec2[] = [];
  for (let i = -3; i <= 3; i += 1) {
    for (let j = -3; j <= 3; j += 1) rawPoints.push({ x: i * r1.x + j * r2.x, y: i * r1.y + j * r2.y });
  }
  const all = [...original, r1, r2];
  const maxAbs = Math.max(1, ...all.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
  const scale = 182 / maxAbs;
  const cx = 210;
  const cy = 210;
  const px = (x: number): number => cx + x * scale;
  const py = (y: number): number => cy - y * scale;
  const arrow = (key: string, label: string, v: LatticeVec2, color: string, dashed: boolean) => {
    const length = Math.hypot(v.x, v.y) || 1;
    // 标签放在向量 72% 处并沿法线偏移，避免零点附近多个标签重叠
    const lx = cx + v.x * scale * 0.72 + (-v.y / length) * 10;
    const ly = cy - v.y * scale * 0.72 + (v.x / length) * 10;
    return {
      key,
      label,
      x1: cx,
      y1: cy,
      x2: px(v.x),
      y2: py(v.y),
      color,
      dashed,
      lx,
      ly,
    };
  };
  return {
    points: rawPoints.map((p) => ({ cx: px(p.x), cy: py(p.y) })),
    bars: [
      arrow("b1", "b1", original[0], "#64748b", true),
      arrow("b2", "b2", original[1], "#64748b", true),
      arrow("r1", "b1'", r1, "#2563eb", false),
      arrow("r2", "b2'", r2, "#dc2626", false),
    ],
  };
});

function stepText(step: { op: string; mu: number }): string {
  return step.op === "swap" ? t("tools.proof-lattice.stepSwap") : t("tools.proof-lattice.stepReduce", { mu: step.mu });
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.proof-lattice.name") }}</h2>
        <div class="hy-chips">
          <button id="proof-tab-schnorr" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'schnorr' }" @click="tab = 'schnorr'">
            {{ t("tools.proof-lattice.tabs.schnorr") }}
          </button>
          <button id="proof-tab-lattice" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'lattice' }" @click="tab = 'lattice'">
            {{ t("tools.proof-lattice.tabs.lattice") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.proof-lattice.hint") }}</p>

      <template v-if="tab === 'schnorr'">
        <p id="proof-group" class="hy-note pl-group">{{ t("tools.proof-lattice.groupLine", { p: SCHNORR_GROUP.p, q: SCHNORR_GROUP.q, g: SCHNORR_GROUP.g }) }}</p>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain"><label for="proof-x">{{ t("tools.proof-lattice.fields.x") }}</label><input id="proof-x" v-model="xInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="proof-k">{{ t("tools.proof-lattice.fields.k") }}</label><input id="proof-k" v-model="kInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="proof-c">{{ t("tools.proof-lattice.fields.c") }}</label><input id="proof-c" v-model="cInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <label class="pl-check"><input id="proof-tamper" v-model="tamper" type="checkbox" />{{ t("tools.proof-lattice.fields.tamper") }}</label>
        </div>
        <p v-if="schnorrResult.error" id="proof-error" class="hy-error" role="alert">{{ schnorrResult.error }}</p>
        <template v-else-if="schnorrResult.data">
          <dl id="proof-out" class="hy-kv pl-kv">
            <dt>{{ t("tools.proof-lattice.outputs.y") }}</dt>
            <dd><code id="proof-y" class="hy-code">{{ schnorrResult.data.y }}</code></dd>
            <dt>{{ t("tools.proof-lattice.outputs.t") }}</dt>
            <dd><code id="proof-t" class="hy-code">{{ schnorrResult.data.t }}</code></dd>
            <dt>{{ t("tools.proof-lattice.outputs.s") }}</dt>
            <dd><code id="proof-s" class="hy-code">{{ schnorrResult.data.s }}</code></dd>
            <dt>{{ t("tools.proof-lattice.outputs.effectiveS") }}</dt>
            <dd><code id="proof-es" class="hy-code">{{ schnorrResult.data.effectiveS }}</code></dd>
            <dt>{{ t("tools.proof-lattice.outputs.left") }}</dt>
            <dd><code id="proof-left" class="hy-code">{{ schnorrResult.data.left }}</code></dd>
            <dt>{{ t("tools.proof-lattice.outputs.right") }}</dt>
            <dd><code id="proof-right" class="hy-code">{{ schnorrResult.data.right }}</code></dd>
            <dt>{{ t("tools.proof-lattice.outputs.verified") }}</dt>
            <dd>
              <span id="proof-verified" class="pl-badge" :class="schnorrResult.data.verified ? 'pl-badge--ok' : 'pl-badge--bad'">
                {{ schnorrResult.data.verified ? t("tools.proof-lattice.verifiedYes") : t("tools.proof-lattice.verifiedNo") }}
              </span>
            </dd>
          </dl>
          <p class="hy-note">{{ t("tools.proof-lattice.schnorrEquation") }}</p>
        </template>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain"><label for="proof-b1x">{{ t("tools.proof-lattice.fields.b1x") }}</label><input id="proof-b1x" v-model="b1x" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="proof-b1y">{{ t("tools.proof-lattice.fields.b1y") }}</label><input id="proof-b1y" v-model="b1y" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="proof-b2x">{{ t("tools.proof-lattice.fields.b2x") }}</label><input id="proof-b2x" v-model="b2x" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="proof-b2y">{{ t("tools.proof-lattice.fields.b2y") }}</label><input id="proof-b2y" v-model="b2y" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
        </div>
        <p v-if="latticeResult.error" id="lattice-error" class="hy-error" role="alert">{{ latticeResult.error }}</p>
        <template v-else-if="latticeResult.data && latticeResult.original">
          <div class="pl-layout">
            <svg class="pl-svg" viewBox="0 0 420 420" role="img" :aria-label="t('tools.proof-lattice.tabs.lattice')">
              <circle v-for="(pt, i) in latticePlot.points" :key="i" :cx="pt.cx" :cy="pt.cy" r="2.6" class="pl-dot" />
              <g v-for="bar in latticePlot.bars" :key="bar.key">
                <line :x1="bar.x1" :y1="bar.y1" :x2="bar.x2" :y2="bar.y2" :stroke="bar.color" stroke-width="2.4" :stroke-dasharray="bar.dashed ? '5 4' : undefined" />
                <text :x="bar.lx" :y="bar.ly" class="pl-bar-label" :fill="bar.color">{{ bar.label }}</text>
              </g>
            </svg>
            <dl id="lattice-out" class="hy-kv pl-kv">
              <dt>{{ t("tools.proof-lattice.outputs.b1") }}</dt>
              <dd><code id="lattice-b1" class="hy-code">{{ vecText(latticeResult.data.reduced[0]) }}</code></dd>
              <dt>{{ t("tools.proof-lattice.outputs.b2") }}</dt>
              <dd><code id="lattice-b2" class="hy-code">{{ vecText(latticeResult.data.reduced[1]) }}</code></dd>
              <dt>{{ t("tools.proof-lattice.outputs.det") }}</dt>
              <dd><code id="lattice-det" class="hy-code">{{ latticeResult.data.determinant }}</code></dd>
              <dt>{{ t("tools.proof-lattice.outputs.normSq") }}</dt>
              <dd><code id="lattice-normsq" class="hy-code">{{ latticeResult.data.shortestNormSquared }}</code></dd>
              <dt>{{ t("tools.proof-lattice.outputs.iterations") }}</dt>
              <dd><code id="lattice-iters" class="hy-code">{{ latticeResult.data.iterations }}</code></dd>
            </dl>
          </div>
          <table id="lattice-steps" class="hy-table pl-table">
            <thead>
              <tr>
                <th>{{ t("tools.proof-lattice.stepCol") }}</th>
                <th>{{ t("tools.proof-lattice.opCol") }}</th>
                <th>b1 / b2</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(step, i) in latticeResult.data.steps" :key="i">
                <td>{{ i + 1 }}</td>
                <td>{{ stepText(step) }}</td>
                <td><code class="hy-code">{{ vecText(step.b1) }} , {{ vecText(step.b2) }}</code></td>
              </tr>
            </tbody>
          </table>
          <p class="hy-note">{{ t("tools.proof-lattice.latticeNote") }}</p>
        </template>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pl-group {
  font-family: var(--hy-mono);
}
.pl-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  padding-bottom: 8px;
}
.pl-kv {
  margin-top: 10px;
  max-width: 560px;
}
.pl-badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.pl-badge--ok {
  background: var(--hy-add-bg);
  color: var(--hy-add-text);
}
.pl-badge--bad {
  background: var(--hy-danger-soft);
  color: var(--hy-danger);
}
.pl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.pl-svg {
  width: 100%;
  max-width: 380px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.pl-dot {
  fill: var(--hy-muted);
  opacity: 0.55;
}
.pl-bar-label {
  font-family: var(--hy-mono);
  font-size: 12px;
  font-weight: 700;
}
.pl-table {
  margin-top: 10px;
  max-width: 720px;
  font-size: 13px;
}
</style>
