<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  buildSupercell,
  cellVolume,
  measureSelection,
  parseStructure,
  type ParsedStructure,
  type Vec3,
} from "@haoyang/science-tools";

const { t } = useI18n();

const SAMPLE_POSCAR = `NaCl conventional cell
5.64
1.0 0.0 0.0
0.0 1.0 0.0
0.0 0.0 1.0
Na Cl
4 4
Direct
0.0 0.0 0.0
0.0 0.5 0.5
0.5 0.0 0.5
0.5 0.5 0.0
0.5 0.0 0.0
0.0 0.5 0.0
0.0 0.0 0.5
0.5 0.5 0.5
`;

const SAMPLE_CIF = `data_NaCl
_cell_length_a 5.64
_cell_length_b 5.64
_cell_length_c 5.64
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
loop_
_symmetry_equiv_pos_as_xyz
'x, y, z'
'x, 1/2+y, 1/2+z'
'1/2+x, y, 1/2+z'
'1/2+x, 1/2+y, z'
loop_
_atom_site_label
_atom_site_type_symbol
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
_atom_site_occupancy
Na1 Na 0 0 0 1
Cl1 Cl 0.5 0 0 1
`;

const text = ref(SAMPLE_POSCAR);
const naInput = ref("1");
const nbInput = ref("1");
const ncInput = ref("1");
const selected = ref<number[]>([]);

const ELEMENT_COLORS: Record<string, string> = {
  H: "#94a3b8",
  C: "#475569",
  N: "#2563eb",
  O: "#dc2626",
  Na: "#2563eb",
  Mg: "#84cc16",
  Al: "#64748b",
  Si: "#7c3aed",
  P: "#d97706",
  S: "#eab308",
  Cl: "#16a34a",
  K: "#7c3aed",
  Ca: "#0891b2",
  Ti: "#64748b",
  Fe: "#b45309",
  Cu: "#c2410c",
  Zn: "#6d28d9",
  Br: "#92400e",
  Ag: "#64748b",
  I: "#7c3aed",
  Ba: "#0e7490",
};
const FALLBACK_COLORS = ["#2563eb", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2", "#be185d", "#4d7c0f"];

function elementColor(element: string, index: number): string {
  return ELEMENT_COLORS[element] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length] ?? "#2563eb";
}

function readDim(textValue: string): number | null {
  const value = textValue.trim();
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= 1 && parsed <= 4 ? parsed : null;
}

interface StructureView {
  error: string;
  structure: ParsedStructure | null;
  dims: [number, number, number];
  baseVolume: number;
}

const structureView = computed<StructureView>(() => {
  const empty: StructureView = { error: "", structure: null, dims: [1, 1, 1], baseVolume: 0 };
  const na = readDim(naInput.value);
  const nb = readDim(nbInput.value);
  const nc = readDim(ncInput.value);
  if (na === null || nb === null || nc === null) return { ...empty, error: t("tools.crystal.dimError") };
  try {
    const base = parseStructure(text.value);
    const structure = buildSupercell(base, na, nb, nc);
    return { error: "", structure, dims: [na, nb, nc], baseVolume: cellVolume(base.cell) };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { ...empty, error: code === "toolarge" ? t("tools.crystal.tooLarge") : t("tools.crystal.parseError") };
  }
});

function rotatePoint(point: readonly number[]): { x: number; y: number; depth: number } {
  const x = point[0] ?? 0;
  const y = point[1] ?? 0;
  const z = point[2] ?? 0;
  const rotX = 0.35;
  const rotY = -0.45;
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y1 = y * cosX - z1 * sinX;
  const depth = y * sinX + z1 * cosX;
  return { x: x1, y: y1, depth };
}

interface ViewAtom {
  index: number;
  element: string;
  sx: number;
  sy: number;
  color: string;
  selected: boolean;
}

