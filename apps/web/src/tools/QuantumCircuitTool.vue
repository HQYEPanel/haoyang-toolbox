<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  DEFAULT_GATE_THETA,
  PRESETS,
  PRESET_IDS,
  blochVector,
  gateLabel,
  presetCircuit,
  runCircuit,
  type Gate,
  type GateType,
  type PresetId,
} from "@haoyang/science-tools";

const { t } = useI18n();

const mode = ref<"preset" | "custom">("preset");
const presetId = ref<PresetId>("bell");
const customQubits = ref("2");
const customGates = ref<Gate[]>([]);
const targetQubit = ref("0");
const controlQubit = ref("0");
const cnotTargetQubit = ref("1");
const blochQubit = ref<number>(0);
const stepIndex = ref<number | null>(null);

const SINGLE_BUTTONS: readonly GateType[] = ["h", "x", "y", "z", "s", "t", "rx", "ry", "rz"];

function readInt(text: string): number {
  const value = Number(text);
  return Number.isInteger(value) ? value : Number.NaN;
}

const customQubitCount = computed(() => {
  const count = readInt(customQubits.value);
  return Number.isInteger(count) && count >= 1 && count <= 3 ? count : 1;
});

const customQubitList = computed(() => Array.from({ length: customQubitCount.value }, (_, index) => index));

const view = computed<{
  qubits: number;
  gates: Gate[];
  steps: ReturnType<typeof runCircuit>;
  error: string;
}>(() => {
  try {
    let circuit: { qubits: number; gates: Gate[] };
    if (mode.value === "preset") {
      circuit = presetCircuit(presetId.value);
    } else {
      circuit = { qubits: readInt(customQubits.value), gates: customGates.value };
    }
    const steps = runCircuit(circuit.qubits, circuit.gates);
    return { qubits: circuit.qubits, gates: circuit.gates, steps, error: "" };
  } catch {
    return {
      qubits: 1,
      gates: [],
      steps: [],
      error: t("tools.quantum-circuit.invalid"),
    };
  }
});

const currentIndex = computed(() => {
  const total = view.value.steps.length;
  if (total === 0) return 0;
  if (stepIndex.value === null) return total - 1;
  return Math.min(total - 1, Math.max(0, stepIndex.value));
});

const current = computed(() => view.value.steps[currentIndex.value] ?? null);

const blochQubitIndex = computed(() => Math.min(blochQubit.value, Math.max(0, view.value.qubits - 1)));

const bloch = computed(() => {
  const step = current.value;
  if (!step) return { x: 0, y: 0, z: 0 };
  return blochVector(step.state, view.value.qubits, blochQubitIndex.value);
});

interface ProbRow {
  index: number;
  basis: string;
  re: string;
  im: string;
  percent: string;
  probability: number;
}

function fmt(value: number, digits = 4): string {
  const fixed = value.toFixed(digits);
  const cleaned = fixed === "-0.0000" ? "0.0000" : fixed;
  return cleaned;
}

const rows = computed<ProbRow[]>(() => {
  const step = current.value;
  if (!step) return [];
  return step.state.map((amp, index) => {
    let bits = "";
    for (let q = view.value.qubits - 1; q >= 0; q -= 1) bits += (index >> q) & 1 ? "1" : "0";
    const p = step.probabilities[index] ?? 0;
    return {
      index,
      basis: `|${bits}⟩`,
      re: fmt(amp.re),
      im: fmt(amp.im),
      percent: (p * 100).toFixed(1),
      probability: p,
    };
  });
});

const stepLabel = computed(() => {
  const step = current.value;
  if (!step) return "";
  return step.label || t("tools.quantum-circuit.initialLabel");
});

// Bloch 球投影：z 向上、x 向右、y 向右下（等轴测视角）
const BLOCH = { cx: 112, cy: 102, R: 66 };
function projX(x: number, y: number): number {
  return BLOCH.cx + BLOCH.R * (0.86 * x + 0.34 * y);
}
function projY(y: number, z: number): number {
  return BLOCH.cy - BLOCH.R * (0.86 * z - 0.3 * y);
}
const axisX = { x1: BLOCH.cx, y1: BLOCH.cy, x2: projX(1, 0), y2: projY(0, 0), label: "x", lx: projX(1, 0) + 12, ly: projY(0, 0) + 4 };
const axisY = { x1: BLOCH.cx, y1: BLOCH.cy, x2: projX(0, 1), y2: projY(1, 0), label: "y", lx: projX(0, 1) + 8, ly: projY(1, 0) + 12 };
const axisZ = { x1: BLOCH.cx, y1: BLOCH.cy, x2: projX(0, 0), y2: projY(0, 1), label: "z", lx: projX(0, 0), ly: projY(0, 1) - 8 };

