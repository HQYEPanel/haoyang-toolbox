<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  DEFAULT_INPUT_PATTERNS,
  DIGITAL_MACHINE_IDS,
  MACHINES,
  buildStateGraph,
  parseBitString,
  simulateMachine,
  stateBitsText,
  type MachineId,
  type MachineSimulation,
  type StateGraph,
} from "@haoyang/science-tools";

const { t } = useI18n();

const machineId = ref<MachineId>("seq1011");
const pattern = ref(DEFAULT_INPUT_PATTERNS.seq1011);

function selectMachine(id: MachineId): void {
  machineId.value = id;
  pattern.value = DEFAULT_INPUT_PATTERNS[id];
}

function resetPattern(): void {
  pattern.value = DEFAULT_INPUT_PATTERNS[machineId.value];
}

const def = computed(() => MACHINES[machineId.value]);

interface DigitalView {
  error: string;
  sim: MachineSimulation | null;
  graph: StateGraph | null;
}

const view = computed<DigitalView>(() => {
  const machine = def.value;
  try {
    const bits = parseBitString(pattern.value, 64);
    const inputs = machine.usesInput ? bits : (bits.map(() => 0) as (0 | 1)[]);
    const sim = simulateMachine(machineId.value, inputs);
    const graph = buildStateGraph(machineId.value);
    return { error: "", sim, graph };
  } catch {
    return { error: t("tools.digital-lab.invalidPattern"), sim: null, graph: null };
  }
});

const GRAPH = { W: 440, H: 336, cx: 220, cy: 164 };

