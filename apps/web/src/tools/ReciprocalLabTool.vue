<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  braggTwoTheta,
  brillouinZone,
  dSpacing,
  latticeFromParameters,
  listReflections,
  project3D,
  reciprocalLattice,
  type Reflection,
} from "@haoyang/science-tools";

const { t } = useI18n();

const aInput = ref("5");
const bInput = ref("5");
const cInput = ref("5");
const alphaInput = ref("90");
const betaInput = ref("90");
const gammaInput = ref("90");
const wavelengthInput = ref("1.5406");
const hInput = ref("1");
const kInput = ref("1");
const lInput = ref("1");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function readInt(text: string): number | null {
  const value = text.trim();
  if (!/^-?\d+$/.test(value)) return null;
  return Number(value);
}

function fmt(value: number, digits = 4): string {
  return Number(value.toFixed(digits)).toString();
}

interface PeakRow {
  key: string;
  hkl: string;
  d: string;
  twoTheta: string;
}

interface RecipView {
  error: string;
  volumeText: string;
  reciprocalVolumeText: string;
  dText: string;
  twoThetaText: string;
  peakCount: number;
  peaks: PeakRow[];
  facesCount: number;
  verticesCount: number;
  bzVolumeText: string;
  basisText: string;
  polygons: string[];
}

