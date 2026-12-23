<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatCountdown } from "@haoyang/life-tools";

const { t } = useI18n();

type Phase = "work" | "short" | "long";

const DURATION: Record<Phase, number> = { work: 25 * 60_000, short: 5 * 60_000, long: 15 * 60_000 };

const phase = ref<Phase>("work");
const completed = ref(0);
const running = ref(false);
const left = ref(DURATION.work);

let endAt = 0;
let raf = 0;
let audio: AudioContext | null = null;

function beep(): void {
  try {
    const ctx = new AudioContext();
    audio = ctx;
    const ping = (at: number) => {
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
    window.setTimeout(() => {
      void ctx.close();
      if (audio === ctx) audio = null;
    }, 900);
  } catch {
    /* 音频不可用时静默跳过 */
  }
}

function advance(): void {
  beep();
  const done = phase.value === "work" ? completed.value + 1 : completed.value;
  const next: Phase = phase.value !== "work" ? "work" : done % 4 === 0 ? "long" : "short";
  completed.value = done;
  phase.value = next;
  const dur = DURATION[next];
  left.value = dur;
  endAt = performance.now() + dur;
}

function loop(): void {
  if (!running.value) {
    raf = 0;
    return;
  }
  const ms = Math.max(0, endAt - performance.now());
  left.value = ms;
  if (ms <= 0) advance();
  raf = window.requestAnimationFrame(loop);
}

function start(): void {
  endAt = performance.now() + (left.value > 0 ? left.value : DURATION[phase.value]);
  running.value = true;
  if (!raf) raf = window.requestAnimationFrame(loop);
}

function pause(): void {
  running.value = false;
  if (raf) {
    window.cancelAnimationFrame(raf);
    raf = 0;
  }
}

function reset(): void {
  pause();
  phase.value = "work";
  completed.value = 0;
  left.value = DURATION.work;
  endAt = 0;
}

onUnmounted(() => {
  pause();
  if (audio) {
    void audio.close();
    audio = null;
  }
});

const timeText = computed(() => formatCountdown(left.value));
const rows = computed(() => [
  { label: t("tools.pomodoro.phase"), value: t(`tools.pomodoro.${phase.value}`) },
  { label: t("tools.pomodoro.done"), value: String(completed.value) },
]);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <p class="hy-note">{{ t("tools.pomodoro.hint") }}</p>
      <div class="pomo-stage">
        <div class="pomo-time">{{ timeText }}</div>
      </div>
      <dl class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="running ? pause() : start()">
          {{ running ? t("tools.pomodoro.pause") : t("tools.pomodoro.start") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="reset">
          {{ t("common.tool.actions.clear") }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.pomo-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px 12px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
.pomo-time {
  font-family: var(--hy-mono);
  font-size: 56px;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  color: var(--hy-text);
}
@media (max-width: 640px) {
  .pomo-time {
    font-size: 42px;
  }
}
</style>