interface CellEdge {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const projected = computed<{ atoms: ViewAtom[]; cellEdges: CellEdge[] }>(() => {
  const view = structureView.value;
  const structure = view.structure;
  if (!structure) return { atoms: [], cellEdges: [] };
  const [na, nb, nc] = view.dims;
  const a = structure.cell[0] ?? [0, 0, 0];
  const b = structure.cell[1] ?? [0, 0, 0];
  const c = structure.cell[2] ?? [0, 0, 0];
  const cornersRaw: Vec3[] = [];
  for (let i = 0; i <= 1; i += 1) {
    for (let j = 0; j <= 1; j += 1) {
      for (let k = 0; k <= 1; k += 1) {
        const along = [i * na, j * nb, k * nc];
        cornersRaw.push([
          along[0] * (a[0] ?? 0) + along[1] * (b[0] ?? 0) + along[2] * (c[0] ?? 0),
          along[0] * (a[1] ?? 0) + along[1] * (b[1] ?? 0) + along[2] * (c[1] ?? 0),
          along[0] * (a[2] ?? 0) + along[1] * (b[2] ?? 0) + along[2] * (c[2] ?? 0),
        ]);
      }
    }
  }
  const cornerProjected = cornersRaw.map((point) => rotatePoint(point));
  const atomProjected = structure.atoms.map((atom, index) => ({
    index,
    element: atom.element,
    projected: rotatePoint(atom.cart),
  }));
  const all = [...cornerProjected, ...atomProjected.map((item) => item.projected)];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of all) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);
  const W = 440;
  const H = 360;
  const pad = 28;
  const scale = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanY);
  const offsetX = (W - spanX * scale) / 2 - minX * scale;
  const offsetY = (H - spanY * scale) / 2 + maxY * scale;
  const toX = (x: number): number => offsetX + x * scale;
  const toY = (y: number): number => offsetY - y * scale;
  const cornerScreen = cornerProjected.map((point) => ({ x: toX(point.x), y: toY(point.y) }));
  const cellEdges: CellEdge[] = [];
  for (let i = 0; i < 8; i += 1) {
    for (let j = i + 1; j < 8; j += 1) {
      const diff = i ^ j;
      if (diff !== 0 && (diff & (diff - 1)) === 0) {
        const p1 = cornerScreen[i];
        const p2 = cornerScreen[j];
        if (p1 && p2) {
          cellEdges.push({ key: `${i}-${j}`, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
        }
      }
    }
  }
  const atoms: ViewAtom[] = atomProjected
    .slice()
    .sort((p, q) => p.projected.depth - q.projected.depth)
    .map((item) => ({
      index: item.index,
      element: item.element,
      sx: toX(item.projected.x),
      sy: toY(item.projected.y),
      color: elementColor(item.element, item.index),
      selected: selected.value.includes(item.index),
    }));
  return { atoms, cellEdges };
});

function selectAtom(index: number): void {
  const current = selected.value;
  if (current.includes(index)) {
    selected.value = current.filter((item) => item !== index);
    return;
  }
  if (current.length >= 4) selected.value = [index];
  else selected.value = [...current, index];
}

function clearSelection(): void {
  selected.value = [];
}

function loadSamplePos(): void {
  text.value = SAMPLE_POSCAR;
  selected.value = [];
}

function loadSampleCif(): void {
  text.value = SAMPLE_CIF;
  selected.value = [];
}

const selectedText = computed(() => {
  const structure = structureView.value.structure;
  if (!structure || selected.value.length === 0) return "—";
  return selected.value
    .map((index) => {
      const atom = structure.atoms[index];
      return atom ? `${atom.element}(${index})` : `#${index}`;
    })
    .join(" → ");
});

const measurement = computed(() => {
  const structure = structureView.value.structure;
  if (!structure || selected.value.length < 2) return "—";
  try {
    const result = measureSelection(structure.atoms, selected.value);
    if (!Number.isFinite(result.value)) return "—";
    if (result.kind === "distance") return `${t("tools.crystal.distance")} ${result.value.toFixed(4)} Å`;
    if (result.kind === "angle") return `${t("tools.crystal.angle")} ${result.value.toFixed(4)}°`;
    if (result.kind === "dihedral") return `${t("tools.crystal.dihedral")} ${result.value.toFixed(4)}°`;
    return "—";
  } catch {
    return "—";
  }
});

