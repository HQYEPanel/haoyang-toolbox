<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { checkEan } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("6901234567892");

const parsed = computed<{ rows: { label: string; value: string }[]; error: string }>(() => {
  const raw = input.value.trim();
  if (!raw) return { rows: [], error: "" };
  try {
    const info = checkEan(raw);
    const kind = info.kind === "ean8" ? "EAN-8" : info.kind === "upc" ? "UPC-A" : "EAN-13";
    return {
      rows: [
        { label: t("tools.ean.kind"), value: kind },
        { label: t("tools.ean.check"), value: info.valid ? t("tools.ean.ok") : t("tools.ean.bad") },
        { label: t("tools.ean.expected"), value: info.check },
      ],
      error: "",
    };
  } catch {
    return { rows: [], error: t("tools.ean.invalid") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.ean.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="ean-input">{{ t("tools.ean.code") }}</label>
        <input
          id="ean-input"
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
