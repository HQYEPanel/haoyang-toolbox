<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  minimizeLogic,
  parseMinterms,
  type LogicImplicant,
  type LogicResult,
  type LogicVarCount,
} from "@haoyang/science-tools";

const { t } = useI18n();

const vars = ref<LogicVarCount>(3);
const mintermInput = ref("3, 5, 6, 7");

const VAR_NAMES = ["A", "B", "C", "D"] as const;
const VAR_OPTIONS: LogicVarCount[] = [2, 3, 4];
const TERM_COLORS = ["#2563eb", "#059669", "#d97706", "#dc2626", "#7c3aed", "#0891b2", "#be185d", "#4d7c0f"];

interface Preset {
  key: "majority" | "parity" | "maj4";
  vars: LogicVarCount;
  minterms: string;
}

const PRESETS: Preset[] = [
  { key: "majority", vars: 3, minterms: "3, 5, 6, 7" },
  { key: "parity", vars: 3, minterms: "1, 2, 4, 7" },
  { key: "maj4", vars: 4, minterms: "7, 11, 13, 14, 15" },
];

const activePreset = computed(() => {
  const normalized = parseSafe(mintermInput.value, vars.value);
  const match = PRESETS.find((p) => p.vars === vars.value && normalized !== null && normalized === p.minterms.replace(/\s+/g, ""));
  return match?.key ?? "";
});

function parseSafe(text: string, count: LogicVarCount): string | null {
  try {
    return parseMinterms(text, count).join(",");
  } catch {
    return null;
  }
}

function applyPreset(preset: Preset): void {
  vars.value = preset.vars;
  mintermInput.value = preset.minterms;
}

const view = computed<{ error: string; result: LogicResult | null }>(() => {
  try {
    const minterms = parseMinterms(mintermInput.value, vars.value);
    return { error: "", result: minimizeLogic(vars.value, minterms) };
  } catch {
    return { error: t("tools.logic-lab.invalid"), result: null };
  }
});

function literalList(term: LogicImplicant): string[] {
  const out: string[] = [];
  for (let bit = vars.value - 1; bit >= 0; bit -= 1) {
    const flag = 1 << bit;
    if (term.mask & flag) {
      const name = VAR_NAMES[vars.value - 1 - bit]!;
      out.push(term.value & flag ? name : `${name}'`);
    }
  }
  return out;
}

function termFill(terms: number[]): string {
  if (terms.length === 0) return "transparent";
  return TERM_COLORS[terms[0]! % TERM_COLORS.length]!;
}

const kmapView = computed(() => {
  const result = view.value.result;
  if (!result) return null;
  const kmap = result.kmap;
  const cell = 56;
  const left = 52;
  const top = 44;
  const cols = kmap.colLabels.length;
  const rows = kmap.rowLabels.length;
  const rowBits = result.vars === 4 ? 2 : 1;
  return {
    cell,
    left,
    top,
    width: left + cols * cell + 14,
    height: top + rows * cell + 12,
    cols,
    rows,
    rowVars: VAR_NAMES.slice(0, rowBits).join(""),
    colVars: VAR_NAMES.slice(rowBits, result.vars).join(""),
    rowLabels: kmap.rowLabels,
    colLabels: kmap.colLabels,
    cells: kmap.cells,
  };
});

const gateDiagram = computed(() => {
  const result = view.value.result;
  if (!result) return null;
  const constant = result.expression === "1" || result.expression === "0" ? result.expression : null;
  const terms = result.cover.map((term) => ({
    expression: term.expression,
    literals: literalList(term),
  }));
  const rowH = 44;
  const top = 22;
  const height = Math.max(64, top + Math.max(1, terms.length) * rowH + 14);
  const rows = terms.map((term, i) => ({ ...term, y: top + i * rowH + rowH / 2 }));
  return {
    constant,
    rows,
    height,
    busX: 322,
    orX: 350,
    outX: 436,
    firstY: rows.length > 0 ? rows[0]!.y : height / 2,
    lastY: rows.length > 0 ? rows[rows.length - 1]!.y : height / 2,
    midY: rows.length > 0 ? (rows[0]!.y + rows[rows.length - 1]!.y) / 2 : height / 2,
    multiple: rows.length > 1,
  };
});

