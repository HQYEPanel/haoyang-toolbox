<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { estimateReadTime } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("");

const result = computed(() => {
  if (!input.value.trim()) return { ok: false as const, empty: true };
  try {
    const value = estimateReadTime(input.value);
    const fmt = (min: number) => (min < 1 ? t("tools.readtime.seconds", { n: Math.round(min * 60) }) : t("tools.readtime.minutes", { n: Math.round(min) }));
    return {
      ok: true as const,
      chars: value.chars,
      cjk: value.cjk,
      words: value.words,
      read: fmt(value.readMin),
      speak: fmt(value.speakMin),
    };
  } catch {
    return { ok: false as const, empty: true };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!input" @click="input = ''">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.readtime.hint") }}</p>
      <textarea
        v-model="input"
        class="hy-textarea"
        spellcheck="false"
        :placeholder="t('tools.readtime.placeholder')"
        :aria-label="t('tools.readtime.placeholder')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <template v-if="result.ok">
        <dl class="hy-kv">
          <dt>{{ t("tools.readtime.chars") }}</dt>
          <dd class="hy-code">{{ result.chars }}</dd>
          <dt>{{ t("tools.readtime.cjk") }}</dt>
          <dd class="hy-code">{{ result.cjk }}</dd>
          <dt>{{ t("tools.readtime.words") }}</dt>
          <dd class="hy-code">{{ result.words }}</dd>
          <dt>{{ t("tools.readtime.read") }}</dt>
          <dd class="hy-code">{{ result.read }}</dd>
          <dt>{{ t("tools.readtime.speak") }}</dt>
          <dd class="hy-code">{{ result.speak }}</dd>
        </dl>
      </template>
      <p v-else class="hy-note">{{ t("tools.readtime.empty") }}</p>
    </section>
  </div>
</template>
