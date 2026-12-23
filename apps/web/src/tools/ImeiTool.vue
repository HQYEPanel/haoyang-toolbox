<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { checkImei } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("490154203237518");

const parsed = computed<{ rows: { label: string; value: string }[]; error: string }>(() => {
  const raw = input.value.trim();
  if (!raw) return { rows: [], error: "" };
  try {
    const info = checkImei(raw);
    return {
      rows: [
        { label: t("tools.imei.check"), value: info.valid ? t("tools.imei.ok") : t("tools.imei.bad") },
        { label: t("tools.imei.expected"), value: info.check },
        { label: t("tools.imei.tac"), value: info.tac },
      ],
      error: "",
    };
  } catch {
    return { rows: [], error: t("tools.imei.invalid") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.imei.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="imei-input">{{ t("tools.imei.code") }}</label>
        <input
          id="imei-input"
          v-model="input"
          class="hy-input hy-code"
          type="text"
          inputmode="numeric"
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
    </section>
  </div>
</template>
