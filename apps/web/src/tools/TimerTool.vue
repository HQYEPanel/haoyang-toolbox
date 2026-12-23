<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { formatCountdown } from "@haoyang/life-tools";

const { t } = useI18n();

const minutes = ref<string | number>(5);
const seconds = ref<string | number>(0);
const running = ref(false);
const left = ref(0);
const finished = ref(false);

let endAt = 0;
let frame = 0;

function intOf(value: string | number, max: number): number {
  const n = Math.round(Number(String(value ?? "").trim()));
  if (!Number.isFinite(n)) return 0;
  return Math.min(max, Math.max(0, n));
}

function beepDone(): void {
  try {
    const ctx = new AudioContext();
    const ping = (at: number): void => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
      osc.start(at);
      osc.stop(at + 0.2);
    };
    ping(ctx.currentTime);
    ping(ctx.currentTime + 0.25);
    window.setTimeout(() => void ctx.close(), 900);
  } catch {
    /* ignore */
  }
}

function start(): void {
  const fromInputs = (intOf(minutes.value, 180) * 60 + intOf(seconds.value, 59)) * 1000;
  const remaining = left.value > 0 ? left.value : fromInputs;
  if (remaining <= 0) return;
  endAt = performance.now() + remaining;
  left.value = remaining;
  finished.value = false;
  running.value = true;
}

function pause(): void {
  running.value = false;
  cancelAnimationFrame(frame);
}

function reset(): void {
  cancelAnimationFrame(frame);
  running.value = false;
  left.value = 0;
  finished.value = false;
}

watch(running, (isRunning) => {
  if (!isRunning) return;
  const tick = (): void => {
    const remaining = Math.max(0, endAt - performance.now());
    left.value = remaining;
    if (remaining <= 0) {
      running.value = false;
      finished.value = true;
      beepDone();
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
});

const shown = computed(() => {
  if (running.value || left.value > 0 || finished.value) return left.value;
  return (intOf(minutes.value, 180) * 60 + intOf(seconds.value, 59)) * 1000;
});

onUnmounted(() => cancelAnimationFrame(frame));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p id="timer-display" class="tm-display hy-code">{{ formatCountdown(shown) }}</p>
      <div class="tm-inputs">
        <label for="timer-minutes">{{ t("tools.timer.minutes") }}</label>
        <input id="timer-minutes" v-model="minutes" class="hy-input tm-num" type="number" min="0" max="180" step="1" :disabled="running" />
        <label for="timer-seconds">{{ t("tools.timer.seconds") }}</label>
        <input id="timer-seconds" v-model="seconds" class="hy-input tm-num" type="number" min="0" max="59" step="1" :disabled="running" />
      </div>
      <div class="tm-actions">
        <button v-if="!running" id="timer-toggle" type="button" class="hy-btn hy-btn--primary" @click="start">
          {{ t("tools.timer.start") }}
        </button>
        <button v-else id="timer-toggle" type="button" class="hy-btn hy-btn--primary" @click="pause">
          {{ t("tools.timer.pause") }}
        </button>
        <button id="timer-clear" type="button" class="hy-btn hy-btn--ghost" @click="reset">
          {{ t("common.tool.actions.clear") }}
        </button>
      </div>
      <p v-if="finished" id="timer-done" class="tm-done">{{ t("tools.timer.done") }}</p>
    </section>
  </div>
</template>

<style scoped>
.tm-display {
  margin-bottom: 12px;
  padding: 18px 14px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface-2);
  font-size: 38px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-align: center;
}
.tm-inputs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.tm-inputs label {
  font-size: 13px;
  color: var(--hy-muted);
}
.tm-num {
  width: 84px;
}
.tm-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tm-done {
  margin-top: 10px;
  color: var(--hy-accent-strong);
  font-weight: 700;
}
</style>