const elementSummary = computed(() => {
  const structure = structureView.value.structure;
  if (!structure) return "—";
  const counts = new Map<string, number>();
  for (const atom of structure.atoms) counts.set(atom.element, (counts.get(atom.element) ?? 0) + 1);
  return [...counts.entries()].map(([element, count]) => `${element}×${count}`).join("  ");
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.crystal.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.crystal.hint") }}</p>
      <div class="hy-panel__actions xc-actions">
        <button id="crystal-sample-poscar" type="button" class="hy-btn hy-btn--ghost" @click="loadSamplePos">{{ t("tools.crystal.samplePoscar") }}</button>
        <button id="crystal-sample-cif" type="button" class="hy-btn hy-btn--ghost" @click="loadSampleCif">{{ t("tools.crystal.sampleCif") }}</button>
        <button id="crystal-clear" type="button" class="hy-btn hy-btn--ghost" @click="clearSelection">{{ t("tools.crystal.clearSelection") }}</button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="crystal-text">{{ t("tools.crystal.inputLabel") }}</label>
        <textarea id="crystal-text" v-model="text" class="hy-textarea xc-text" rows="10" spellcheck="false" />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain"><label for="crystal-na">{{ t("tools.crystal.fields.na") }}</label><input id="crystal-na" v-model="naInput" class="hy-input xc-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="crystal-nb">{{ t("tools.crystal.fields.nb") }}</label><input id="crystal-nb" v-model="nbInput" class="hy-input xc-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="crystal-nc">{{ t("tools.crystal.fields.nc") }}</label><input id="crystal-nc" v-model="ncInput" class="hy-input xc-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
      </div>
      <p v-if="structureView.error" id="crystal-error" class="hy-error" role="alert">{{ structureView.error }}</p>
      <template v-else-if="structureView.structure">
        <div class="xc-layout">
          <svg id="crystal-svg" class="xc-svg" viewBox="0 0 440 360" role="img" :aria-label="t('tools.crystal.name')">
            <line v-for="edge in projected.cellEdges" :key="edge.key" :x1="edge.x1" :y1="edge.y1" :x2="edge.x2" :y2="edge.y2" class="xc-cell" />
            <g
              v-for="atom in projected.atoms"
              :key="atom.index"
              :data-atom="atom.index"
              class="xc-atom"
              @click="selectAtom(atom.index)"
            >
              <circle :cx="atom.sx" :cy="atom.sy" :r="atom.selected ? 8 : 5.5" :fill="atom.color" :stroke="atom.selected ? '#dc2626' : '#ffffff'" :stroke-width="atom.selected ? 2.2 : 0.8" />
              <text v-if="atom.selected" :x="atom.sx + 10" :y="atom.sy - 7" class="xc-label">{{ atom.element }}({{ atom.index }})</text>
            </g>
          </svg>
          <dl id="crystal-out" class="hy-kv xc-kv">
            <dt>{{ t("tools.crystal.outputs.count") }}</dt>
            <dd><span id="crystal-count" class="hy-code">{{ structureView.structure.atoms.length }}</span></dd>
            <dt>{{ t("tools.crystal.outputs.elements") }}</dt>
            <dd><span id="crystal-elements" class="hy-code">{{ elementSummary }}</span></dd>
            <dt>{{ t("tools.crystal.outputs.dims") }}</dt>
            <dd><span id="crystal-dims" class="hy-code">{{ structureView.dims.join("×") }}</span></dd>
            <dt>{{ t("tools.crystal.outputs.volume") }}</dt>
            <dd><span id="crystal-volume" class="hy-code">{{ Number(structureView.baseVolume.toFixed(4)) }}</span> Å³</dd>
            <dt>{{ t("tools.crystal.outputs.selected") }}</dt>
            <dd><span id="crystal-selected" class="hy-code">{{ selectedText }}</span></dd>
            <dt>{{ t("tools.crystal.outputs.measure") }}</dt>
            <dd><span id="crystal-measure" class="hy-code">{{ measurement }}</span></dd>
          </dl>
        </div>
        <p class="hy-note">{{ t("tools.crystal.measureNote") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.xc-mono,
.xc-text {
  font-family: var(--hy-mono);
}
.xc-text {
  font-size: 12.5px;
  line-height: 1.5;
}
.xc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.xc-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.xc-svg {
  width: 100%;
  max-width: 440px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.xc-cell {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 5 4;
  opacity: 0.55;
}
.xc-atom {
  cursor: pointer;
}
.xc-label {
  font-family: var(--hy-mono);
  font-size: 11px;
  fill: var(--hy-text);
}
.xc-kv {
  min-width: 230px;
  flex: 1 1 240px;
}
</style>
