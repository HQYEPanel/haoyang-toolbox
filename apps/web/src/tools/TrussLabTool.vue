<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  DEFAULT_TRUSS,
  TRUSS_PRESETS,
  TRUSS_PRESET_KEYS,
  solveTruss,
  type TrussPresetKey,
  type TrussResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const preset = ref<TrussPresetKey>(DEFAULT_TRUSS.preset);
const eInput = ref(String(DEFAULT_TRUSS.e));
const areaInput = ref(String(DEFAULT_TRUSS.area));
const factorInput = ref(String(DEFAULT_TRUSS.loadFactor));

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

interface TrussView {
  error: string;
  result: TrussResult | null;
}

const view = computed<TrussView>(() => {
  const e = readNumber(eInput.value);
  const area = readNumber(areaInput.value);
  const factor = readNumber(factorInput.value);
  if (e === null || area === null || factor === null) {
    return { error: t("tools.truss-lab.invalid"), result: null };
  }
  try {
    const geometry = TRUSS_PRESETS[preset.value];
    const result = solveTruss({ ...geometry, e, area, loadFactor: factor });
    return { error: "", result };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return { error: message === "singular" ? t("tools.truss-lab.singular") : t("tools.truss-lab.invalid"), result: null };
  }
});

const W = 560;
const H = 350;
const PAD = 40;

