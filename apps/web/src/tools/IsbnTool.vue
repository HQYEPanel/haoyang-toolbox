<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { checkIsbn } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("");

const result = computed(() => {
  const raw = input.value.trim();
  if (!raw) return { state: "empty" as const };
  try {
    const value = checkIsbn(raw);
    return { state: "ok" as const, ...value };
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
      <p class="hy-note">{{ t("tools.isbn.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="isbn-input">{{ t("tools.isbn.code") }}</label>
        <input id="isbn-input" v-model="input" class="hy-input" type="text" autocomplete="off" spellcheck="false" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.state === 'ok'" class="hy-kv">
        <dt>{{ t("tools.isbn.kind") }}</dt>
        <dd class="hy-code">{{ result.kind === "isbn10" ? "ISBN-10" : "ISBN-13" }}</dd>
        <dt>{{ t("tools.isbn.check") }}</dt>
        <dd>{{ result.valid ? t("tools.isbn.ok") : t("tools.isbn.bad") }}</dd>
        <dt>{{ t("tools.isbn.expected") }}</dt>
        <dd class="hy-code">{{ result.check }}</dd>
        <dt>{{ t("tools.isbn.isbn13") }}</dt>
        <dd class="hy-code">{{ result.isbn13 }}</dd>
      </dl>
      <p v-else-if="result.state === 'invalid'" class="hy-error" role="alert">{{ t("tools.isbn.invalid") }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