const graphView = computed(() => {
  const graph = view.value.graph;
  if (!graph) return null;
  const n = graph.states.length;
  const radius = n > 6 ? 108 : 104;
  const nodeR = n > 6 ? 20 : 24;
  const nodeMap = new Map<number, { x: number; y: number; angle: number }>();
  graph.states.forEach((s, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
    nodeMap.set(s.state, {
      x: GRAPH.cx + radius * Math.cos(angle),
      y: GRAPH.cy + radius * Math.sin(angle),
      angle,
    });
  });

  const directedCount = new Map<string, number>();
  for (const e of graph.edges) {
    const key = `${e.from}>${e.to}`;
    directedCount.set(key, (directedCount.get(key) ?? 0) + 1);
  }
  const running = new Map<string, number>();

  const nodes = graph.states.map((s) => {
    const pos = nodeMap.get(s.state)!;
    return { state: s.state, bits: s.bits.join(""), output: s.output, x: pos.x, y: pos.y, r: nodeR };
  });

  const edges = graph.edges.map((e, index) => {
    const a = nodeMap.get(e.from)!;
    const b = nodeMap.get(e.to)!;
    const label = e.input === null ? "↑" : `x=${e.input}`;
    if (e.from === e.to) {
      const ang = a.angle;
      const sx = a.x + nodeR * Math.cos(ang - 0.5);
      const sy = a.y + nodeR * Math.sin(ang - 0.5);
      const ex = a.x + nodeR * Math.cos(ang + 0.5);
      const ey = a.y + nodeR * Math.sin(ang + 0.5);
      const c1x = a.x + (nodeR + 34) * Math.cos(ang - 0.85);
      const c1y = a.y + (nodeR + 34) * Math.sin(ang - 0.85);
      const c2x = a.x + (nodeR + 34) * Math.cos(ang + 0.85);
      const c2y = a.y + (nodeR + 34) * Math.sin(ang + 0.85);
      return {
        key: `e${index}`,
        path: `M${sx.toFixed(1)},${sy.toFixed(1)} C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`,
        labelX: a.x + (nodeR + 46) * Math.cos(ang),
        labelY: a.y + (nodeR + 46) * Math.sin(ang) + 3,
        label,
      };
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;
    const reverseExists = (directedCount.get(`${e.to}>${e.from}`) ?? 0) > 0;
    const sameCount = directedCount.get(`${e.from}>${e.to}`) ?? 1;
    const sameIndex = running.get(`${e.from}>${e.to}`) ?? 0;
    running.set(`${e.from}>${e.to}`, sameIndex + 1);
    let offset = 0;
    if (reverseExists) offset += 13 * (e.from < e.to ? 1 : -1);
    if (sameCount > 1) offset += (sameIndex - (sameCount - 1) / 2) * 11;
    const sx = a.x + ux * (nodeR + 3);
    const sy = a.y + uy * (nodeR + 3);
    const ex = b.x - ux * (nodeR + 3);
    const ey = b.y - uy * (nodeR + 3);
    const mx = (sx + ex) / 2;
    const my = (sy + ey) / 2;
    const ctrlX = mx + px * (offset * 2);
    const ctrlY = my + py * (offset * 2);
    const labelOffset = offset + (offset < 0 ? -12 : 12);
    return {
      key: `e${index}`,
      path: `M${sx.toFixed(1)},${sy.toFixed(1)} Q${ctrlX.toFixed(1)},${ctrlY.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`,
      labelX: mx + px * labelOffset,
      labelY: my + py * labelOffset + 3,
      label,
    };
  });

  return { nodes, edges };
});

const timing = computed(() => {
  const sim = view.value.sim;
  if (!sim) return null;
  const n = sim.inputs.length;
  const cycleW = 58;
  const left = 68;
  const top = 16;
  const rowH = 32;
  const rows = def.value.usesInput ? 4 : 3;
  const width = left + n * cycleW + 16;
  const height = top + rows * rowH + 12;
  const clockRow = 0;
  const inputRow = def.value.usesInput ? 1 : -1;
  const stateRow = def.value.usesInput ? 2 : 1;
  const outputRow = def.value.usesInput ? 3 : 2;
  const rowBase = (row: number): number => top + row * rowH;
  const high = (row: number): number => rowBase(row) + 5;
  const low = (row: number): number => rowBase(row) + 19;
  const mid = (row: number): number => rowBase(row) + 12;

  let clockPath = "";
  for (let i = 0; i < n; i += 1) {
    const x0 = left + i * cycleW;
    const xm = x0 + cycleW / 2;
    const x1 = x0 + cycleW;
    clockPath += `M${x0},${low(clockRow)} L${xm},${low(clockRow)} L${xm},${high(clockRow)} L${x1},${high(clockRow)} L${x1},${low(clockRow)} `;
  }

  const cycles: {
    key: number;
    x0: number;
    xm: number;
    x1: number;
    input: 0 | 1;
    beforeState: number;
    afterState: number;
    beforeBits: string;
    afterBits: string;
    beforeOut: 0 | 1;
    afterOut: 0 | 1;
  }[] = [];
  for (let i = 0; i < n; i += 1) {
    const x0 = left + i * cycleW;
    cycles.push({
      key: i,
      x0,
      xm: x0 + cycleW / 2,
      x1: x0 + cycleW,
      input: sim.inputs[i]!,
      beforeState: sim.states[i]!,
      afterState: sim.states[i + 1]!,
      beforeBits: sim.bits[i]!.join(""),
      afterBits: sim.bits[i + 1]!.join(""),
      beforeOut: sim.outputs[i]!,
      afterOut: sim.outputs[i + 1]!,
    });
  }

  let inputPath = "";
  let outputPath = "";
  if (def.value.usesInput) {
    cycles.forEach((c, i) => {
      const y = c.input === 1 ? high(inputRow) : low(inputRow);
      if (i === 0) inputPath += `M${c.x0},${y} `;
      else inputPath += `L${c.x0},${y} `;
      inputPath += `L${c.x1},${y} `;
    });
  }
  cycles.forEach((c, i) => {
    const yBefore = c.beforeOut === 1 ? high(outputRow) : low(outputRow);
    const yAfter = c.afterOut === 1 ? high(outputRow) : low(outputRow);
    if (i === 0) outputPath += `M${c.x0},${yBefore} `;
    else outputPath += `L${c.x0},${yBefore} `;
    outputPath += `L${c.xm},${yBefore} L${c.xm},${yAfter} L${c.x1},${yAfter} `;
  });

  return {
    n,
    width,
    height,
    left,
    cycleW,
    clockLabel: t("tools.digital-lab.labels.clock"),
    inputLabel: t("tools.digital-lab.labels.input"),
    stateLabel: t("tools.digital-lab.labels.state"),
    outputLabel: t("tools.digital-lab.labels.output"),
    clockPath,
    inputPath,
    outputPath,
    clockY: { high: high(clockRow), low: low(clockRow), mid: mid(clockRow) },
    inputY: def.value.usesInput ? { high: high(inputRow), low: low(inputRow), mid: mid(inputRow) } : null,
    stateY: { high: high(stateRow), low: low(stateRow), mid: mid(stateRow) },
    outputY: { high: high(outputRow), low: low(outputRow), mid: mid(outputRow) },
    rowsY: {
      clock: mid(clockRow) + 4,
      input: def.value.usesInput ? mid(inputRow) + 4 : 0,
      state: mid(stateRow) + 4,
      output: mid(outputRow) + 4,
    },
    cycles,
  };
});

const lastTrace = computed(() => {
  const sim = view.value.sim;
  if (!sim) return null;
  const last = sim.states.length - 1;
  return {
    state: sim.states[last]!,
    bits: stateBitsText(sim.states[last]!, def.value.stateBits),
    output: sim.outputs[last]!,
    cycles: sim.inputs.length,
  };
});

const traceRows = computed(() => {
  const sim = view.value.sim;
  if (!sim) return [];
  return sim.inputs.map((input, i) => ({
    cycle: i + 1,
    input,
    state: sim.states[i + 1]!,
    bits: sim.bits[i + 1]!.join(""),
    output: sim.outputs[i + 1]!,
  }));
});

const cycleW = 58;

function busSegWidth(): number {
  return cycleW / 2 - 3;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.digital-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="id in DIGITAL_MACHINE_IDS"
            :id="`digital-preset-${id}`"
            :key="id"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': machineId === id }"
            @click="selectMachine(id)"
          >
            {{ t(`tools.digital-lab.machines.${id}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.digital-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain dg-pattern-field">
          <label for="digital-pattern">{{ t("tools.digital-lab.fields.pattern") }}</label>
          <input
            id="digital-pattern"
            v-model="pattern"
            class="hy-input dg-mono"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            :disabled="!def.usesInput"
            :placeholder="t('tools.digital-lab.fields.patternPlaceholder')"
          />
        </div>
        <div class="dg-pattern-actions">
          <button id="digital-reset" type="button" class="hy-chip hy-chip--btn" @click="resetPattern">
            {{ t("tools.digital-lab.labels.reset") }}
          </button>
        </div>
      </div>
      <p class="hy-note dg-subnote">{{ t("tools.digital-lab.notes.input") }}</p>

      <p v-if="view.error" id="digital-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.sim && graphView && timing && lastTrace">
        <div class="dg-layout">
          <div class="dg-card dg-graph-card">
            <h3 class="dg-sub">{{ t("tools.digital-lab.labels.graph") }}</h3>
            <svg
              id="digital-graph"
              class="dg-svg"
              :viewBox="`0 0 ${GRAPH.W} ${GRAPH.H}`"
              role="img"
              :aria-label="t('tools.digital-lab.labels.graph')"
            >
              <defs>
                <marker id="dg-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" class="dg-arrowhead" />
                </marker>
              </defs>
              <path v-for="e in graphView.edges" :key="e.key" :d="e.path" class="dg-edge" marker-end="url(#dg-arrow)" fill="none" />
              <text v-for="e in graphView.edges" :key="`t${e.key}`" :x="e.labelX" :y="e.labelY" class="dg-edge-label" text-anchor="middle">
                {{ e.label }}
              </text>
              <g v-for="n in graphView.nodes" :key="`n${n.state}`" class="dg-node-group">
                <circle :cx="n.x" :cy="n.y" :r="n.r" class="dg-node" :class="{ 'dg-node--out': n.output === 1 }" />
                <text :x="n.x" :y="n.y - 1" class="dg-state" text-anchor="middle">{{ n.state }}</text>
                <text :x="n.x" :y="n.y + 10" class="dg-bits" text-anchor="middle">{{ n.bits }}</text>
              </g>
            </svg>
            <ul class="dg-legend">
              <li><i class="dg-swatch dg-swatch--out" />{{ t("tools.digital-lab.labels.outputOne") }}</li>
              <li><i class="dg-swatch dg-swatch--edge" />{{ t("tools.digital-lab.labels.transition") }}</li>
            </ul>
            <p class="hy-note">{{ t("tools.digital-lab.notes.graph") }}</p>
          </div>

          <div class="dg-side">
            <h3 class="dg-sub">{{ t("tools.digital-lab.labels.result") }}</h3>
            <dl class="hy-kv dg-kv">
              <dt>{{ t("tools.digital-lab.labels.initial") }}</dt>
              <dd><span id="digital-initial" class="hy-code">{{ MACHINES[machineId].initial }}（{{ stateBitsText(MACHINES[machineId].initial, def.stateBits) }}）</span></dd>
              <dt>{{ t("tools.digital-lab.labels.finalState") }}</dt>
              <dd><span id="digital-final-state" class="hy-code">{{ lastTrace.state }}（{{ lastTrace.bits }}）</span></dd>
              <dt>{{ t("tools.digital-lab.labels.finalOutput") }}</dt>
              <dd><span id="digital-final-output" class="hy-code">{{ lastTrace.output }}</span></dd>
              <dt>{{ t("tools.digital-lab.labels.cycles") }}</dt>
              <dd><span id="digital-cycles" class="hy-code">{{ lastTrace.cycles }}</span></dd>
              <dt>{{ t("tools.digital-lab.labels.stateBits") }}</dt>
              <dd><span class="hy-code">{{ def.stateBits }}</span></dd>
            </dl>

            <h3 class="dg-sub dg-sub--gap">{{ t("tools.digital-lab.labels.trace") }}</h3>
            <div class="dg-table-wrap">
              <table id="digital-trace" class="dg-table">
                <thead>
                  <tr>
                    <th>{{ t("tools.digital-lab.labels.cycleShort") }}</th>
                    <th>X</th>
                    <th>{{ t("tools.digital-lab.labels.stateShort") }}</th>
                    <th>{{ t("tools.digital-lab.labels.bitsShort") }}</th>
                    <th>Y</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in traceRows" :key="row.cycle" :class="{ 'dg-row--out': row.output === 1 }">
                    <td>{{ row.cycle }}</td>
                    <td>{{ row.input }}</td>
                    <td class="dg-mono">{{ row.state }}</td>
                    <td class="dg-mono">{{ row.bits }}</td>
                    <td class="dg-mono dg-y">{{ row.output }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="dg-card dg-timing-card">
          <h3 class="dg-sub">{{ t("tools.digital-lab.labels.timing") }}</h3>
          <div class="dg-timing-wrap">
            <svg
              id="digital-timing"
              class="dg-svg dg-timing"
              :viewBox="`0 0 ${timing.width} ${timing.height}`"
              :style="{ minWidth: `${timing.width}px` }"
              role="img"
              :aria-label="t('tools.digital-lab.labels.timing')"
            >
              <text :x="8" :y="timing.rowsY.clock" class="dg-row-label">{{ t("tools.digital-lab.labels.clock") }}</text>
              <text v-if="def.usesInput" :x="8" :y="timing.rowsY.input" class="dg-row-label">{{ t("tools.digital-lab.labels.input") }}</text>
              <text :x="8" :y="timing.rowsY.state" class="dg-row-label">{{ t("tools.digital-lab.labels.state") }}</text>
              <text :x="8" :y="timing.rowsY.output" class="dg-row-label">{{ t("tools.digital-lab.labels.output") }}</text>

              <template v-for="c in timing.cycles" :key="`g${c.key}`">
                <line :x1="c.xm" :y1="8" :x2="c.xm" :y2="timing.height - 4" class="dg-gridline" />
                <text :x="c.xm" :y="11" class="dg-cycle-label" text-anchor="middle">{{ c.key + 1 }}</text>
              </template>

              <path :d="timing.clockPath" class="dg-wave dg-wave--clock" fill="none" />
              <path v-if="def.usesInput" :d="timing.inputPath" class="dg-wave dg-wave--input" fill="none" />

              <template v-for="c in timing.cycles" :key="`b${c.key}`">
                <rect :x="c.x0 + 1.5" :y="timing.stateY.high" :width="busSegWidth()" :height="timing.stateY.low - timing.stateY.high" rx="2" class="dg-bus" :class="{ 'dg-bus--out': c.beforeOut === 1 }" />
                <rect :x="c.xm + 1.5" :y="timing.stateY.high" :width="busSegWidth()" :height="timing.stateY.low - timing.stateY.high" rx="2" class="dg-bus" :class="{ 'dg-bus--out': c.afterOut === 1 }" />
                <text :x="c.x0 + 1.5 + busSegWidth() / 2" :y="timing.stateY.mid + 3.5" class="dg-bus-text" text-anchor="middle">{{ c.beforeState }}</text>
                <text :x="c.xm + 1.5 + busSegWidth() / 2" :y="timing.stateY.mid + 3.5" class="dg-bus-text" text-anchor="middle">{{ c.afterState }}</text>
              </template>

              <path :d="timing.outputPath" class="dg-wave dg-wave--output" fill="none" />
              <template v-for="c in timing.cycles" :key="`x${c.key}`">
                <line :x1="c.xm" :y1="timing.clockY.low" :x2="c.xm" :y2="timing.clockY.low + 4" class="dg-edge-mark" />
              </template>
            </svg>
          </div>
          <p class="hy-note">{{ t("tools.digital-lab.notes.timing") }}</p>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.dg-mono {
  font-family: var(--hy-mono);
}
.dg-pattern-field {
  flex: 1 1 320px;
}
.dg-pattern-actions {
  display: flex;
  align-items: flex-end;
  padding-bottom: 2px;
}
.dg-subnote {
  margin-top: -2px;
}
.dg-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.dg-card {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  padding: 12px 14px;
  min-width: 0;
}
.dg-graph-card {
  flex: 1 1 380px;
}
.dg-side {
  flex: 1 1 260px;
  min-width: 240px;
}
.dg-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 6px;
}
.dg-sub--gap {
  margin-top: 12px;
}
.dg-svg {
  width: 100%;
  height: auto;
  display: block;
}
.dg-graph-card .dg-svg {
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: var(--hy-surface);
  max-width: 460px;
}
.dg-edge {
  stroke: var(--hy-muted);
  stroke-width: 1.3;
}
.dg-arrowhead {
  fill: var(--hy-muted);
}
.dg-edge-label {
  font-size: 9.5px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.dg-node {
  fill: var(--hy-surface);
  stroke: var(--hy-accent);
  stroke-width: 1.8;
}
.dg-node--out {
  fill: #fef3c7;
  stroke: #d97706;
}
.dg-state {
  font-size: 13px;
  font-weight: 700;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.dg-bits {
  font-size: 8px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.dg-legend {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 0;
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--hy-muted);
}
.dg-legend li {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.dg-swatch {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  display: inline-block;
}
.dg-swatch--out {
  background: #fef3c7;
  border: 1.5px solid #d97706;
}
.dg-swatch--edge {
  width: 16px;
  height: 0;
  border-top: 1.5px solid var(--hy-muted);
  border-radius: 0;
}
.dg-kv {
  min-width: 0;
  margin: 0;
}
.dg-table-wrap {
  max-height: 252px;
  overflow: auto;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
}
.dg-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  text-align: center;
  font-family: var(--hy-mono);
}
.dg-table th,
.dg-table td {
  padding: 3px 6px;
  border-bottom: 1px solid var(--hy-border);
}
.dg-table th {
  position: sticky;
  top: 0;
  background: var(--hy-surface);
  color: var(--hy-muted);
  font-weight: 600;
  font-family: inherit;
}
.dg-row--out {
  background: rgba(217, 119, 6, 0.1);
}
.dg-y {
  font-weight: 700;
}
.dg-timing-card {
  margin-top: 14px;
}
.dg-timing-wrap {
  overflow-x: auto;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: var(--hy-surface);
}
.dg-timing {
  display: block;
  max-width: none;
}
.dg-row-label {
  font-size: 10.5px;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.dg-cycle-label {
  font-size: 9px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.dg-gridline {
  stroke: var(--hy-border);
  stroke-width: 0.8;
  stroke-dasharray: 2 3;
}
.dg-wave {
  stroke-width: 1.8;
  stroke-linejoin: round;
}
.dg-wave--clock {
  stroke: #2563eb;
}
.dg-wave--input {
  stroke: #059669;
}
.dg-wave--output {
  stroke: #d97706;
}
.dg-bus {
  fill: var(--hy-surface-2);
  stroke: var(--hy-muted);
  stroke-width: 0.9;
}
.dg-bus--out {
  fill: #fef3c7;
  stroke: #d97706;
}
.dg-bus-text {
  font-size: 10px;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.dg-edge-mark {
  stroke: #2563eb;
  stroke-width: 1.5;
}
@media (max-width: 560px) {
  .dg-layout {
    flex-direction: column;
  }
}
</style>
