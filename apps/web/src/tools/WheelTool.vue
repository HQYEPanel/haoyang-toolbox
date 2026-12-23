<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { easeOutCubic, splitNameLines, WHEEL_COLORS, wheelIndex } from "@haoyang/life-tools";

const { t } = useI18n();

const list = ref(t("tools.wheel.sample"));
const rotation = ref(0);
const winner = ref("");
const spinning = ref(false);
const canvasRef = ref<HTMLCanvasElement | null>(null);

const items = computed(() => splitNameLines(list.value));

let raf = 0;

function paint(angle: number): void {
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  const size = canvas.width;
  const cx = size / 2;
  const r = size / 2 - 8;
  const names = items.value;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cx);
  ctx.rotate((angle * Math.PI) / 180);
  const slice = (Math.PI * 2) / Math.max(names.length, 1);
  names.forEach((name, index) => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, -Math.PI / 2 + index * slice, -Math.PI / 2 + (index + 1) * slice);
    ctx.closePath();
    ctx.fillStyle = WHEEL_COLORS[index % WHEEL_COLORS.length] ?? "#16baaa";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.save();
    ctx.rotate(-Math.PI / 2 + (index + 0.5) * slice);
    ctx.fillText(name.slice(0, 12), r * 0.62, 0, r * 0.7);
    ctx.restore();
  });
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(cx, 14);
  ctx.lineTo(cx - 12, 36);
  ctx.lineTo(cx + 12, 36);
  ctx.closePath();
  ctx.fillStyle = "#ff5722";
  ctx.fill();
}

onMounted(() => paint(rotation.value));
watch([items, rotation], () => paint(rotation.value));

function spin(): void {
  const names = items.value;
  if (names.length < 2 || spinning.value) return;
  const pick = Math.floor(Math.random() * names.length);
  const slice = 360 / names.length;
  const target = 360 * 6 + (360 - pick * slice - slice / 2);
  const from = rotation.value % 360;
  const extra = target - from;
  const start = performance.now();
  spinning.value = true;
  winner.value = "";
  const tick = (now: number): void => {
    const progress = Math.min(1, (now - start) / 3200);
    rotation.value = from + extra * easeOutCubic(progress);
    if (progress < 1) {
      raf = requestAnimationFrame(tick);
    } else {
      winner.value = names[wheelIndex(from + extra, names.length)] ?? "";
      spinning.value = false;
    }
  };
  raf = requestAnimationFrame(tick);
}

onUnmounted(() => cancelAnimationFrame(raf));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.wheel.hint") }}</p>
      <textarea id="wheel-list" v-model="list" class="hy-textarea" rows="7" spellcheck="false" :aria-label="t('common.tool.input')" />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <div class="wheel-wrap">
        <canvas ref="canvasRef" id="wheel-canvas" width="320" height="320" />
        <div class="wheel-side">
          <button id="wheel-spin" type="button" class="hy-btn hy-btn--primary" :disabled="items.length < 2 || spinning" @click="spin">
            {{ spinning ? t("tools.wheel.spinning") : t("tools.wheel.spin") }}
          </button>
          <p v-if="items.length < 2" class="hy-error" role="alert">{{ t("tools.wheel.need") }}</p>
          <p v-if="winner" id="wheel-winner" class="wheel-winner">{{ winner }}</p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.wheel-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
}
.wheel-wrap canvas {
  width: 320px;
  max-width: 100%;
  height: auto;
  border-radius: 50%;
  background: var(--hy-surface-2);
}
.wheel-side {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.wheel-winner {
  color: var(--hy-accent-strong);
  font-size: 24px;
  font-weight: 700;
}
</style>
