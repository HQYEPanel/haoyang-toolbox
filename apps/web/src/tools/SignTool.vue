<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { canvasToBlob, triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const WIDTH = 720;
const HEIGHT = 280;

const canvasRef = ref<HTMLCanvasElement | null>(null);
const size = ref<string | number>(3);
const hasInk = ref(false);

let drawing = false;
let last: { x: number; y: number } | null = null;

function strokeSize(): number {
  const n = Number(String(size.value ?? "").trim());
  return Number.isFinite(n) ? Math.min(10, Math.max(1, Math.round(n))) : 3;
}

function ctx2d(): CanvasRenderingContext2D | null {
  return canvasRef.value?.getContext("2d") ?? null;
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
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = strokeSize();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(prev.x, prev.y);
  ctx.lineTo(next.x, next.y);
  ctx.stroke();
  last = next;
  hasInk.value = true;
}

function down(event: PointerEvent): void {
  const canvas = canvasRef.value;
  const ctx = ctx2d();
  if (!canvas || !ctx) return;
  canvas.setPointerCapture?.(event.pointerId);
  drawing = true;
  last = point(canvas, event);
  ctx.fillStyle = "#111111";
  ctx.beginPath();
  ctx.arc(last.x, last.y, strokeSize() / 2, 0, Math.PI * 2);
  ctx.fill();
  hasInk.value = true;
}

function up(): void {
  drawing = false;
  last = null;
}

function clear(): void {
  const ctx = ctx2d();
  if (!ctx) return;
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  hasInk.value = false;
}

async function download(): Promise<void> {
  const canvas = canvasRef.value;
  if (!canvas) return;
  try {
    const blob = await canvasToBlob(canvas, "image/png");
    const url = URL.createObjectURL(blob);
    triggerDownload(url, "signature.png");
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch {
    /* canvas unavailable */
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.sign.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.sign.hint") }}</p>
      <div class="sign-controls">
        <label class="sign-control">
          <span>{{ t("tools.sign.size") }}</span>
          <input id="sign-size" v-model="size" type="range" min="1" max="10" step="1" />
          <span class="hy-code">{{ strokeSize() }}</span>
        </label>
        <button id="sign-clear" type="button" class="hy-btn hy-btn--ghost" @click="clear">
          {{ t("common.tool.actions.clear") }}
        </button>
        <button id="sign-download" type="button" class="hy-btn hy-btn--primary" :disabled="!hasInk" @click="download">
          {{ t("common.tool.actions.download") }}
        </button>
      </div>
      <div class="sign-stage">
        <canvas
          id="sign-canvas"
          ref="canvasRef"
          class="sign-canvas"
          :width="WIDTH"
          :height="HEIGHT"
          :aria-label="t('tools.sign.name')"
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
.sign-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.sign-control {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--hy-muted);
}
.sign-stage {
  overflow: auto;
}
.sign-canvas {
  display: block;
  max-width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background-color: #ffffff;
  background-image:
    linear-gradient(45deg, #eef2f2 25%, transparent 25%),
    linear-gradient(-45deg, #eef2f2 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #eef2f2 75%),
    linear-gradient(-45deg, transparent 75%, #eef2f2 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  cursor: crosshair;
  touch-action: none;
}
</style>
