<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveAssignment,
  type AssignmentInput,
  type AssignmentResult,
  type AssignmentSense,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface HgPreset {
  key: "small" | "standard" | "profit" | "large";
  sense: AssignmentSense;
  costs: number[][];
}

const PRESETS: HgPreset[] = [
  {
    key: "small",
    sense: "min",
    costs: [
      [7, 2, 9],
      [4, 6, 3],
      [8, 5, 4],
    ],
  },
  {
    key: "standard",
    sense: "min",
    costs: [
      [4, 2, 8, 3],
      [3, 6, 5, 7],
      [9, 4, 3, 6],
      [5, 7, 2, 8],
    ],
  },
  {
    key: "profit",
    sense: "max",
    costs: [
      [12, 7, 9, 8],
      [8, 11, 6, 10],
      [14, 9, 12, 7],
      [6, 10, 8, 11],
    ],
  },
  {
    key: "large",
    sense: "min",
    costs: [
      [10, 5, 13, 15, 16],
      [3, 9, 18, 13, 6],
      [10, 7, 2, 2, 12],
      [7, 11, 9, 7, 12],
      [7, 9, 10, 4, 12],
    ],
  },
];

const LETTERS = ["A", "B", "C", "D", "E", "F"];

const n = ref(4);
const sense = ref<AssignmentSense>("min");
const grid = ref<string[][]>(PRESETS[1]!.costs.map((row) => row.map(String)));

const indices = computed(() => Array.from({ length: n.value }, (_, i) => i));
const labels = computed(() => indices.value.map((i) => ({ i, label: LETTERS[i] ?? "?" })));

function applyPreset(preset: HgPreset): void {
  n.value = preset.costs.length;
  sense.value = preset.sense;
  grid.value = preset.costs.map((row) => row.map(String));
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.sense === sense.value &&
      p.costs.length === n.value &&
      p.costs.every((row, r) =>
        row.every((value, c) => String(value) === (grid.value[r]?.[c] ?? "").trim()),
      ),
  );
  return match?.key ?? "";
});

function onSizeChange(event: Event): void {
  const target = event.target as HTMLSelectElement;
  const next = Number(target.value);
  if (!Number.isInteger(next) || next < 3 || next > 6) return;
  const rows: string[][] = [];
  for (let r = 0; r < next; r += 1) {
    const row: string[] = [];
    for (let c = 0; c < next; c += 1) {
      row.push(grid.value[r]?.[c] ?? "0");
    }
    rows.push(row);
  }
  n.value = next;
  grid.value = rows;
}

function cellValue(r: number, c: number): string {
  return grid.value[r]?.[c] ?? "";
}

function onCellInput(r: number, c: number, event: Event): void {
  const target = event.target as HTMLInputElement;
  const rows = grid.value.map((row) => row.slice());
  if (!rows[r]) rows[r] = [];
  rows[r]![c] = target.value;
  grid.value = rows;
}

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

interface HgView {
  error: string;
  result: AssignmentResult | null;
}

const view = computed<HgView>(() => {
  const costs: number[][] = [];
  for (let r = 0; r < n.value; r += 1) {
    const row: number[] = [];
    for (let c = 0; c < n.value; c += 1) {
      const raw = (grid.value[r]?.[c] ?? "").trim();
      const value = Number(raw);
      if (!raw || !Number.isFinite(value)) {
        return { error: t("tools.hungarian-lab.invalid"), result: null };
      }
      row.push(value);
    }
    costs.push(row);
  }
  const input: AssignmentInput = { costs, sense: sense.value };
  try {
    return { error: "", result: solveAssignment(input) };
  } catch {
    return { error: t("tools.hungarian-lab.invalid"), result: null };
  }
});

const selectedSet = computed(() => {
  const r = view.value.result;
  if (!r) return new Set<string>();
  return new Set(r.assignment.map((col, row) => `${row}-${col}`));
});

function isSelected(r: number, c: number): boolean {
  return selectedSet.value.has(`${r}-${c}`);
}

