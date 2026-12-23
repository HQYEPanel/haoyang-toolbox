<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { normalizeEmail, type NormalizedEmail } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("Ada.Lovelace+news@gmail.com");

const parsed = computed<{ info: NormalizedEmail | null; error: string }>(() => {
  try {
    return { info: normalizeEmail(input.value), error: "" };
  } catch {
    return { info: null, error: input.value.trim() ? t("tools.emailnorm.invalid") : "" };
  }
});

const rows = computed(() => {
  const info = parsed.value.info;
  if (!info) return [];
  return [
    { label: t("tools.emailnorm.local"), value: info.local },
    { label: t("tools.emailnorm.domain"), value: info.domain },
    { label: t("tools.emailnorm.tag"), value: info.tag || "—" },
    { label: t("tools.emailnorm.canonical"), value: info.canonical },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.emailnorm.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="emailnorm-input">{{ t("tools.emailnorm.placeholder") }}</label>
        <input
          id="emailnorm-input"
          v-model="input"
          class="hy-input"
          type="email"
          :placeholder="t('tools.emailnorm.placeholder')"
          spellcheck="false"
          autocomplete="off"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="parsed.info?.canonical ?? ''"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!parsed.info"
        />
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="rows.length" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
