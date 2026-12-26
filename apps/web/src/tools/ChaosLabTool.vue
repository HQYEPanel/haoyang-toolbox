<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  downsampleSeries,
  integrateLorenz,
  mandelbrotField,
  type LorenzRun,
} from "@haoyang/science-tools";

const { t } = useI18n();
const tab = ref<"lorenz" | "mandelbrot">("lorenz");

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

// ---------------- Lorenz ----------------
const sigmaInput = ref("10");
const rhoInput = ref("28");
const betaInput = ref("2.6666667");
const x0Input = ref("0.1");
const y0Input = ref("0");
const z0Input = ref("0");
const tEndInput = ref("30");
const toleranceInput = ref("0.0005");

function fmt(value: number, digits = 4): string {
  return Number(value.toFixed(digits)).toString();
}

interface LorenzView {
  error: string;
  data: LorenzRun | null;
  path: string;
  start: { x: number; y: number } | null;
  end: { x: number; y: number } | null;
}

const lorenzView = computed<LorenzView>(() => {
  const sigma = readNumber(sigmaInput.value);
  const rho = readNumber(rhoInput.value);
  const beta = readNumber(betaInput.value);
  const x0 = readNumber(x0Input.value);
  const y0 = readNumber(y0Input.value);
  const z0 = readNumber(z0Input.value);
  const tEnd = readNumber(tEndInput.value);
  const tolerance = readNumber(toleranceInput.value);
  if ([sigma, rho, beta, x0, y0, z0, tEnd, tolerance].some((value) => value === null)) {
    return { error: t("tools.chaos.invalid"), data: null, path: "", start: null, end: null };
  }
  try {
    const data = integrateLorenz({
      initial: { x: x0 as number, y: y0 as number, z: z0 as number },
      params: { sigma: sigma as number, rho: rho as number, beta: beta as number },
      tEnd: tEnd as number,
      tolerance: tolerance as number,
    });
    const sampled = downsampleSeries(data.points, 1600);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const point of sampled) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minZ = Math.min(minZ, point.z);
      maxZ = Math.max(maxZ, point.z);
    }
    const spanX = Math.max(1e-9, maxX - minX);
    const spanZ = Math.max(1e-9, maxZ - minZ);
    const W = 520;
    const H = 360;
    const pad = 24;
    const scale = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanZ);
    const offsetX = (W - spanX * scale) / 2 - minX * scale;
    const offsetY = (H - spanZ * scale) / 2 + maxZ * scale;
    const toX = (x: number): number => offsetX + x * scale;
    const toY = (z: number): number => offsetY - z * scale;
    const path = sampled
      .map((point, index) => `${index === 0 ? "M" : "L"}${toX(point.x).toFixed(2)},${toY(point.z).toFixed(2)}`)
      .join("");
    const first = sampled[0];
    const last = sampled[sampled.length - 1];
    return {
      error: "",
      data,
      path,
      start: first ? { x: toX(first.x), y: toY(first.z) } : null,
      end: last ? { x: toX(last.x), y: toY(last.z) } : null,
    };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return {
      error: code === "toolarge" ? t("tools.chaos.tooLarge") : t("tools.chaos.invalid"),
      data: null,
      path: "",
      start: null,
      end: null,
    };
  }
});

// ---------------- Mandelbrot ----------------
const maxIterInput = ref("80");
const canvasRef = ref<HTMLCanvasElement | null>(null);
const mbStats = ref<{ escaped: number; inside: number; total: number; maxIter: number } | null>(null);
const mbError = ref("");
const MB_WIDTH = 400;
const MB_HEIGHT = 280;

