<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

type Phase = "idle" | "wait" | "go" | "early" | "result";

const phase = ref<Phase>("idle");
const ms = ref(0);
const times = ref<number[]>([]);

let goAt = 0;
let timer = 0;

const avg = computed(() =>
  times.value.length ? Math.round(times.value.reduce((sum, n) => sum + n, 0) / times.value.length) : 0,
);

const label = computed(() => {
  switch (phase.value) {
    case "idle":
      return t("tools.reaction.ready");
    case "wait":
      return t("tools.reaction.wait");
    case "go":
      return t("tools.reaction.go");
    case "early":
      return t("tools.reaction.early");
    default:
      return t("tools.reaction.ms", { n: ms.value });
  }
});

function arm(): void {
  window.clearTimeout(timer);
  phase.value = "wait";
  timer = window.setTimeout(() => {
    goAt = performance.now();
    phase.value = "go";
  }, 1400 + Math.random() * 2600);
}

function onTap(): void {
  if (phase.value === "wait") {
    window.clearTimeout(timer);
    phase.value = "early";
    return;
  }
  if (phase.value === "go") {
    const value = Math.round(performance.now() - goAt);
    ms.value = value;
    times.value = [value, ...times.value].slice(0, 5);
    phase.value = "result";
    return;
  }
  if (phase.value === "idle" || phase.value === "early" || phase.value === "result") arm();
}

onUnmounted(() => window.clearTimeout(timer));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.reaction.hint") }}</p>
      <button
        id="reaction-pad"
        type="button"
        class="reaction-pad"
        :class="`reaction-pad--${phase === 'go' ? 'go' : phase === 'wait' ? 'wait' : 'idle'}`"
        @click="onTap"
      >
        {{ label }}
      </button>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p id="reaction-result" class="reaction-result hy-code">{{ phase === "result" ? t("tools.reaction.ms", { n: ms }) : "—" }}</p>
      <p id="reaction-avg" class="hy-note">{{ times.length ? t("tools.reaction.avg", { n: avg }) : "—" }}</p>
    </section>
  </div>
</template>

<style scoped>
.reaction-pad {
  display: flex;
  width: 100%;
  min-height: 190px;
  align-items: center;
  justify-content: center;
  padding: 20px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface-2);
  color: var(--hy-text);
  font-size: 24px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.12s ease;
  user-select: none;
}
.reaction-pad--wait {
  background: #e2a355;
  color: #ffffff;
}
.reaction-pad--go {
  background: var(--hy-accent);
  color: var(--hy-on-accent);
}
.reaction-result {
  padding: 14px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  font-size: 24px;
  font-weight: 700;
  text-align: center;
}
</style>
