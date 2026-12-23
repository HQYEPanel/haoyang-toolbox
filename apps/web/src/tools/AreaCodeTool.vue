<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { lookupAreaCode } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("010");

const parsed = computed<{ rows: { label: string; value: string }[]; error: string }>(() => {
  const raw = input.value.trim();
  if (!raw) return { rows: [], error: "" };
  const info = lookupAreaCode(raw);
  if (!info.ok) return { rows: [], error: t("tools.areacode.none") };
  const places = [...new Set(info.hits.map((hit) => hit.name))];
  return {
    rows: [
      { label: t("tools.areacode.code"), value: info.primary },
      { label: t("tools.areacode.place"), value: places.join("、") },
      { label: t("tools.areacode.matchCount"), value: String(places.length) },
    ],
    error: "",
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.areacode.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="areacode-input">{{ t("tools.areacode.code") }}</label>
        <input
          id="areacode-input"
          v-model="input"
          class="hy-input"
          type="text"
          :placeholder="t('tools.areacode.placeholder')"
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
      <p class="hy-note">{{ t("tools.areacode.note") }}</p>
    </section>
  </div>
</template>