const assignPairs = computed(() => {
  const r = view.value.result;
  if (!r) return [];
  return r.assignment.map((col, row) => ({
    row,
    rowLabel: LETTERS[row] ?? "?",
    colLabel: LETTERS[col] ?? "?",
    value: r.selected[row] ?? 0,
  }));
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.hungarian-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`hg-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.hungarian-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.hungarian-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain hg-select-field">
          <label for="hg-size">{{ t("tools.hungarian-lab.labels.size") }}</label>
          <select id="hg-size" class="hy-input hg-select" :value="n" @change="onSizeChange">
            <option v-for="size in [3, 4, 5, 6]" :key="size" :value="size">{{ size }} × {{ size }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain hg-select-field">
          <label for="hg-sense">{{ t("tools.hungarian-lab.labels.sense") }}</label>
          <select id="hg-sense" v-model="sense" class="hy-input hg-select">
            <option value="min">{{ t("tools.hungarian-lab.senses.min") }}</option>
            <option value="max">{{ t("tools.hungarian-lab.senses.max") }}</option>
          </select>
        </div>
      </div>

      <div class="hg-layout">
        <div class="hg-main">
          <div
            id="hg-matrix"
            class="hg-grid"
            :style="{ gridTemplateColumns: `auto repeat(${n}, minmax(46px, 1fr))` }"
          >
            <span class="hg-corner" />
            <span v-for="col in labels" :key="`ch${col.i}`" class="hg-head">{{ col.label }}</span>
            <template v-for="row in labels" :key="`row${row.i}`">
              <span class="hg-head hg-head--row">{{ row.label }}</span>
              <input
                v-for="col in labels"
                :id="`hg-cell-${row.i}-${col.i}`"
                :key="`cell${row.i}-${col.i}`"
                :value="cellValue(row.i, col.i)"
                class="hy-input hg-cell"
                :class="{ 'hg-cell--selected': isSelected(row.i, col.i) }"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                spellcheck="false"
                @input="onCellInput(row.i, col.i, $event)"
              />
            </template>
          </div>
          <p class="hy-note">{{ t("tools.hungarian-lab.notes.matrix") }}</p>
          <p v-if="view.error" id="hg-error" class="hy-error" role="alert">{{ view.error }}</p>
        </div>

        <div class="hg-side">
          <h3 class="hg-sub">{{ t("tools.hungarian-lab.labels.result") }}</h3>
          <dl class="hy-kv hg-kv">
            <dt>{{ t("tools.hungarian-lab.labels.objective") }}</dt>
            <dd><span id="hg-objective" class="hy-code">{{ t(`tools.hungarian-lab.senses.${sense}`) }}</span></dd>
            <dt>{{ t("tools.hungarian-lab.labels.total") }}</dt>
            <dd><span id="hg-total" class="hy-code">{{ view.result ? fmt(view.result.totalCost, 2) : "—" }}</span></dd>
          </dl>
          <template v-if="view.result">
            <h3 class="hg-sub">{{ t("tools.hungarian-lab.labels.assignment") }}</h3>
            <p id="hg-assign" class="hg-assign-line hy-code">{{ assignPairs.map((p) => `${p.rowLabel}→${p.colLabel}`).join(", ") }}</p>
            <table class="hg-table">
              <thead>
                <tr>
                  <th>{{ t("tools.hungarian-lab.labels.row") }}</th>
                  <th>{{ t("tools.hungarian-lab.labels.col") }}</th>
                  <th>{{ t("tools.hungarian-lab.labels.cellValue") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in assignPairs" :key="`pair${p.row}`">
                  <td>{{ p.rowLabel }}</td>
                  <td>{{ p.colLabel }}</td>
                  <td class="hg-num">{{ fmt(p.value, 2) }}</td>
                </tr>
              </tbody>
            </table>
          </template>
          <p class="hy-note">{{ t("tools.hungarian-lab.notes.result") }}</p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hg-select-field {
  flex: 0 0 auto;
  min-width: 128px;
}
.hg-select {
  font-family: var(--hy-mono);
}
.hg-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  align-items: flex-start;
}
.hg-main {
  flex: 1 1 360px;
  min-width: 270px;
}
.hg-side {
  flex: 0 0 250px;
  min-width: 220px;
}
.hg-grid {
  display: grid;
  gap: 6px;
  align-items: center;
  max-width: 560px;
  padding: 12px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface-2);
}
.hg-corner {
  width: 22px;
  height: 22px;
}
.hg-head {
  text-align: center;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--hy-muted);
  font-family: var(--hy-mono);
}
.hg-head--row {
  text-align: left;
  padding-right: 2px;
}
.hg-cell {
  width: 100%;
  min-width: 0;
  text-align: right;
  font-family: var(--hy-mono);
  padding: 6px 7px;
}
.hg-cell--selected {
  border-color: #2563eb;
  background: color-mix(in srgb, #2563eb 12%, transparent);
  box-shadow: inset 0 0 0 1px #2563eb;
  font-weight: 700;
}
.hg-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.hg-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.hg-kv dt,
.hg-kv dd {
  white-space: nowrap;
}
.hg-assign-line {
  margin: 0 0 8px;
  font-size: 13px;
  line-height: 1.5;
  white-space: normal;
  word-break: break-word;
}
.hg-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  margin-bottom: 8px;
}
.hg-table th,
.hg-table td {
  text-align: left;
  padding: 4px 8px 4px 0;
  border-bottom: 1px solid var(--hy-border);
}
.hg-table th {
  font-size: 12px;
  color: var(--hy-muted);
  font-weight: 600;
}
.hg-num {
  font-family: var(--hy-mono);
  text-align: right;
}
@media (max-width: 560px) {
  .hg-layout {
    flex-direction: column;
  }
  .hg-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