const tip = computed(() => ({
  x: projX(bloch.value.x, bloch.value.y),
  y: projY(bloch.value.y, bloch.value.z),
  length: Math.hypot(bloch.value.x, bloch.value.y, bloch.value.z),
}));

function resetStep(): void {
  stepIndex.value = null;
}

watch([mode, presetId, customQubits, customGates], resetStep);
watch(customQubits, () => {
  customGates.value = [];
  targetQubit.value = "0";
  controlQubit.value = "0";
  cnotTargetQubit.value = customQubitCount.value === 1 ? "0" : "1";
  blochQubit.value = 0;
});
watch(presetId, () => {
  blochQubit.value = 0;
});

function addSingle(type: GateType): void {
  const qubits = customQubitCount.value;
  const index = readInt(targetQubit.value);
  if (!Number.isInteger(index) || index < 0 || index >= qubits) return;
  const gate: Gate =
    type === "rx" || type === "ry" || type === "rz"
      ? { type, qubits: [index], theta: DEFAULT_GATE_THETA }
      : { type, qubits: [index] };
  customGates.value = [...customGates.value, gate];
}

function addCnot(): void {
  const qubits = customQubitCount.value;
  const control = readInt(controlQubit.value);
  const target = readInt(cnotTargetQubit.value);
  if (!Number.isInteger(qubits) || qubits < 1 || qubits > 3) return;
  if (!Number.isInteger(control) || control < 0 || control >= qubits) return;
  if (!Number.isInteger(target) || target < 0 || target >= qubits) return;
  if (control === target) return;
  customGates.value = [...customGates.value, { type: "cnot", qubits: [control, target] }];
}

function removeGate(index: number): void {
  customGates.value = customGates.value.filter((_, i) => i !== index);
}

function clearGates(): void {
  customGates.value = [];
}

const cnotSame = computed(() => controlQubit.value === cnotTargetQubit.value);

