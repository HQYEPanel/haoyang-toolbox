<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parsePhone } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("13800138000");

const parsed = computed<{ rows: { label: string; value: string }[]; error: string; empty: boolean }>(() => {
  const raw = input.value.trim();
  if (!raw) return { rows: [], error: "", empty: true };
  const info = parsePhone(raw);
  if (!info.valid) return { rows: [], error: t("tools.phone.invalid"), empty: false };
  return {
    rows: [
      { label: t("tools.phone.number"), value: info.number },
      { label: t("tools.phone.carrier"), value: t(`tools.phone.${info.carrier}`) },
      { label: t("tools.phone.prefix"), value: info.prefix },
    ],
    error: "",
    empty: false,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.phone.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="phone-input">{{ t("tools.phone.number") }}</label>
        <input
          id="phone-input"
          v-model="input"
          class="hy-input hy-code"
          type="text"
          inputmode="numeric"
          :placeholder="t('tools.phone.placeholder')"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.rows.length" class="hy-kv">
        <template v-for="row in parsed.rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
      <p class="hy-note">{{ t("tools.phone.note") }}</p>
    </section>
  </div>
</template>
