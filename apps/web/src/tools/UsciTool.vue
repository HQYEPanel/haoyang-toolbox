<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { usciCheck } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("");

const result = computed(() => {
  const raw = input.value.trim();
  if (!raw) return { state: "empty" as const };
  try {
    return { state: "ok" as const, ...usciCheck(raw) };
  } catch {
    return { state: "invalid" as const };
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
      <p class="hy-note">{{ t("tools.usci.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="usci-input">{{ t("tools.usci.code") }}</label>
        <input id="usci-input" v-model="input" class="hy-input" type="text" autocomplete="off" spellcheck="false" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.state === 'ok'" class="hy-kv">
        <dt>{{ t("tools.usci.code") }}</dt>
        <dd class="hy-code">{{ result.code }}</dd>
        <dt>{{ t("tools.usci.check") }}</dt>
        <dd>{{ result.valid ? t("tools.usci.ok") : t("tools.usci.bad") }}</dd>
        <dt>{{ t("tools.usci.expected") }}</dt>
        <dd class="hy-code">{{ result.check }}</dd>
      </dl>
      <p v-else-if="result.state === 'invalid'" class="hy-error" role="alert">{{ t("tools.usci.invalid") }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
