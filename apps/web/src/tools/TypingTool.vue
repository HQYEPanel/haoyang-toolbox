<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { typingScore } from "@haoyang/life-tools";

const { t } = useI18n();

const passage = computed(() => t("tools.typing.passage"));
const typed = ref("");
const ms = ref(0);
const started = ref(false);

let startedAt: number | null = null;
let timer: number | undefined;

function stopTimer(): void {
  if (timer !== undefined) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

const score = computed(() => typingScore(passage.value, typed.value, started.value ? Math.max(ms.value, 250) : 0));

function onInput(event: Event): void {
  if (score.value.done) {
    (event.target as HTMLTextAreaElement).value = typed.value;
    return;
  }
  const next = (event.target as HTMLTextAreaElement).value;
  if (startedAt === null && next) {
    startedAt = performance.now();
    started.value = true;
    stopTimer();
    timer = window.setInterval(() => {
      if (startedAt !== null) ms.value = performance.now() - startedAt;
    }, 100);
  }
  typed.value = next;
  if (startedAt !== null && next === passage.value) {
    ms.value = performance.now() - startedAt;
    stopTimer();
  }
}

watch(passage, () => reset());

function reset(): void {
  stopTimer();
  startedAt = null;
  started.value = false;
  ms.value = 0;
  typed.value = "";
}

onUnmounted(stopTimer);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.typing.hint") }}</p>
      <p id="typing-passage" class="typing-passage">{{ passage }}</p>
      <textarea
        id="typing-input"
        class="hy-textarea"
        :value="typed"
        rows="6"
        :readonly="score.done"
        :placeholder="t('tools.typing.placeholder')"
        spellcheck="false"
        :aria-label="t('tools.typing.placeholder')"
        @input="onInput"
      />
      <p v-if="score.done" class="typing-done">{{ t("tools.typing.done") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <button type="button" class="hy-btn hy-btn--ghost" @click="reset">{{ t("common.tool.actions.reset") }}</button>
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.typing.cpm") }}</dt>
        <dd id="typing-cpm" class="hy-code">{{ typed ? score.cpm : "—" }}</dd>
        <dt>{{ t("tools.typing.wpm") }}</dt>
        <dd id="typing-wpm" class="hy-code">{{ typed ? score.wpm : "—" }}</dd>
        <dt>{{ t("tools.typing.acc") }}</dt>
        <dd id="typing-acc" class="hy-code">{{ typed ? `${score.acc}%` : "—" }}</dd>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.typing-passage {
  margin-bottom: 10px;
  padding: 12px 14px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  line-height: 1.85;
}
.typing-done {
  margin-top: 8px;
  color: var(--hy-accent-strong);
  font-weight: 700;
}
</style>
