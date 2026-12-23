<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { canvasToBlob, triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const WIDTH = 720;
const HEIGHT = 420;

const canvasRef = ref<HTMLCanvasElement | null>(null);
const color = ref("#303133");
const size = ref<string | number>(6);

let drawing = false;
let last: { x: number; y: number } | null = null;

function strokeSize(): number {
  const n = Number(String(size.value ?? "").trim());
  return Number.isFinite(n) ? Math.min(28, Math.max(2, Math.round(n))) : 6;
}

function ctx2d(): CanvasRenderingContext2D | null {
  return canvasRef.value?.getContext("2d") ?? null;
}

function fillBackground(): void {
  const ctx = ctx2d();
  if (!ctx) return;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function point(canvas: HTMLCanvasElement, event: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function move(event: PointerEvent): void {
  const canvas = canvasRef.value;
  const ctx = ctx2d();
  if (!canvas || !ctx || !drawing) return;
  const next = point(canvas, event);
  const prev = last ?? next;
  ctx.strokeStyle = color.value || "#303133";
  ctx.lineWidth = strokeSize();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(prev.x, prev.y);
  ctx.lineTo(next.x, next.y);
  ctx.stroke();
  last = next;
}

function down(event: PointerEvent): void {
  const canvas = canvasRef.value;
  const ctx = ctx2d();
  if (!canvas || !ctx) return;
  canvas.setPointerCapture?.(event.pointerId);
  drawing = true;
  last = point(canvas, event);
  ctx.fillStyle = color.value || "#303133";
  ctx.beginPath();
  ctx.arc(last.x, last.y, strokeSize() / 2, 0, Math.PI * 2);
  ctx.fill();
}

function up(): void {
  drawing = false;
  last = null;
}

function clear(): void {
  fillBackground();
}

async function download(): Promise<void> {
  const canvas = canvasRef.value;
  if (!canvas) return;
  try {
    const blob = await canvasToBlob(canvas, "image/png");
    const url = URL.createObjectURL(blob);
    triggerDownload(url, "drawing.png");
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch {
    /* canvas unavailable */
  }
}

onMounted(fillBackground);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.draw.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.draw.hint") }}</p>
      <div class="paint-controls">
        <label class="paint-control">
          <span>{{ t("tools.draw.color") }}</span>
          <input id="draw-color" v-model="color" type="color" />
        </label>
        <label class="paint-control">
          <span>{{ t("tools.draw.size") }}</span>
          <input id="draw-size" v-model="size" type="range" min="2" max="28" step="1" />
          <span class="hy-code">{{ strokeSize() }}</span>
        </label>
        <button id="draw-clear" type="button" class="hy-btn hy-btn--ghost" @click="clear">
          {{ t("common.tool.actions.clear") }}
        </button>
        <button id="draw-download" type="button" class="hy-btn hy-btn--primary" @click="download">
          {{ t("common.tool.actions.download") }}
        </button>
      </div>
      <div class="paint-stage">
        <canvas
          id="draw-canvas"
          ref="canvasRef"
          class="paint-canvas"
          :width="WIDTH"
          :height="HEIGHT"
          :aria-label="t('tools.draw.name')"
          @pointerdown="down"
          @pointermove="move"
          @pointerup="up"
          @pointercancel="up"
          @pointerleave="up"
        ></canvas>
      </div>
    </section>
  </div>
</template>

<style scoped>
.paint-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.paint-control {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--hy-muted);
}
.paint-stage {
  overflow: auto;
}
.paint-canvas {
  display: block;
  max-width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: #ffffff;
  cursor: crosshair;
  touch-action: none;
}
</style>