const presetOptions = computed(() =>
  PRESET_IDS.map((id) => ({ id, label: t(`tools.quantum-circuit.presets.${id}`), qubits: PRESETS[id].qubits }))
);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.quantum-circuit.name") }}</h2>
        <div class="hy-chips">
          <button id="qc-tab-preset" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': mode === 'preset' }" @click="mode = 'preset'">
            {{ t("tools.quantum-circuit.tabs.preset") }}
          </button>
          <button id="qc-tab-custom" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': mode === 'custom' }" @click="mode = 'custom'">
            {{ t("tools.quantum-circuit.tabs.custom") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.quantum-circuit.hint") }}</p>

      <template v-if="mode === 'preset'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="qc-preset">{{ t("tools.quantum-circuit.fields.preset") }}</label>
            <select id="qc-preset" v-model="presetId" class="hy-input qc-mono">
              <option v-for="item in presetOptions" :key="item.id" :value="item.id">{{ item.label }}</option>
            </select>
          </div>
        </div>
      </template>
      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="qc-qubits">{{ t("tools.quantum-circuit.fields.qubits") }}</label>
            <select id="qc-qubits" v-model="customQubits" class="hy-input qc-mono">
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
            </select>
          </div>
          <div class="hy-field hy-field--plain">
            <label for="qc-target">{{ t("tools.quantum-circuit.fields.target") }}</label>
            <select id="qc-target" v-model="targetQubit" class="hy-input qc-mono">
              <option v-for="q in customQubitList" :key="q" :value="String(q)">q{{ q }}</option>
            </select>
          </div>
          <div class="hy-field qc-gate-buttons">
            <label>{{ t("tools.quantum-circuit.labels.gates") }}</label>
            <div class="qc-btns">
              <button
                v-for="g in SINGLE_BUTTONS"
                :id="`qc-add-${g}`"
                :key="g"
                type="button"
                class="hy-btn hy-btn--ghost qc-btn"
                @click="addSingle(g)"
              >
                {{ g.length === 1 ? g.toUpperCase() : `R${g[1]}` }}
              </button>
            </div>
          </div>
        </div>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="qc-control">{{ t("tools.quantum-circuit.fields.control") }}</label>
            <select id="qc-control" v-model="controlQubit" class="hy-input qc-mono">
              <option v-for="q in customQubitList" :key="q" :value="String(q)">q{{ q }}</option>
            </select>
          </div>
          <div class="hy-field hy-field--plain">
            <label for="qc-cnot-target">{{ t("tools.quantum-circuit.fields.cnotTarget") }}</label>
            <select id="qc-cnot-target" v-model="cnotTargetQubit" class="hy-input qc-mono">
              <option v-for="q in customQubitList" :key="q" :value="String(q)">q{{ q }}</option>
            </select>
          </div>
          <div class="hy-field hy-field--plain">
            <label>&nbsp;</label>
            <div class="qc-btns">
              <button id="qc-add-cnot" type="button" class="hy-btn hy-btn--ghost qc-btn" :disabled="cnotSame" @click="addCnot">
                {{ t("tools.quantum-circuit.buttons.addCnot") }}
              </button>
              <button id="qc-clear" type="button" class="hy-btn hy-btn--ghost qc-btn" :disabled="customGates.length === 0" @click="clearGates">
                {{ t("tools.quantum-circuit.buttons.clear") }}
              </button>
            </div>
          </div>
        </div>
      </template>

      <p v-if="view.error" id="qc-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="current">
        <div class="qc-gatebar">
          <span class="hy-note">{{ t("tools.quantum-circuit.labels.gates") }}：</span>
          <span v-if="view.gates.length === 0" class="hy-note">{{ t("tools.quantum-circuit.initialLabel") }}</span>
          <span v-for="(gate, index) in view.gates" :key="`${index}-${gateLabel(gate)}`" class="hy-chip qc-chip" data-gate>
            {{ gateLabel(gate) }}
            <button
              v-if="mode === 'custom'"
              type="button"
              class="qc-remove"
              :aria-label="`remove ${gateLabel(gate)}`"
              @click="removeGate(index)"
            >
              ×
            </button>
          </span>
        </div>

        <div class="qc-controls">
          <div class="hy-field hy-field--plain">
            <label for="qc-bloch-qubit">{{ t("tools.quantum-circuit.fields.blochQubit") }}</label>
            <select id="qc-bloch-qubit" v-model.number="blochQubit" class="hy-input qc-mono">
              <option v-for="q in view.qubits" :key="q" :value="q - 1">q{{ q - 1 }}</option>
            </select>
          </div>
          <div class="qc-stepbar">
            <button id="qc-prev" type="button" class="hy-btn hy-btn--ghost" :disabled="currentIndex === 0" @click="stepIndex = Math.max(0, currentIndex - 1)">
              {{ t("tools.quantum-circuit.buttons.prev") }}
            </button>
            <button
              id="qc-next"
              type="button"
              class="hy-btn hy-btn--ghost"
              :disabled="currentIndex >= view.steps.length - 1"
              @click="stepIndex = Math.min(view.steps.length - 1, currentIndex + 1)"
            >
              {{ t("tools.quantum-circuit.buttons.next") }}
            </button>
            <button id="qc-reset" type="button" class="hy-btn hy-btn--ghost" @click="resetStep">
              {{ t("tools.quantum-circuit.buttons.reset") }}
            </button>
            <span id="qc-step" class="hy-code qc-stepinfo">{{ currentIndex + 1 }} / {{ view.steps.length }} · <span id="qc-step-label">{{ stepLabel }}</span></span>
          </div>
        </div>

        <div class="qc-layout">
          <div class="qc-left">
            <h3 class="qc-sub">{{ t("tools.quantum-circuit.labels.bloch") }} · q{{ blochQubitIndex }}</h3>
            <svg id="qc-bloch-svg" class="qc-svg" viewBox="0 0 224 208" role="img" :aria-label="t('tools.quantum-circuit.labels.bloch')">
              <line :x1="axisX.x1" :y1="axisX.y1" :x2="axisX.x2" :y2="axisX.y2" class="qc-axis" />
              <line :x1="axisY.x1" :y1="axisY.y1" :x2="axisY.x2" :y2="axisY.y2" class="qc-axis" />
              <line :x1="axisZ.x1" :y1="axisZ.y1" :x2="axisZ.x2" :y2="axisZ.y2" class="qc-axis" />
              <text :x="axisX.lx" :y="axisX.ly" class="qc-axis-label">{{ axisX.label }}</text>
              <text :x="axisY.lx" :y="axisY.ly" class="qc-axis-label">{{ axisY.label }}</text>
              <text :x="axisZ.lx" :y="axisZ.ly" class="qc-axis-label">{{ axisZ.label }}</text>
              <circle :cx="BLOCH.cx" :cy="BLOCH.cy" :r="BLOCH.R" class="qc-sphere" />
              <line v-if="tip.length > 1e-9" :x1="BLOCH.cx" :y1="BLOCH.cy" :x2="tip.x" :y2="tip.y" class="qc-vector" />
              <circle :cx="tip.x" :cy="tip.y" r="5" class="qc-tip" />
            </svg>
            <dl class="hy-kv qc-kv">
              <dt>x</dt>
              <dd><span id="qc-bx" class="hy-code">{{ fmt(bloch.x) }}</span></dd>
              <dt>y</dt>
              <dd><span id="qc-by" class="hy-code">{{ fmt(bloch.y) }}</span></dd>
              <dt>z</dt>
              <dd><span id="qc-bz" class="hy-code">{{ fmt(bloch.z) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.quantum-circuit.blochNote") }}</p>
          </div>

          <div class="qc-right">
            <h3 class="qc-sub">{{ t("tools.quantum-circuit.labels.amplitudes") }}</h3>
            <table class="hy-table qc-table">
              <thead>
                <tr>
                  <th>{{ t("tools.quantum-circuit.labels.basis") }}</th>
                  <th>{{ t("tools.quantum-circuit.labels.real") }}</th>
                  <th>{{ t("tools.quantum-circuit.labels.imag") }}</th>
                  <th>{{ t("tools.quantum-circuit.labels.prob") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.index" class="qc-prob-row" :data-basis="row.basis">
                  <td class="hy-code">{{ row.basis }}</td>
                  <td class="hy-code qc-re">{{ row.re }}</td>
                  <td class="hy-code qc-im">{{ row.im }}</td>
                  <td class="qc-probcell">
                    <span class="hy-code qc-prob">{{ row.percent }}%</span>
                    <span class="qc-bar"><span class="qc-bar-fill" :style="{ width: `${Math.min(100, row.probability * 100)}%` }" /></span>
                  </td>
                </tr>
              </tbody>
            </table>
            <p class="hy-note">{{ t("tools.quantum-circuit.stepNote") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.qc-mono {
  font-family: var(--hy-mono);
}
.qc-gate-buttons {
  flex-basis: 100%;
}
.qc-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.qc-btn {
  min-width: 40px;
  padding: 4px 10px;
  font-family: var(--hy-mono);
  font-size: 13px;
}
.qc-gatebar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 6px 0 10px;
}
.qc-chip {
  font-family: var(--hy-mono);
  font-size: 12.5px;
  gap: 4px;
}
.qc-remove {
  margin-left: 4px;
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: var(--hy-muted);
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
}
.qc-remove:hover {
  color: var(--hy-danger);
}
.qc-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 14px;
  margin-bottom: 10px;
}
.qc-stepbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.qc-stepinfo {
  font-size: 12.5px;
  white-space: nowrap;
}
.qc-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.qc-left {
  flex: 0 1 260px;
  min-width: 240px;
}
.qc-right {
  flex: 1 1 360px;
  min-width: 300px;
}
.qc-sub {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 600;
}
.qc-svg {
  width: 100%;
  max-width: 260px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.qc-axis {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}
.qc-axis-label {
  font-size: 11px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.qc-sphere {
  fill: rgba(59, 130, 246, 0.06);
  stroke: var(--hy-border);
  stroke-width: 1.4;
}
.qc-vector {
  stroke: var(--hy-accent);
  stroke-width: 2.4;
  stroke-linecap: round;
}
.qc-tip {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.2;
}
.qc-kv {
  margin-top: 8px;
  min-width: 0;
}
.qc-table {
  width: 100%;
  font-size: 12.5px;
}
.qc-probcell {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.qc-prob {
  min-width: 52px;
  text-align: right;
}
.qc-bar {
  display: inline-block;
  width: 72px;
  height: 7px;
  border-radius: 4px;
  background: var(--hy-surface-2);
  overflow: hidden;
}
.qc-bar-fill {
  display: block;
  height: 100%;
  background: var(--hy-accent);
}
</style>