const plot = computed(() => {
  const result = view.value.result;
  const geometry = TRUSS_PRESETS[preset.value];
  if (!result) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const n of geometry.nodes) {
    minX = Math.min(minX, n.x);
    maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y);
    maxY = Math.max(maxY, n.y);
  }
  const spanX = Math.max(0.5, maxX - minX);
  const spanY = Math.max(0.5, maxY - minY);
  const scale = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
  const offsetX = (W - spanX * scale) / 2 - minX * scale;
  const offsetY = (H - spanY * scale) / 2 + maxY * scale;
  const toX = (x: number): number => offsetX + x * scale;
  const toY = (y: number): number => offsetY - y * scale;

  const maxDispM = result.maxDisplacementMm / 1000;
  const deformScale = maxDispM > 0 ? (0.18 * Math.max(spanX, spanY)) / maxDispM : 0;

  const nodePos = new Map<string, { x: number; y: number; ux: number; uy: number }>();
  geometry.nodes.forEach((node, i) => {
    const disp = result.displacements[i]!;
    nodePos.set(node.id, {
      x: node.x,
      y: node.y,
      ux: node.x + disp.ux * deformScale,
      uy: node.y + disp.uy * deformScale,
    });
  });

  let maxAbsForce = 0;
  for (const m of result.memberResults) maxAbsForce = Math.max(maxAbsForce, Math.abs(m.force));

  const members = geometry.members.map((member, i) => {
    const a = nodePos.get(member.a)!;
    const b = nodePos.get(member.b)!;
    const res = result.memberResults[i]!;
    const width = 2 + (maxAbsForce > 0 ? 3.6 * (Math.abs(res.force) / maxAbsForce) : 0);
    return {
      key: `${member.a}-${member.b}`,
      x1: toX(a.x),
      y1: toY(a.y),
      x2: toX(b.x),
      y2: toY(b.y),
      dx1: toX(a.ux),
      dy1: toY(a.uy),
      dx2: toX(b.ux),
      dy2: toY(b.uy),
      state: res.state,
      width,
    };
  });

  const nodes = [...nodePos.entries()].map(([id, p]) => ({
    id,
    x: toX(p.x),
    y: toY(p.y),
    dx: toX(p.ux),
    dy: toY(p.uy),
  }));

  const supports = geometry.supports.map((support) => {
    const p = nodePos.get(support.node)!;
    return { node: support.node, type: support.type, x: toX(p.x), y: toY(p.y) };
  });

  const loads = geometry.loads.map((load, i) => {
    const p = nodePos.get(load.node)!;
    const fx = load.fx * (readNumber(factorInput.value) ?? 1);
    const fy = load.fy * (readNumber(factorInput.value) ?? 1);
    const mag = Math.hypot(fx, fy);
    const nx = toX(p.x);
    const ny = toY(p.y);
    if (mag < 1e-9) return { key: `load${i}`, valid: false, x1: 0, y1: 0, x2: 0, y2: 0, head: "", lx: 0, ly: 0, text: "" };
    const ux = fx / mag;
    const uy = fy / mag;
    const sx = ux;
    const sy = -uy;
    const len = 30;
    const endX = nx - sx * 7;
    const endY = ny - sy * 7;
    const startX = endX - sx * len;
    const startY = endY - sy * len;
    const px = -sy;
    const py = sx;
    const hx1 = endX - sx * 9 + px * 4.5;
    const hy1 = endY - sy * 9 + py * 4.5;
    const hx2 = endX - sx * 9 - px * 4.5;
    const hy2 = endY - sy * 9 - py * 4.5;
    return {
      key: `load${i}`,
      valid: true,
      x1: startX,
      y1: startY,
      x2: endX,
      y2: endY,
      head: `${endX.toFixed(1)},${endY.toFixed(1)} ${hx1.toFixed(1)},${hy1.toFixed(1)} ${hx2.toFixed(1)},${hy2.toFixed(1)}`,
      lx: startX + px * 12,
      ly: startY + py * 12,
      text: `${fmt(mag, 1)} kN`,
    };
  });

  return {
    members,
    nodes,
    supports,
    loads,
    deformScaleLabel: deformScale > 0 ? Math.round(deformScale) : 0,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.truss-lab.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.truss-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="truss-preset">{{ t("tools.truss-lab.fields.preset") }}</label>
          <select id="truss-preset" v-model="preset" class="hy-input tr-mono">
            <option v-for="key in TRUSS_PRESET_KEYS" :key="key" :value="key">
              {{ t(`tools.truss-lab.presets.${key}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="truss-e">{{ t("tools.truss-lab.fields.e") }}</label>
          <input id="truss-e" v-model="eInput" class="hy-input tr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="truss-area">{{ t("tools.truss-lab.fields.area") }}</label>
          <input id="truss-area" v-model="areaInput" class="hy-input tr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="truss-factor">{{ t("tools.truss-lab.fields.loadFactor") }}</label>
          <input id="truss-factor" v-model="factorInput" class="hy-input tr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="truss-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="tr-layout">
          <div class="tr-left">
            <svg id="truss-svg" class="tr-svg" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="t('tools.truss-lab.name')">
              <line v-for="m in plot.members" :key="`u${m.key}`" :x1="m.x1" :y1="m.y1" :x2="m.x2" :y2="m.y2" class="tr-undeformed" />
              <line
                v-for="m in plot.members"
                :key="`d${m.key}`"
                :x1="m.dx1"
                :y1="m.dy1"
                :x2="m.dx2"
                :y2="m.dy2"
                :class="['tr-member', `tr-member--${m.state}`]"
                :stroke-width="m.width"
                stroke-linecap="round"
              />
              <template v-for="s in plot.supports" :key="`s${s.node}`">
                <template v-if="s.type === 'pin'">
                  <polygon :points="`${s.x},${s.y + 5} ${s.x - 10},${s.y + 20} ${s.x + 10},${s.y + 20}`" class="tr-support" />
                  <line :x1="s.x - 14" :y1="s.y + 20" :x2="s.x + 14" :y2="s.y + 20" class="tr-ground" />
                </template>
                <template v-else-if="s.type === 'rollerY'">
                  <polygon :points="`${s.x},${s.y + 5} ${s.x - 8},${s.y + 15} ${s.x + 8},${s.y + 15}`" class="tr-support" />
                  <circle :cx="s.x" :cy="s.y + 20" r="4.5" class="tr-roller" />
                  <line :x1="s.x - 14" :y1="s.y + 25" :x2="s.x + 14" :y2="s.y + 25" class="tr-ground" />
                </template>
                <template v-else>
                  <polygon :points="`${s.x - 5},${s.y} ${s.x - 15},${s.y - 8} ${s.x - 15},${s.y + 8}`" class="tr-support" />
                  <circle :cx="s.x - 20" :cy="s.y" r="4.5" class="tr-roller" />
                  <line :x1="s.x - 25" :y1="s.y - 14" :x2="s.x - 25" :y2="s.y + 14" class="tr-ground" />
                </template>
              </template>
              <circle v-for="n in plot.nodes" :key="`n${n.id}`" :cx="n.dx" :cy="n.dy" r="3.6" class="tr-node" />
              <text v-for="n in plot.nodes" :key="`nl${n.id}`" :x="n.dx + 7" :y="n.dy - 7" class="tr-label">{{ n.id }}</text>
              <template v-for="load in plot.loads" :key="load.key">
                <template v-if="load.valid">
                  <line :x1="load.x1" :y1="load.y1" :x2="load.x2" :y2="load.y2" class="tr-arrow" />
                  <polygon :points="load.head" class="tr-arrowhead" />
                  <text :x="load.lx" :y="load.ly" class="tr-load-label" text-anchor="middle">{{ load.text }}</text>
                </template>
              </template>
            </svg>
            <div class="tr-legend">
              <span><i class="tr-swatch tr-swatch--tension" />{{ t("tools.truss-lab.labels.tension") }}</span>
              <span><i class="tr-swatch tr-swatch--compression" />{{ t("tools.truss-lab.labels.compression") }}</span>
              <span><i class="tr-swatch tr-swatch--zero" />{{ t("tools.truss-lab.labels.zero") }}</span>
              <span><i class="tr-swatch tr-swatch--undeformed" />{{ t("tools.truss-lab.labels.undeformed") }}</span>
            </div>
            <p v-if="plot.deformScaleLabel" class="hy-note">
              {{ t("tools.truss-lab.labels.deformNote", { x: plot.deformScaleLabel }) }}
            </p>
          </div>

          <div class="tr-side">
            <dl class="hy-kv tr-kv">
              <dt>{{ t("tools.truss-lab.labels.maxDisp") }}</dt>
              <dd><span id="truss-maxdisp" class="hy-code">{{ fmt(view.result.maxDisplacementMm, 4) }} mm</span></dd>
              <dt>{{ t("tools.truss-lab.labels.maxTension") }}</dt>
              <dd><span id="truss-maxten" class="hy-code tr-tension-text">{{ fmt(view.result.maxTension, 3) }} kN</span></dd>
              <dt>{{ t("tools.truss-lab.labels.maxCompression") }}</dt>
              <dd><span id="truss-maxcomp" class="hy-code tr-compression-text">{{ fmt(view.result.maxCompression, 3) }} kN</span></dd>
              <dt>{{ t("tools.truss-lab.labels.maxStress") }}</dt>
              <dd><span id="truss-maxstress" class="hy-code">{{ fmt(view.result.maxAbsStressMpa, 3) }} MPa</span></dd>
            </dl>

            <h3 class="tr-sub">{{ t("tools.truss-lab.labels.reactions") }}</h3>
            <table id="truss-reaction-table" class="tr-table">
              <thead>
                <tr>
                  <th>{{ t("tools.truss-lab.labels.node") }}</th>
                  <th>Fx (kN)</th>
                  <th>Fy (kN)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in view.result.reactions" :key="`r${r.node}`">
                  <td>{{ r.node }}</td>
                  <td>{{ fmt(r.fx, 2) }}</td>
                  <td>{{ fmt(r.fy, 2) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <h3 class="tr-sub">{{ t("tools.truss-lab.labels.memberTable") }}</h3>
        <div class="tr-table-wrap">
          <table id="truss-member-table" class="tr-table">
            <thead>
              <tr>
                <th>{{ t("tools.truss-lab.labels.member") }}</th>
                <th>{{ t("tools.truss-lab.labels.length") }}</th>
                <th>{{ t("tools.truss-lab.labels.force") }}</th>
                <th>{{ t("tools.truss-lab.labels.stress") }}</th>
                <th>{{ t("tools.truss-lab.labels.state") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(m, i) in view.result.memberResults" :key="`m${i}`">
                <td class="tr-mono">{{ m.a }}–{{ m.b }}</td>
                <td>{{ fmt(m.length, 3) }} m</td>
                <td class="tr-mono" :class="m.state === 'tension' ? 'tr-tension-text' : m.state === 'compression' ? 'tr-compression-text' : ''">
                  {{ fmt(m.force, 3) }}
                </td>
                <td>{{ fmt(m.stress, 2) }} MPa</td>
                <td>{{ t(`tools.truss-lab.labels.states.${m.state}`) }}</td>
              </tr>
            </tbody>
          </table>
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
.tr-left {
  flex: 1 1 420px;
  min-width: 280px;
}
.tr-side {
  flex: 0 1 230px;
  min-width: 200px;
}
.tr-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.tr-undeformed {
  stroke: var(--hy-muted);
  stroke-width: 1;
  stroke-dasharray: 4 3;
  opacity: 0.55;
}
.tr-member {
  transition: stroke-width 0.1s linear;
}
.tr-member--tension {
  stroke: #dc2626;
}
.tr-member--compression {
  stroke: #2563eb;
}
.tr-member--zero {
  stroke: var(--hy-muted);
}
.tr-support {
  fill: var(--hy-surface);
  stroke: var(--hy-text);
  stroke-width: 1.6;
}
.tr-roller {
  fill: var(--hy-surface);
  stroke: var(--hy-text);
  stroke-width: 1.4;
}
.tr-ground {
  stroke: var(--hy-text);
  stroke-width: 1.6;
}
.tr-node {
  fill: var(--hy-surface);
  stroke: var(--hy-text);
  stroke-width: 1.6;
}
.tr-label {
  font-size: 10.5px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.tr-arrow {
  stroke: #d97706;
  stroke-width: 2;
}
.tr-arrowhead {
  fill: #d97706;
}
.tr-load-label {
  font-size: 10px;
  fill: #b45309;
  font-family: var(--hy-mono);
  font-weight: 700;
}
.tr-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--hy-muted);
}
.tr-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.tr-swatch {
  width: 16px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.tr-swatch--tension {
  background: #dc2626;
}
.tr-swatch--compression {
  background: #2563eb;
}
.tr-swatch--zero {
  background: var(--hy-muted);
}
.tr-swatch--undeformed {
  background: transparent;
  border-top: 2px dashed var(--hy-muted);
  height: 0;
}
.tr-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.tr-sub {
  font-size: 13.5px;
  font-weight: 600;
  margin: 12px 0 6px;
}
.tr-table-wrap {
  max-height: 230px;
  overflow: auto;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
}
.tr-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  text-align: center;
}
.tr-table th,
.tr-table td {
  padding: 4px 8px;
  border-bottom: 1px solid var(--hy-border);
}
.tr-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
  position: sticky;
  top: 0;
}
.tr-tension-text {
  color: #dc2626;
  font-weight: 600;
}
.tr-compression-text {
  color: #2563eb;
  font-weight: 600;
}
@media (max-width: 560px) {
  .tr-layout {
    flex-direction: column;
  }
}
</style>
