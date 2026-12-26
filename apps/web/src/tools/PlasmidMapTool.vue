<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  SAMPLE_PLASMID_FEATURES,
  SAMPLE_PLASMID_NAME,
  analyzePlasmid,
  positionAngle,
  samplePlasmidSequence,
  type Feature,
  type PlasmidAnalysis,
} from "@haoyang/science-tools";

const { t } = useI18n();

const nameInput = ref(SAMPLE_PLASMID_NAME);
const seqInput = ref(samplePlasmidSequence());
const featInput = ref(SAMPLE_PLASMID_FEATURES);
const selected = ref("");

const view = computed<{ error: string; data: PlasmidAnalysis | null }>(() => {
  try {
    return { error: "", data: analyzePlasmid(seqInput.value, featInput.value) };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    const key = code === "empty" || code === "invalid" || code === "toolarge" ? code : "invalid";
    return { error: t(`tools.plasmid-map.seqErrors.${key}`), data: null };
  }
});

watch(
  () => view.value.data,
  (data) => {
    if (!data) return;
    if (!data.features.some((feature) => feature.name === selected.value)) selected.value = "";
  }
);

const selectedFeature = computed<Feature | null>(() => {
  const data = view.value.data;
  if (!data) return null;
  return data.features.find((feature) => feature.name === selected.value) ?? null;
});

const selectedColor = computed(() => {
  const data = view.value.data;
  const feature = selectedFeature.value;
  if (!data || !feature) return "transparent";
  const index = data.features.findIndex((item) => item.name === feature.name);
  return FEATURE_COLORS[Math.max(0, index) % FEATURE_COLORS.length] as string;
});

// 绘图几何
const W = 520;
const H = 520;
const CX = 260;
const CY = 252;
const R_BACKBONE = 150;
const R_FEATURE = 161;
const R_SITE_LABEL_NEAR = 186;
const R_SITE_LABEL_FAR = 201;

function polar(radius: number, angle: number): { x: number; y: number } {
  return { x: CX + radius * Math.cos(angle), y: CY + radius * Math.sin(angle) };
}

function arcPath(radius: number, a0: number, a1: number): string {
  const s = polar(radius, a0);
  const e = polar(radius, a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${s.x.toFixed(2)},${s.y.toFixed(2)} A${radius},${radius} 0 ${large} 1 ${e.x.toFixed(2)},${e.y.toFixed(2)}`;
}

function arrowPoints(radius: number, angle: number, clockwise: boolean): string {
  const half = 5.6;
  const tipAngle = angle + (clockwise ? 6 : -6) / radius;
  const baseAngle = angle + (clockwise ? -5 : 5) / radius;
  const tip = polar(radius, tipAngle);
  const base = polar(radius, baseAngle);
  const perp = { x: Math.cos(baseAngle) * half, y: Math.sin(baseAngle) * half };
  const p1 = { x: base.x + perp.x, y: base.y + perp.y };
  const p2 = { x: base.x - perp.x, y: base.y - perp.y };
  return `${tip.x.toFixed(2)},${tip.y.toFixed(2)} ${p1.x.toFixed(2)},${p1.y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
}

const FEATURE_COLORS = ["#2563eb", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#0891b2", "#db2777", "#84cc16"];

interface FeatureShape {
  feature: Feature;
  color: string;
  arc: string;
  arrow: string;
}

const shapes = computed<FeatureShape[]>(() => {
  const data = view.value.data;
  if (!data) return [];
  return data.features.map((feature, index) => {
    const start = positionAngle(feature.start, data.length);
    let end = positionAngle(feature.end, data.length);
    while (end <= start) end += Math.PI * 2;
    if (end - start > Math.PI * 2) end = start + Math.PI * 2 - 0.001;
    const clockwise = feature.strand === "+";
    return {
      feature,
      color: FEATURE_COLORS[index % FEATURE_COLORS.length] as string,
      arc: arcPath(R_FEATURE, start, end),
      arrow: arrowPoints(R_FEATURE, clockwise ? end : start, clockwise),
    };
  });
});

const siteShapes = computed(() => {
  const data = view.value.data;
  if (!data) return [];
  return data.sites.map((site, index) => {
    const angle = positionAngle(site.position, data.length);
    const inner = polar(R_BACKBONE - 9, angle);
    const outer = polar(R_BACKBONE + 22, angle);
    const labelRadius = index % 2 === 0 ? R_SITE_LABEL_NEAR : R_SITE_LABEL_FAR;
    const label = polar(labelRadius, angle);
    return {
      key: `${site.enzyme}-${site.position}-${site.strand}`,
      enzyme: site.enzyme,
      position: site.position,
      strand: site.strand,
      x1: inner.x,
      y1: inner.y,
      x2: outer.x,
      y2: outer.y,
      lx: label.x,
      ly: label.y,
      text: `${site.enzyme} ${site.position}`,
    };
  });
});

const bpTicks = computed(() => {
  const data = view.value.data;
  if (!data) return [];
  const length = data.length;
  const stepRaw = length / 24;
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(1, stepRaw))));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= stepRaw) ?? stepRaw;
  const ticks: { pos: number; major: boolean; x1: number; y1: number; x2: number; y2: number; lx: number; ly: number }[] = [];
  for (let pos = 1; pos <= length; pos += step) {
    const angle = positionAngle(pos, length);
    const a = polar(R_BACKBONE, angle);
    const b = polar(R_BACKBONE + 6, angle);
    const major = Math.abs((pos - 1) % (step * 5)) < 1e-6;
    const label = polar(R_BACKBONE - 13, angle);
    ticks.push({ pos, major, x1: a.x, y1: a.y, x2: b.x, y2: b.y, lx: label.x, ly: label.y });
  }
  return ticks;
});

