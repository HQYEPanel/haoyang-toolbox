<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { metronomeMs } from "@haoyang/life-tools";

const { t } = useI18n();

const bpm = ref<string | number>(120);
const running = ref(false);
const flash = ref(false);

let ctxRef: AudioContext | null = null;
let timer = 0;
let flashTimer = 0;
let beat = 0;

function bpmValue(): number {
  const n = Number(String(bpm.value ?? "").trim());
  return Number.isFinite(n) ? Math.min(240, Math.max(40, Math.round(n))) : 120;
}

function click(ctx: AudioContext): void {
  const accent = beat % 4 === 0;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = accent ? 1320 : 880;
  gain.gain.setValueAtTime(0.14, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.06);
  beat += 1;
  flash.value = true;
  window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    flash.value = false;
  }, 80);
}

function ensureContext(): AudioContext {
  const existing = ctxRef;
  const ctx = existing && existing.state !== "closed" ? existing : new AudioContext();
  ctxRef = ctx;
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function schedule(): void {
  window.clearInterval(timer);
  try {
    const ctx = ensureContext();
    timer = window.setInterval(() => click(ctx), metronomeMs(bpmValue()));
  } catch {
    running.value = false;
  }
}

function stop(): void {
  window.clearInterval(timer);
  timer = 0;
  window.clearTimeout(flashTimer);
  flash.value = false;
  running.value = false;
}

function toggle(): void {
  if (running.value) {
    stop();
    return;
  }
  beat = 0;
  running.value = true;
  try {
    const ctx = ensureContext();
    click(ctx);
    timer = window.setInterval(() => click(ctx), metronomeMs(bpmValue()));
  } catch {
    running.value = false;
  }
}

watch(bpm, () => {
  if (running.value) schedule();
});

onUnmounted(() => {
  stop();
  void ctxRef?.close();
  ctxRef = null;
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.metro.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="metro-bpm">BPM</label>
        <div class="metro-row">
          <input id="metro-bpm" v-model="bpm" class="hy-range" type="range" min="40" max="240" step="1" />
          <span id="metro-bpm-value" class="hy-code metro-bpm">{{ bpmValue() }}</span>
        </div>
      </div>
      <div id="metro-flash" class="metro-flash" :class="{ 'is-on': flash }" aria-hidden="true"></div>
      <div class="metro-actions">
        <button id="metro-toggle" type="button" class="hy-btn hy-btn--primary" @click="toggle">
          {{ running ? t("tools.metro.stop") : t("tools.metro.start") }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.metro-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.metro-bpm {
  min-width: 40px;
  text-align: right;
  font-weight: 700;
  font-size: 16px;
}
.metro-flash {
  height: 96px;
  margin-top: 12px;
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
  transition: background 60ms linear;
}
.metro-flash.is-on {
  background: var(--hy-accent);
}
.metro-actions {
  margin-top: 12px;
}
</style>
