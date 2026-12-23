<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ADCODE_COUNT, lookupAdcode } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("440300");

const parsed = computed<{ rows: { label: string; value: string }[]; error: string }>(() => {
  const raw = input.value.trim();
  if (!raw) return { rows: [], error: "" };
  const result = lookupAdcode(raw, 24);
  if (!result.ok) return { rows: [], error: t("tools.adcode.notFound") };
  const rows = result.hits.map((hit, index) => ({
    label: index === 0 ? t("tools.adcode.match") : `${t("tools.adcode.alt")} ${index}`,
    value: `${hit.code} · ${hit.path} · ${t(`tools.adcode.level.${hit.level}`)}`,
  }));
  return { rows, error: "" };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.adcode.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="adcode-input">{{ t("tools.adcode.result") }}</label>
        <input
          id="adcode-input"
          v-model="input"
          class="hy-input hy-code"
          type="text"
          :placeholder="t('tools.adcode.placeholder')"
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
      <p class="hy-note">{{ t("tools.adcode.note") }} · {{ ADCODE_COUNT }} {{ t("tools.adcode.count") }}</p>
    </section>
  </div>
</template>
