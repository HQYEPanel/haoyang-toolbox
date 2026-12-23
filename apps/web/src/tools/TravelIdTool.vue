<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parseTravelId } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("E12345678");

const parsed = computed<{ rows: { label: string; value: string }[]; error: string }>(() => {
  const raw = input.value.trim();
  if (!raw) return { rows: [], error: "" };
  try {
    const result = parseTravelId(raw);
    return {
      rows: [
        { label: t("tools.travelid.number"), value: result.number },
        { label: t("tools.travelid.kind"), value: t(`tools.travelid.kindNames.${result.kindLabelKey}`) },
        ...result.details.map((detail) => ({
          label: t(`tools.travelid.${detail.labelKey}`),
          value: detail.valueKey ? t(`tools.travelid.fmt.${detail.valueKey}`) : (detail.value ?? "—"),
        })),
      ],
      error: "",
    };
  } catch {
    return { rows: [], error: t("tools.travelid.invalid") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.travelid.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="travelid-input">{{ t("tools.travelid.number") }}</label>
        <input
          id="travelid-input"
          v-model="input"
          class="hy-input hy-code"
          type="text"
          :placeholder="t('tools.travelid.placeholder')"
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
      <p class="hy-note">{{ t("tools.travelid.note") }}</p>
    </section>
  </div>
</template>