function fmtGc(value: number): string {
  return value.toFixed(2);
}

function featDetail(feature: Feature): string {
  const wrap = feature.wraps ? ` · ${t("tools.plasmid-map.labels.wrapsDetail")}` : "";
  return `${feature.start}–${feature.end} · ${feature.length} bp · ${feature.strand}${wrap}`;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.plasmid-map.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.plasmid-map.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="plasmid-name">{{ t("tools.plasmid-map.fields.name") }}</label>
          <input id="plasmid-name" v-model="nameInput" class="hy-input pl-mono" type="text" autocomplete="off" spellcheck="false" />
        </div>
      </div>
      <div class="pl-inputs">
        <div class="hy-field hy-field--plain">
          <label for="plasmid-seq">{{ t("tools.plasmid-map.fields.sequence") }}</label>
          <textarea id="plasmid-seq" v-model="seqInput" class="hy-input pl-mono pl-seq" rows="4" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="plasmid-feats">{{ t("tools.plasmid-map.fields.features") }}</label>
          <textarea id="plasmid-feats" v-model="featInput" class="hy-input pl-mono pl-feats" rows="4" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="plasmid-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.data">
        <div class="pl-layout">
          <div class="pl-map-wrap">
            <svg id="plasmid-svg" class="pl-svg" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="t('tools.plasmid-map.labels.map')">
              <circle :cx="CX" :cy="CY" :r="R_BACKBONE" class="pl-backbone" />
              <circle :cx="CX" :cy="CY" :r="R_BACKBONE - 14" class="pl-inner" />
              <g v-for="tick in bpTicks" :key="`tick-${tick.pos}`">
                <line :x1="tick.x1" :y1="tick.y1" :x2="tick.x2" :y2="tick.y2" class="pl-tick" :class="{ 'pl-tick--major': tick.major }" />
                <text v-if="tick.major" :x="tick.lx" :y="tick.ly + 3" class="pl-bp" text-anchor="middle">{{ tick.pos }}</text>
              </g>
              <g
                v-for="shape in shapes"
                :key="shape.feature.name"
                class="pl-feature"
                :class="{ 'pl-feature--active': selected === shape.feature.name }"
                :data-feature="shape.feature.name"
                role="button"
                tabindex="0"
                @click="selected = shape.feature.name"
                @keydown.enter="selected = shape.feature.name"
              >
                <title>{{ shape.feature.name }} · {{ featDetail(shape.feature) }}</title>
                <path :d="shape.arc" fill="none" :stroke="shape.color" stroke-width="12" stroke-linecap="butt" />
                <polygon :points="shape.arrow" :fill="shape.color" />
              </g>
              <g v-for="site in siteShapes" :key="site.key">
                <line :x1="site.x1" :y1="site.y1" :x2="site.x2" :y2="site.y2" class="pl-site" />
                <text :x="site.lx" :y="site.ly + 3" class="pl-site-label" text-anchor="middle">{{ site.text }}</text>
              </g>
              <text :x="CX" :y="CY - 14" class="pl-center-name" text-anchor="middle">{{ nameInput.trim() || "DNA" }}</text>
              <text :x="CX" :y="CY + 8" class="pl-center-meta" text-anchor="middle">{{ view.data.length }} bp</text>
              <text :x="CX" :y="CY + 26" class="pl-center-meta" text-anchor="middle">GC {{ fmtGc(view.data.gcPercent) }}%</text>
            </svg>
          </div>

          <div class="pl-side">
            <h3 class="pl-sub">{{ t("tools.plasmid-map.labels.meta") }}</h3>
            <dl class="hy-kv pl-kv">
              <dt>{{ t("tools.plasmid-map.labels.length") }}</dt>
              <dd><span id="plasmid-len" class="hy-code">{{ view.data.length }}</span></dd>
              <dt>{{ t("tools.plasmid-map.labels.gc") }}</dt>
              <dd><span id="plasmid-gc" class="hy-code">{{ fmtGc(view.data.gcPercent) }}</span></dd>
              <dt>{{ t("tools.plasmid-map.labels.sites") }}</dt>
              <dd><span id="plasmid-sites" class="hy-code">{{ view.data.sites.length }}</span></dd>
              <dt>{{ t("tools.plasmid-map.labels.features") }}</dt>
              <dd><span id="plasmid-feat-count" class="hy-code">{{ view.data.features.length }}</span></dd>
              <dt>{{ t("tools.plasmid-map.labels.overlaps") }}</dt>
              <dd>
                <span v-if="view.data.overlaps.length === 0" id="plasmid-overlaps" class="hy-code">{{ t("tools.plasmid-map.labels.noOverlap") }}</span>
                <span v-else id="plasmid-overlaps" class="hy-code pl-warn">
                  <template v-for="(o, i) in view.data.overlaps" :key="`${o.a}-${o.b}`">{{ i > 0 ? "、" : "" }}{{ o.a }} ↔ {{ o.b }}</template>
                </span>
              </dd>
            </dl>

            <div id="plasmid-detail" class="pl-detail">
              <template v-if="selectedFeature">
                <span class="pl-dot" :style="{ background: selectedColor }" />
                <strong>{{ selectedFeature.name }}</strong>
                <span class="hy-code">{{ featDetail(selectedFeature) }}</span>
              </template>
              <span v-else class="hy-note">{{ t("tools.plasmid-map.labels.noneSelected") }}</span>
            </div>

            <p v-if="view.data.featureErrors.length > 0" id="plasmid-feat-errors" class="hy-error" role="alert">
              {{ t("tools.plasmid-map.labels.errors") }}：<template v-for="(err, i) in view.data.featureErrors" :key="`${err.line}-${err.code}`">
                {{ i > 0 ? "；" : "" }}{{ t("tools.plasmid-map.labels.line", { n: err.line }) }} · {{ t(`tools.plasmid-map.featErrors.${err.code}`) }}
              </template>
            </p>

            <h3 class="pl-sub">{{ t("tools.plasmid-map.labels.sites") }}</h3>
            <div class="pl-site-list">
              <span v-for="site in view.data.sites" :key="`${site.enzyme}-${site.position}-${site.strand}`" class="pl-site-chip hy-code">
                {{ site.enzyme }} {{ site.position }}{{ site.strand }}
              </span>
              <span v-if="view.data.sites.length === 0" class="hy-note">—</span>
            </div>
          </div>
        </div>

        <h3 class="pl-sub">{{ t("tools.plasmid-map.labels.features") }}</h3>
        <table class="hy-table pl-table">
          <thead>
            <tr>
              <th>{{ t("tools.plasmid-map.labels.nameCol") }}</th>
              <th>{{ t("tools.plasmid-map.labels.startCol") }}</th>
              <th>{{ t("tools.plasmid-map.labels.endCol") }}</th>
              <th>{{ t("tools.plasmid-map.labels.strandCol") }}</th>
              <th>{{ t("tools.plasmid-map.labels.lenCol") }}</th>
              <th>{{ t("tools.plasmid-map.labels.wrapsCol") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="shape in shapes"
              :key="shape.feature.name"
              class="pl-row"
              :class="{ 'pl-row--active': selected === shape.feature.name }"
              :data-feature="shape.feature.name"
              @click="selected = shape.feature.name"
            >
              <td><span class="pl-dot" :style="{ background: shape.color }" />{{ shape.feature.name }}</td>
              <td class="hy-code">{{ shape.feature.start }}</td>
              <td class="hy-code">{{ shape.feature.end }}</td>
              <td class="hy-code">{{ shape.feature.strand }}</td>
              <td class="hy-code">{{ shape.feature.length }}</td>
              <td>{{ shape.feature.wraps ? t("tools.plasmid-map.labels.yes") : t("tools.plasmid-map.labels.no") }}</td>
            </tr>
          </tbody>
        </table>
        <p class="hy-note">{{ t("tools.plasmid-map.note") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pl-mono {
  font-family: var(--hy-mono);
}
.pl-seq,
.pl-feats {
  min-height: 92px;
  resize: vertical;
  font-size: 12px;
  line-height: 1.5;
  word-break: break-all;
}
.pl-inputs {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 12px;
}
.pl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  margin-top: 6px;
}
.pl-map-wrap {
  flex: 0 1 460px;
  min-width: 300px;
}
.pl-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.pl-backbone {
  fill: none;
  stroke: var(--hy-muted);
  stroke-width: 2.2;
}
.pl-inner {
  fill: none;
  stroke: var(--hy-border);
  stroke-width: 1;
  stroke-dasharray: 3 4;
}
.pl-tick {
  stroke: var(--hy-muted);
  stroke-width: 0.8;
}
.pl-tick--major {
  stroke-width: 1.6;
}
.pl-bp {
  font-size: 9px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.pl-feature {
  cursor: pointer;
  outline: none;
}
.pl-feature:hover path,
.pl-feature--active path {
  stroke-width: 15;
}
.pl-feature:focus-visible path {
  stroke-dasharray: 4 3;
}
.pl-site {
  stroke: #dc2626;
  stroke-width: 1.2;
}
.pl-site-label {
  font-size: 10px;
  fill: #b91c1c;
  font-family: var(--hy-mono);
}
.pl-center-name {
  font-size: 15px;
  font-weight: 700;
  fill: var(--hy-text);
}
.pl-center-meta {
  font-size: 11.5px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.pl-side {
  flex: 1 1 280px;
  min-width: 260px;
}
.pl-sub {
  margin: 8px 0 6px;
  font-size: 14px;
  font-weight: 600;
}
.pl-kv {
  min-width: 0;
}
.pl-warn {
  color: #b45309;
  white-space: normal;
}
.pl-detail {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 10px 0;
  padding: 8px 10px;
  border: 1px dashed var(--hy-border);
  border-radius: 8px;
  font-size: 12.5px;
  min-height: 22px;
}
.pl-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 3px;
  margin-right: 6px;
  vertical-align: -1px;
}
.pl-site-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pl-site-chip {
  font-size: 11.5px;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--hy-surface-2);
  border: 1px solid var(--hy-border);
  white-space: nowrap;
}
.pl-table {
  width: 100%;
  font-size: 12.5px;
}
.pl-row {
  cursor: pointer;
}
.pl-row--active {
  background: var(--hy-surface-2);
}
@media (max-width: 640px) {
  .pl-inputs {
    grid-template-columns: 1fr;
  }
}
</style>