function fmtCellIndex(value: number): string {
  return String(value);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.logic-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`logic-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.logic-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.logic-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="logic-vars">{{ t("tools.logic-lab.fields.vars") }}</label>
          <select id="logic-vars" v-model.number="vars" class="hy-input lg-mono">
            <option v-for="n in VAR_OPTIONS" :key="n" :value="n">
              {{ t("tools.logic-lab.varsOption", { n }) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain lg-minterms">
          <label for="logic-minterms">{{ t("tools.logic-lab.fields.minterms") }}</label>
          <input
            id="logic-minterms"
            v-model="mintermInput"
            class="hy-input lg-mono"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            :placeholder="t('tools.logic-lab.fields.mintermsPlaceholder')"
          />
        </div>
      </div>

      <p v-if="view.error" id="logic-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && kmapView && gateDiagram">
        <div class="lg-summary">
          <div class="lg-expr-box">
            <span class="lg-sub">{{ t("tools.logic-lab.labels.expression") }}</span>
            <code id="logic-expr" class="lg-expr">{{ view.result.expression }}</code>
          </div>
          <dl class="hy-kv lg-kv">
            <dt>{{ t("tools.logic-lab.labels.literalCount") }}</dt>
            <dd><span id="logic-literals" class="hy-code">{{ view.result.literalCount }}</span></dd>
            <dt>{{ t("tools.logic-lab.labels.gateCount") }}</dt>
            <dd>
              <span id="logic-gates" class="hy-code">
                {{ t("tools.logic-lab.gateText", { nNot: view.result.gates.not, nAnd: view.result.gates.and, nOr: view.result.gates.or }) }}
              </span>
            </dd>
          </dl>
        </div>

        <div class="lg-grid">
          <div class="lg-card">
            <h3 class="lg-sub">{{ t("tools.logic-lab.labels.kmap") }}</h3>
            <svg id="logic-kmap" class="lg-svg" :viewBox="`0 0 ${kmapView.width} ${kmapView.height}`" role="img" :aria-label="t('tools.logic-lab.labels.kmap')">
              <text :x="kmapView.left - 26" :y="kmapView.top - 22" class="lg-var" text-anchor="middle">{{ kmapView.rowVars }}</text>
              <text :x="kmapView.left + (kmapView.cols * kmapView.cell) / 2" :y="kmapView.top - 22" class="lg-var" text-anchor="middle">{{ kmapView.colVars }}</text>
              <text v-for="(label, c) in kmapView.colLabels" :key="`cl${c}`" :x="kmapView.left + c * kmapView.cell + kmapView.cell / 2" :y="kmapView.top - 8" class="lg-label" text-anchor="middle">
                {{ label }}
              </text>
              <text v-for="(label, r) in kmapView.rowLabels" :key="`rl${r}`" :x="kmapView.left - 10" :y="kmapView.top + r * kmapView.cell + kmapView.cell / 2 + 4" class="lg-label" text-anchor="end">
                {{ label }}
              </text>
              <template v-for="(row, r) in kmapView.cells" :key="`r${r}`">
                <template v-for="(cell, c) in row" :key="`c${r}-${c}`">
                  <g :data-minterm="cell.index" :data-value="cell.value">
                    <rect
                      :x="kmapView.left + c * kmapView.cell"
                      :y="kmapView.top + r * kmapView.cell"
                      :width="kmapView.cell"
                      :height="kmapView.cell"
                      :fill="termFill(cell.terms)"
                      :fill-opacity="cell.terms.length ? 0.22 : 1"
                      class="lg-cell"
                    />
                    <text :x="kmapView.left + c * kmapView.cell + kmapView.cell / 2" :y="kmapView.top + r * kmapView.cell + kmapView.cell / 2 + 6" class="lg-val" text-anchor="middle">
                      {{ cell.value }}
                    </text>
                    <text :x="kmapView.left + c * kmapView.cell + 5" :y="kmapView.top + r * kmapView.cell + 12" class="lg-idx">
                      {{ fmtCellIndex(cell.index) }}
                    </text>
                  </g>
                </template>
              </template>
            </svg>
            <p class="hy-note">{{ t("tools.logic-lab.notes.kmap") }}</p>
          </div>

          <div class="lg-card">
            <h3 class="lg-sub">{{ t("tools.logic-lab.labels.gates") }}</h3>
            <svg id="logic-gates" class="lg-svg" :viewBox="`0 0 470 ${gateDiagram.height}`" role="img" :aria-label="t('tools.logic-lab.labels.gates')">
              <template v-if="gateDiagram.constant !== null">
                <rect x="156" y="18" width="64" height="30" rx="6" class="lg-box" />
                <text x="188" y="38" class="lg-gate-text" text-anchor="middle">{{ gateDiagram.constant }}</text>
                <line x1="220" y1="33" x2="420" y2="33" class="lg-wire" />
                <circle cx="424" cy="33" r="3.5" class="lg-out" />
                <text x="438" y="38" class="lg-var">Y</text>
              </template>
              <template v-else>
                <template v-for="(row, i) in gateDiagram.rows" :key="`t${i}`">
                  <template v-for="(lit, j) in row.literals" :key="`l${i}-${j}`">
                    <rect :x="16 + j * 32" :y="row.y - 12" width="28" height="24" rx="8" class="lg-lit" />
                    <text :x="30 + j * 32" :y="row.y + 4" class="lg-lit-text" text-anchor="middle">{{ lit }}</text>
                    <line :x1="44 + j * 32" :y1="row.y" :x2="186" :y2="row.y" class="lg-wire" />
                  </template>
                  <rect x="186" :y="row.y - 15" width="54" height="30" rx="8" class="lg-box" />
                  <text x="213" :y="row.y + 4" class="lg-gate-text" text-anchor="middle">AND</text>
                  <line x1="240" :y1="row.y" :x2="gateDiagram.busX" :y2="row.y" class="lg-wire" />
                </template>
                <line
                  v-if="gateDiagram.multiple"
                  :x1="gateDiagram.busX"
                  :y1="gateDiagram.firstY"
                  :x2="gateDiagram.busX"
                  :y2="gateDiagram.lastY"
                  class="lg-wire"
                />
                <template v-if="gateDiagram.multiple">
                  <line :x1="gateDiagram.busX" :y1="gateDiagram.midY" :x2="gateDiagram.orX" :y2="gateDiagram.midY" class="lg-wire" />
                  <rect :x="gateDiagram.orX" :y="gateDiagram.midY - 15" width="52" height="30" rx="8" class="lg-box lg-box--or" />
                  <text :x="gateDiagram.orX + 26" :y="gateDiagram.midY + 4" class="lg-gate-text" text-anchor="middle">OR</text>
                  <line :x1="gateDiagram.orX + 52" :y1="gateDiagram.midY" :x2="gateDiagram.outX" :y2="gateDiagram.midY" class="lg-wire" />
                </template>
                <template v-else>
                  <line :x1="gateDiagram.busX" :y1="gateDiagram.firstY" :x2="gateDiagram.outX" :y2="gateDiagram.firstY" class="lg-wire" />
                </template>
                <circle :cx="gateDiagram.outX + 4" :cy="gateDiagram.midY" r="3.5" class="lg-out" />
                <text :x="gateDiagram.outX + 16" :y="gateDiagram.midY + 5" class="lg-var">Y</text>
              </template>
            </svg>
            <ul class="lg-term-list">
              <li v-for="(term, i) in view.result.cover" :key="`tc${i}`">
                <span class="lg-swatch" :style="{ background: TERM_COLORS[i % TERM_COLORS.length] }" />
                <code class="hy-code">{{ term.expression }}</code>
                <span class="lg-muted">{{ t("tools.logic-lab.labels.covers", { minterms: term.covered.join(", ") }) }}</span>
              </li>
              <li v-if="view.result.cover.length === 0" class="lg-muted">{{ t("tools.logic-lab.labels.noTerms") }}</li>
            </ul>
            <p class="hy-note">{{ t("tools.logic-lab.notes.gates") }}</p>
          </div>
        </div>

        <div class="lg-card lg-card--wide">
          <h3 class="lg-sub">{{ t("tools.logic-lab.labels.truthTable") }}</h3>
          <div class="lg-table-wrap">
            <table class="lg-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th v-for="(name, i) in VAR_NAMES.slice(0, vars)" :key="`vh${i}`">{{ name }}</th>
                  <th>Y</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in view.result.rows" :key="row.index" :class="{ 'lg-row--on': row.output === '1', 'lg-row--dc': row.output === 'x' }">
                  <td class="lg-idx-cell">{{ row.index }}</td>
                  <td v-for="(bit, i) in row.bits" :key="`vb${i}`">{{ bit }}</td>
                  <td class="lg-y">{{ row.output }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="hy-note">{{ t("tools.logic-lab.notes.truth") }}</p>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.lg-mono {
  font-family: var(--hy-mono);
}
.lg-minterms {
  flex: 1 1 280px;
}
.lg-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  margin: 4px 0 12px;
}
.lg-expr-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 14px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  flex: 1 1 280px;
}
.lg-expr {
  font-family: var(--hy-mono);
  font-size: 17px;
  font-weight: 700;
  color: var(--hy-accent);
  word-break: break-word;
}
.lg-kv {
  flex: 0 1 280px;
  min-width: 0;
  margin: 0;
}
.lg-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 14px;
}
.lg-card {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  padding: 12px 14px;
  min-width: 0;
}
.lg-card--wide {
  margin-top: 14px;
}
.lg-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 6px;
}
.lg-svg {
  width: 100%;
  height: auto;
  display: block;
}
.lg-cell {
  stroke: var(--hy-border);
  stroke-width: 1;
}
.lg-val {
  font-size: 18px;
  font-weight: 700;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.lg-idx {
  font-size: 9.5px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.lg-label {
  font-size: 11px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.lg-var {
  font-size: 12px;
  font-weight: 700;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.lg-wire {
  stroke: var(--hy-muted);
  stroke-width: 1.6;
}
.lg-box {
  fill: var(--hy-surface);
  stroke: var(--hy-accent);
  stroke-width: 1.8;
}
.lg-box--or {
  stroke: #d97706;
}
.lg-gate-text {
  font-size: 11px;
  font-weight: 700;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
}
.lg-lit {
  fill: var(--hy-surface);
  stroke: #059669;
  stroke-width: 1.4;
}
.lg-lit-text {
  font-size: 12px;
  font-weight: 700;
  fill: #059669;
  font-family: var(--hy-mono);
}
.lg-out {
  fill: var(--hy-accent);
}
.lg-term-list {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
}
.lg-term-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.lg-swatch {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  display: inline-block;
  flex: 0 0 auto;
}
.lg-muted {
  color: var(--hy-muted);
}
.lg-table-wrap {
  max-height: 230px;
  overflow: auto;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
}
.lg-table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--hy-mono);
  font-size: 12.5px;
  text-align: center;
}
.lg-table th,
.lg-table td {
  padding: 3px 8px;
  border-bottom: 1px solid var(--hy-border);
}
.lg-table th {
  position: sticky;
  top: 0;
  background: var(--hy-surface);
  color: var(--hy-muted);
  font-weight: 600;
}
.lg-row--on {
  background: rgba(37, 99, 235, 0.08);
}
.lg-row--dc {
  background: rgba(217, 119, 6, 0.08);
}
.lg-y {
  font-weight: 700;
}
.lg-idx-cell {
  color: var(--hy-muted);
}
@media (max-width: 560px) {
  .lg-grid {
    grid-template-columns: 1fr;
  }
}
</style>
