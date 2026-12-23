<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatStopwatch } from "@haoyang/life-tools";

const { t } = useI18n();

const running = ref(false);
const elapsed = ref(0);
const laps = ref<number[]>([]);

let elapsedRef = 0;
let frame = 0;

function loop(): void {
  const origin = performance.now() - elapsedRef;
  const tick = (now: number): void => {
    elapsedRef = now - origin;
    elapsed.value = elapsedRef;
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

function toggle(): void {
  if (running.value) {
    cancelAnimationFrame(frame);
    running.value = false;
    return;
  }
  running.value = true;
  loop();
}

function lap(): void {
  if (elapsedRef === 0) return;
  laps.value = [elapsedRef, ...laps.value].slice(0, 20);
}

function clear(): void {
  cancelAnimationFrame(frame);
  running.value = false;
  elapsedRef = 0;
  elapsed.value = 0;
  laps.value = [];
}

onUnmounted(() => cancelAnimationFrame(frame));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.stopwatch.hint") }}</p>
      <p id="stopwatch-display" class="sw-display hy-code">{{ formatStopwatch(elapsed) }}</p>
      <div class="sw-actions">
        <button id="stopwatch-toggle" type="button" class="hy-btn hy-btn--primary" @click="toggle">
          {{ running ? t("tools.stopwatch.pause") : t("tools.stopwatch.start") }}
        </button>
        <button id="stopwatch-lap" type="button" class="hy-btn" @click="lap">{{ t("tools.stopwatch.lap") }}</button>
        <button id="stopwatch-clear" type="button" class="hy-btn hy-btn--ghost" @click="clear">
          {{ t("common.tool.actions.clear") }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.stopwatch.lap") }}</h2>
      </div>
      <p v-if="!laps.length" class="hy-note">—</p>
      <ol v-else class="sw-laps hy-code">
        <li v-for="(item, index) in laps" :key="`${index}-${item}`">#{{ laps.length - index }} {{ formatStopwatch(item) }}</li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.sw-display {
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
.sw-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.sw-laps {
  padding-left: 20px;
  font-size: 13px;
  line-height: 1.9;
  color: var(--hy-muted);
}
</style>