function drawMandelbrot(): void {
  const maxIter = readNumber(maxIterInput.value);
  if (maxIter === null || !Number.isInteger(maxIter) || maxIter < 1 || maxIter > 2000) {
    mbError.value = t("tools.chaos.mbInvalid");
    mbStats.value = null;
    return;
  }
  mbError.value = "";
  const field = mandelbrotField({ xMin: -2.2, xMax: 0.8, yMin: -1.25, yMax: 1.25 }, MB_WIDTH, MB_HEIGHT, maxIter);
  mbStats.value = {
    escaped: field.escapedCount,
    inside: field.insideCount,
    total: MB_WIDTH * MB_HEIGHT,
    maxIter,
  };
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(MB_WIDTH, MB_HEIGHT);
  const pixels = image.data;
  for (let i = 0; i < field.values.length; i += 1) {
    const iter = field.values[i] ?? 0;
    let r: number;
    let g: number;
    let b: number;
    if (iter === 0) {
      r = 11;
      g = 18;
      b = 32;
    } else {
      const v = Math.pow(iter / maxIter, 0.55);
      r = Math.round(30 + 220 * v);
      g = Math.round(60 + 150 * v);
      b = Math.round(120 + 120 * (1 - v));
    }
    pixels[i * 4] = r;
    pixels[i * 4 + 1] = g;
    pixels[i * 4 + 2] = b;
    pixels[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

watch(maxIterInput, () => {
  if (tab.value === "mandelbrot") drawMandelbrot();
});
watch(tab, (value) => {
  if (value === "mandelbrot") {
    // 等待 canvas 渲染后绘制
    window.requestAnimationFrame(() => drawMandelbrot());
  }
});
onMounted(() => {
  if (tab.value === "mandelbrot") drawMandelbrot();
});
onBeforeUnmount(() => {
  /* 无需清理的定时器 */
});

const mbPercent = computed(() => {
  const stats = mbStats.value;
  if (!stats || stats.total === 0) return "0";
  return ((stats.escaped / stats.total) * 100).toFixed(1);
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.chaos.name") }}</h2>
        <div class="hy-chips">
          <button id="chaos-tab-lorenz" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'lorenz' }" @click="tab = 'lorenz'">
            {{ t("tools.chaos.tabs.lorenz") }}
          </button>
          <button id="chaos-tab-mandelbrot" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'mandelbrot' }" @click="tab = 'mandelbrot'">
            {{ t("tools.chaos.tabs.mandelbrot") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.chaos.hint") }}</p>

      <template v-if="tab === 'lorenz'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain"><label for="chaos-sigma">σ</label><input id="chaos-sigma" v-model="sigmaInput" class="hy-input ch-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="chaos-rho">ρ</label><input id="chaos-rho" v-model="rhoInput" class="hy-input ch-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="chaos-beta">β</label><input id="chaos-beta" v-model="betaInput" class="hy-input ch-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="chaos-x0">{{ t("tools.chaos.fields.x0") }}</label><input id="chaos-x0" v-model="x0Input" class="hy-input ch-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="chaos-y0">{{ t("tools.chaos.fields.y0") }}</label><input id="chaos-y0" v-model="y0Input" class="hy-input ch-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="chaos-z0">{{ t("tools.chaos.fields.z0") }}</label><input id="chaos-z0" v-model="z0Input" class="hy-input ch-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="chaos-tend">{{ t("tools.chaos.fields.tEnd") }}</label><input id="chaos-tend" v-model="tEndInput" class="hy-input ch-mono" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="chaos-tol">{{ t("tools.chaos.fields.tolerance") }}</label><input id="chaos-tol" v-model="toleranceInput" class="hy-input ch-mono" type="text" autocomplete="off" spellcheck="false" /></div>
        </div>
        <p v-if="lorenzView.error" id="lorenz-error" class="hy-error" role="alert">{{ lorenzView.error }}</p>
        <template v-else-if="lorenzView.data">
          <div class="ch-layout">
            <svg class="ch-svg" viewBox="0 0 520 360" role="img" :aria-label="t('tools.chaos.tabs.lorenz')">
              <path :d="lorenzView.path" class="ch-curve" fill="none" />
              <circle v-if="lorenzView.start" :cx="lorenzView.start.x" :cy="lorenzView.start.y" r="4.5" class="ch-start" />
              <circle v-if="lorenzView.end" :cx="lorenzView.end.x" :cy="lorenzView.end.y" r="4.5" class="ch-end" />
            </svg>
            <dl id="chaos-lorenz-out" class="hy-kv ch-kv">
              <dt>{{ t("tools.chaos.outputs.points") }}</dt>
              <dd><span id="chaos-points" class="hy-code">{{ lorenzView.data.points.length }}</span></dd>
              <dt>{{ t("tools.chaos.outputs.accepted") }}</dt>
              <dd><span id="chaos-accepted" class="hy-code">{{ lorenzView.data.accepted }}</span></dd>
              <dt>{{ t("tools.chaos.outputs.rejected") }}</dt>
              <dd><span id="chaos-rejected" class="hy-code">{{ lorenzView.data.rejected }}</span></dd>
              <dt>{{ t("tools.chaos.outputs.finalX") }}</dt>
              <dd><span id="chaos-final-x" class="hy-code">{{ fmt(lorenzView.data.final.x) }}</span></dd>
              <dt>{{ t("tools.chaos.outputs.finalY") }}</dt>
              <dd><span id="chaos-final-y" class="hy-code">{{ fmt(lorenzView.data.final.y) }}</span></dd>
              <dt>{{ t("tools.chaos.outputs.finalZ") }}</dt>
              <dd><span id="chaos-final-z" class="hy-code">{{ fmt(lorenzView.data.final.z) }}</span></dd>
              <dt>{{ t("tools.chaos.outputs.maxAbsX") }}</dt>
              <dd><span id="chaos-max-x" class="hy-code">{{ fmt(lorenzView.data.maxAbsX) }}</span></dd>
            </dl>
          </div>
          <p class="hy-note">{{ t("tools.chaos.lorenzNote") }}</p>
        </template>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="chaos-maxiter">{{ t("tools.chaos.fields.maxIter") }}</label>
            <input id="chaos-maxiter" v-model="maxIterInput" class="hy-input ch-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
          </div>
        </div>
        <p v-if="mbError" id="mandelbrot-error" class="hy-error" role="alert">{{ mbError }}</p>
        <div v-show="!mbError" class="ch-layout">
          <canvas id="mandelbrot-canvas" ref="canvasRef" class="ch-canvas" :width="400" :height="280" />
          <dl v-if="mbStats" class="hy-kv ch-kv">
            <dt>{{ t("tools.chaos.outputs.escaped") }}</dt>
            <dd><span id="mandelbrot-escaped" class="hy-code">{{ mbStats.escaped }}</span></dd>
            <dt>{{ t("tools.chaos.outputs.inside") }}</dt>
            <dd><span id="mandelbrot-inside" class="hy-code">{{ mbStats.inside }}</span></dd>
            <dt>{{ t("tools.chaos.outputs.escapedPercent") }}</dt>
            <dd><span id="mandelbrot-percent" class="hy-code">{{ mbPercent }}%</span></dd>
            <dt>{{ t("tools.chaos.outputs.maxIter") }}</dt>
            <dd><span id="mandelbrot-maxiter" class="hy-code">{{ mbStats.maxIter }}</span></dd>
          </dl>
        </div>
        <p id="mandelbrot-stats" class="hy-note">{{ t("tools.chaos.mandelbrotNote") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ch-mono {
  font-family: var(--hy-mono);
}
.ch-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.ch-svg,
.ch-canvas {
  width: 100%;
  max-width: 520px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.ch-canvas {
  max-width: 400px;
  image-rendering: pixelated;
}
.ch-curve {
  stroke: var(--hy-accent);
  stroke-width: 1.2;
  stroke-linejoin: round;
}
.ch-start {
  fill: var(--hy-accent);
}
.ch-end {
  fill: #dc2626;
}
.ch-kv {
  min-width: 220px;
}
</style>
