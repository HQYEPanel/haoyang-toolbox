<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  project3D,
  project4D,
  rotate4D,
  sliceTesseractAtW,
  tesseractGeometry,
  torusHorizontalSection,
  torusPoint,
  torusSurfaceArea,
  torusVolume,
} from "@haoyang/science-tools";

const { t } = useI18n();
const tab = ref<"hyper" | "torus">("hyper");
const GEO = tesseractGeometry();

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 4): string {
  return Number(value.toFixed(digits)).toString();
}

// ---------------- 四维超立方体 ----------------
const xwInput = ref("30");
const yzInput = ref("0");
const sliceInput = ref("0");
const distanceInput = ref("3.5");

interface HyperEdge {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface HyperView {
  error: string;
  edges: HyperEdge[];
  sliceNodes: Array<{ x: number; y: number; key: number }>;
  sliceCount: number;
  totalVertices: number;
  totalEdges: number;
  angleText: string;
}

const hyperView = computed<HyperView>(() => {
  const xw = readNumber(xwInput.value);
  const yz = readNumber(yzInput.value);
  const w0 = readNumber(sliceInput.value);
  const dist = readNumber(distanceInput.value);
  const empty: HyperView = {
    error: "",
    edges: [],
    sliceNodes: [],
    sliceCount: 0,
    totalVertices: GEO.vertices.length,
    totalEdges: GEO.edges.length,
    angleText: "",
  };
  if ([xw, yz, w0, dist].some((value) => value === null) || (dist as number) <= 0) {
    return { ...empty, error: t("tools.geometry.hyperInvalid") };
  }
  const rad = Math.PI / 180;
  try {
    const rotated = rotate4D(GEO.vertices, { xw: (xw as number) * rad, yz: (yz as number) * rad });
    const projected = project4D(rotated, { distance: dist as number });
    const slice = sliceTesseractAtW(rotated, w0 as number);
    const sliceProjected = slice.map((point) => project3D([point.x, point.y, point.z], 0.35, -0.5));
    const all = [...projected, ...sliceProjected];
    const maxAbs = Math.max(0.5, ...all.map((point) => Math.max(Math.abs(point.x), Math.abs(point.y))));
    const scale = 160 / maxAbs;
    const cx = 210;
    const cy = 188;
    const tx = (x: number): number => cx + x * scale;
    const ty = (y: number): number => cy - y * scale;
    const vertices = projected.map((point) => ({ x: tx(point.x), y: ty(point.y) }));
    const edges: HyperEdge[] = GEO.edges.map(([a, b]) => ({
      key: `${a}-${b}`,
      x1: vertices[a]?.x ?? cx,
      y1: vertices[a]?.y ?? cy,
      x2: vertices[b]?.x ?? cx,
      y2: vertices[b]?.y ?? cy,
    }));
    return {
      error: "",
      edges,
      sliceNodes: sliceProjected.map((point, index) => ({ x: tx(point.x), y: ty(point.y), key: index })),
      sliceCount: slice.length,
      totalVertices: GEO.vertices.length,
      totalEdges: GEO.edges.length,
      angleText: `${fmt(xw as number)}°, ${fmt(yz as number)}°`,
    };
  } catch {
    return { ...empty, error: t("tools.geometry.hyperInvalid") };
  }
});

// ---------------- 三维环面 ----------------
const majorInput = ref("1.2");
const minorInput = ref("0.45");
const heightInput = ref("0");

interface TorusView {
  error: string;
  wirePaths: string[];
  sectionPaths: string[];
  kindText: string;
  radiiText: string;
  volumeText: string;
  areaText: string;
}

const torusView = computed<TorusView>(() => {
  const empty: TorusView = {
    error: "",
    wirePaths: [],
    sectionPaths: [],
    kindText: "",
    radiiText: "—",
    volumeText: "—",
    areaText: "—",
  };
  const major = readNumber(majorInput.value);
  const minor = readNumber(minorInput.value);
  const height = readNumber(heightInput.value);
  if (major === null || minor === null || height === null || major <= 0 || minor <= 0 || minor >= major) {
    return { ...empty, error: t("tools.geometry.torusInvalid") };
  }
  const section = torusHorizontalSection(major, minor, height);
  const rotX = 1.02;
  const rotY = -0.5;
  const rawLines: Array<Array<{ x: number; y: number }>> = [];
  const uLines = 24;
  const vLines = 16;
  const vSamples = 20;
  const uSamples = 26;
  for (let ui = 0; ui < uLines; ui += 1) {
    const u = (2 * Math.PI * ui) / uLines;
    const line: Array<{ x: number; y: number }> = [];
    for (let vi = 0; vi <= vSamples; vi += 1) {
      const v = (2 * Math.PI * vi) / vSamples;
      const point = torusPoint(u, v, major, minor);
      line.push(project3D(point, rotX, rotY));
    }
    rawLines.push(line);
  }
  for (let vi = 0; vi < vLines; vi += 1) {
    const v = (2 * Math.PI * vi) / vLines;
    const line: Array<{ x: number; y: number }> = [];
    for (let ui = 0; ui <= uSamples; ui += 1) {
      const u = (2 * Math.PI * ui) / uSamples;
      const point = torusPoint(u, v, major, minor);
      line.push(project3D(point, rotX, rotY));
    }
    rawLines.push(line);
  }
  const sectionLines: Array<Array<{ x: number; y: number }>> = section.radii.map((radius) => {
    const line: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= 64; i += 1) {
      const angle = (2 * Math.PI * i) / 64;
      line.push(project3D([radius * Math.cos(angle), radius * Math.sin(angle), height], rotX, rotY));
    }
    return line;
  });
  const allPoints = [...rawLines.flat(), ...sectionLines.flat()];
  let maxAbsX = 0.5;
  let maxAbsY = 0.5;
  for (const point of allPoints) {
    maxAbsX = Math.max(maxAbsX, Math.abs(point.x));
    maxAbsY = Math.max(maxAbsY, Math.abs(point.y));
  }
  const scale = Math.min(165 / maxAbsX, 155 / maxAbsY);
  const cx = 210;
  const cy = 190;
  const toPath = (line: Array<{ x: number; y: number }>): string =>
    line
      .map((point, index) => `${index === 0 ? "M" : "L"}${(cx + point.x * scale).toFixed(2)},${(cy - point.y * scale).toFixed(2)}`)
      .join("");
  const kindText =
    section.kind === "two"
      ? t("tools.geometry.sectionTwo")
      : section.kind === "tangent"
        ? t("tools.geometry.sectionTangent")
        : t("tools.geometry.sectionNone");
  return {
    error: "",
    wirePaths: rawLines.map(toPath),
    sectionPaths: sectionLines.map(toPath),
    kindText,
    radiiText: section.radii.length > 0 ? section.radii.map((radius) => fmt(radius)).join(", ") : "—",
    volumeText: fmt(torusVolume(major, minor)),
    areaText: fmt(torusSurfaceArea(major, minor)),
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.geometry.name") }}</h2>
        <div class="hy-chips">
          <button id="geo-tab-hyper" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'hyper' }" @click="tab = 'hyper'">{{ t("tools.geometry.tabs.hyper") }}</button>
          <button id="geo-tab-torus" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'torus' }" @click="tab = 'torus'">{{ t("tools.geometry.tabs.torus") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.geometry.hint") }}</p>

      <template v-if="tab === 'hyper'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain"><label for="geo-xw">{{ t("tools.geometry.fields.xw") }}</label><input id="geo-xw" v-model="xwInput" class="hy-input gm-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="geo-yz">{{ t("tools.geometry.fields.yz") }}</label><input id="geo-yz" v-model="yzInput" class="hy-input gm-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="geo-w">{{ t("tools.geometry.fields.sliceW") }}</label><input id="geo-w" v-model="sliceInput" class="hy-input gm-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="geo-dist">{{ t("tools.geometry.fields.distance") }}</label><input id="geo-dist" v-model="distanceInput" class="hy-input gm-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        </div>
        <p v-if="hyperView.error" id="geo-error" class="hy-error" role="alert">{{ hyperView.error }}</p>
        <template v-else>
          <div class="gm-layout">
            <svg id="geo-hyper-svg" class="gm-svg" viewBox="0 0 420 380" role="img" :aria-label="t('tools.geometry.tabs.hyper')">
              <line v-for="edge in hyperView.edges" :key="edge.key" :x1="edge.x1" :y1="edge.y1" :x2="edge.x2" :y2="edge.y2" class="gm-edge" />
              <circle v-for="(node, index) in hyperView.sliceNodes" :key="node.key" :cx="node.x" :cy="node.y" r="5" class="gm-slice" :data-slice="index" />
            </svg>
            <dl id="geo-hyper-out" class="hy-kv gm-kv">
              <dt>{{ t("tools.geometry.outputs.vertices") }}</dt>
              <dd><span id="geo-vertices" class="hy-code">{{ hyperView.totalVertices }}</span></dd>
              <dt>{{ t("tools.geometry.outputs.edges") }}</dt>
              <dd><span id="geo-edges" class="hy-code">{{ hyperView.totalEdges }}</span></dd>
              <dt>{{ t("tools.geometry.outputs.sliceCount") }}</dt>
              <dd><span id="geo-slice-count" class="hy-code">{{ hyperView.sliceCount }}</span></dd>
              <dt>{{ t("tools.geometry.outputs.angles") }}</dt>
              <dd><span id="geo-angles" class="hy-code">{{ hyperView.angleText }}</span></dd>
            </dl>
          </div>
          <p class="hy-note">{{ t("tools.geometry.hyperNote") }}</p>
        </template>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain"><label for="geo-major">{{ t("tools.geometry.fields.major") }}</label><input id="geo-major" v-model="majorInput" class="hy-input gm-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="geo-minor">{{ t("tools.geometry.fields.minor") }}</label><input id="geo-minor" v-model="minorInput" class="hy-input gm-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="geo-h">{{ t("tools.geometry.fields.height") }}</label><input id="geo-h" v-model="heightInput" class="hy-input gm-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        </div>
        <p v-if="torusView.error" id="geo-error" class="hy-error" role="alert">{{ torusView.error }}</p>
        <template v-else>
          <div class="gm-layout">
            <svg id="geo-torus-svg" class="gm-svg" viewBox="0 0 420 380" role="img" :aria-label="t('tools.geometry.tabs.torus')">
              <path v-for="(d, index) in torusView.wirePaths" :key="`w${index}`" :d="d" class="gm-wire" fill="none" />
              <path v-for="(d, index) in torusView.sectionPaths" :key="`s${index}`" :d="d" class="gm-section" fill="none" />
            </svg>
            <dl id="geo-torus-out" class="hy-kv gm-kv">
              <dt>{{ t("tools.geometry.outputs.sectionKind") }}</dt>
              <dd><span id="geo-section-kind" class="hy-code">{{ torusView.kindText }}</span></dd>
              <dt>{{ t("tools.geometry.outputs.sectionRadii") }}</dt>
              <dd><span id="geo-section-radii" class="hy-code">{{ torusView.radiiText }}</span></dd>
              <dt>{{ t("tools.geometry.outputs.volume") }}</dt>
              <dd><span id="geo-volume" class="hy-code">{{ torusView.volumeText }}</span></dd>
              <dt>{{ t("tools.geometry.outputs.area") }}</dt>
              <dd><span id="geo-area" class="hy-code">{{ torusView.areaText }}</span></dd>
            </dl>
          </div>
          <p class="hy-note">{{ t("tools.geometry.torusNote") }}</p>
        </template>
      </template>
    </section>
  </div>
</template>

<style scoped>
.gm-mono {
  font-family: var(--hy-mono);
}
.gm-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.gm-svg {
  width: 100%;
  max-width: 420px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.gm-edge {
  stroke: var(--hy-accent);
  stroke-width: 1.2;
  opacity: 0.75;
}
.gm-slice {
  fill: #dc2626;
  stroke: #ffffff;
  stroke-width: 1;
}
.gm-wire {
  stroke: var(--hy-accent);
  stroke-width: 0.7;
  opacity: 0.45;
}
.gm-section {
  stroke: #dc2626;
  stroke-width: 2;
}
.gm-kv {
  min-width: 210px;
}
</style>