const view = computed<RecipView>(() => {
  const empty: RecipView = {
    error: "",
    volumeText: "—",
    reciprocalVolumeText: "—",
    dText: "—",
    twoThetaText: "—",
    peakCount: 0,
    peaks: [],
    facesCount: 0,
    verticesCount: 0,
    bzVolumeText: "—",
    basisText: "—",
    polygons: [],
  };
  const a = readNumber(aInput.value);
  const b = readNumber(bInput.value);
  const c = readNumber(cInput.value);
  const alpha = readNumber(alphaInput.value);
  const beta = readNumber(betaInput.value);
  const gamma = readNumber(gammaInput.value);
  const wavelength = readNumber(wavelengthInput.value);
  const h = readInt(hInput.value);
  const k = readInt(kInput.value);
  const l = readInt(lInput.value);
  if ([a, b, c, alpha, beta, gamma, wavelength].some((value) => value === null) || h === null || k === null || l === null) {
    return { ...empty, error: t("tools.reciprocal.invalid") };
  }
  try {
    const cell = latticeFromParameters(a as number, b as number, c as number, alpha as number, beta as number, gamma as number);
    const rl = reciprocalLattice(cell);
    const d = dSpacing(cell, h, k, l);
    const twoTheta = braggTwoTheta(wavelength as number, d);
    const reflections: Reflection[] = listReflections(cell, wavelength as number, { maxIndex: 3, maxTwoTheta: 90, limit: 20 });
    const zone = brillouinZone(cell, 3);
    const projectedFaces = zone.faces.map((face) =>
      face.vertices.map((vertex) => project3D([vertex.x, vertex.y, vertex.z], 0.45, -0.55))
    );
    const all = projectedFaces.flat();
    const maxAbs = Math.max(1e-6, ...all.map((point) => Math.max(Math.abs(point.x), Math.abs(point.y))));
    const scale = 158 / maxAbs;
    const cx = 210;
    const cy = 188;
    const polygons = projectedFaces.map((face) =>
      face.map((point) => `${(cx + point.x * scale).toFixed(2)},${(cy - point.y * scale).toFixed(2)}`).join(" ")
    );
    const basisText = rl.reciprocal
      .map((vector, index) => `b${index + 1} = (${vector.map((value) => fmt(value, 3)).join(", ")})`)
      .join("  ");
    return {
      error: "",
      volumeText: fmt(rl.volume, 4),
      reciprocalVolumeText: fmt(rl.reciprocalVolume, 4),
      dText: fmt(d, 4),
      twoThetaText: twoTheta === null ? "—" : `${fmt(twoTheta, 2)}°`,
      peakCount: reflections.length,
      peaks: reflections.map((item) => ({
        key: `${item.h},${item.k},${item.l}`,
        hkl: `${item.h} ${item.k} ${item.l}`,
        d: fmt(item.d, 4),
        twoTheta: fmt(item.twoTheta, 2),
      })),
      facesCount: zone.faces.length,
      verticesCount: zone.vertices.length,
      bzVolumeText: fmt(zone.volume, 4),
      basisText,
      polygons,
    };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { ...empty, error: code === "toolarge" ? t("tools.reciprocal.tooLarge") : t("tools.reciprocal.invalid") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.reciprocal.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.reciprocal.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain"><label for="recip-a">a（Å）</label><input id="recip-a" v-model="aInput" class="hy-input rc-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="recip-b">b（Å）</label><input id="recip-b" v-model="bInput" class="hy-input rc-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="recip-c">c（Å）</label><input id="recip-c" v-model="cInput" class="hy-input rc-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="recip-alpha">α（°）</label><input id="recip-alpha" v-model="alphaInput" class="hy-input rc-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="recip-beta">β（°）</label><input id="recip-beta" v-model="betaInput" class="hy-input rc-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="recip-gamma">γ（°）</label><input id="recip-gamma" v-model="gammaInput" class="hy-input rc-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="recip-lambda">λ（Å）</label><input id="recip-lambda" v-model="wavelengthInput" class="hy-input rc-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="recip-h">h</label><input id="recip-h" v-model="hInput" class="hy-input rc-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="recip-k">k</label><input id="recip-k" v-model="kInput" class="hy-input rc-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
        <div class="hy-field hy-field--plain"><label for="recip-l">l</label><input id="recip-l" v-model="lInput" class="hy-input rc-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
      </div>
      <p v-if="view.error" id="recip-error" class="hy-error" role="alert">{{ view.error }}</p>
      <template v-else>
        <div class="rc-layout">
          <svg class="rc-svg" viewBox="0 0 420 380" role="img" :aria-label="t('tools.reciprocal.tabs.bz')">
            <polygon v-for="(points, index) in view.polygons" :key="index" :points="points" class="rc-face" />
          </svg>
          <dl id="recip-out" class="hy-kv rc-kv">
            <dt>{{ t("tools.reciprocal.outputs.cellVolume") }}</dt>
            <dd><span id="recip-vol" class="hy-code">{{ view.volumeText }}</span> Å³</dd>
            <dt>{{ t("tools.reciprocal.outputs.reciprocalVolume") }}</dt>
            <dd><span id="recip-rvol" class="hy-code">{{ view.reciprocalVolumeText }}</span> Å⁻³</dd>
            <dt>d({{ hInput || "h" }} {{ kInput || "k" }} {{ lInput || "l" }})</dt>
            <dd><span id="recip-d" class="hy-code">{{ view.dText }}</span> Å</dd>
            <dt>2θ</dt>
            <dd><span id="recip-two" class="hy-code">{{ view.twoThetaText }}</span></dd>
            <dt>{{ t("tools.reciprocal.outputs.faces") }}</dt>
            <dd><span id="recip-faces" class="hy-code">{{ view.facesCount }}</span></dd>
            <dt>{{ t("tools.reciprocal.outputs.vertices") }}</dt>
            <dd><span id="recip-verts" class="hy-code">{{ view.verticesCount }}</span></dd>
            <dt>{{ t("tools.reciprocal.outputs.bzVolume") }}</dt>
            <dd><span id="recip-bzvol" class="hy-code">{{ view.bzVolumeText }}</span> Å⁻³</dd>
          </dl>
        </div>
        <p id="recip-basis" class="hy-note rc-basis">{{ view.basisText }}</p>
        <p class="hy-note">{{ t("tools.reciprocal.bzNote") }}</p>
        <table id="recip-peaks" class="hy-table rc-table">
          <thead>
            <tr>
              <th>h k l</th>
              <th>d（Å）</th>
              <th>2θ（°）</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="peak in view.peaks" :key="peak.key">
              <td><code class="hy-code">{{ peak.hkl }}</code></td>
              <td><code class="hy-code">{{ peak.d }}</code></td>
              <td><code class="hy-code">{{ peak.twoTheta }}</code></td>
            </tr>
          </tbody>
        </table>
        <p class="hy-note">{{ t("tools.reciprocal.peakNote", { count: view.peakCount }) }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.rc-mono {
  font-family: var(--hy-mono);
}
.rc-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.rc-svg {
  width: 100%;
  max-width: 420px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.rc-face {
  fill: var(--hy-accent);
  fill-opacity: 0.08;
  stroke: var(--hy-accent);
  stroke-width: 1.3;
  stroke-linejoin: round;
}
.rc-kv {
  min-width: 240px;
  flex: 1 1 250px;
}
.rc-basis {
  font-family: var(--hy-mono);
  font-size: 12px;
  word-break: break-word;
}
.rc-table {
  margin-top: 8px;
  max-width: 520px;
  font-size: 13px;
}
</style>
