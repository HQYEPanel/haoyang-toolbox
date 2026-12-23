<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { starOfDate, type StarResult } from "@haoyang/culture-tools";

const { t } = useI18n();

const date = ref("1990-09-15");

const parsed = computed<{ result: StarResult | null; error: string }>(() => {
  try {
    return { result: starOfDate(date.value), error: "" };
  } catch {
    return { result: null, error: t("tools.star.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.star.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="star-date">{{ t("tools.star.date") }}</label>
        <input id="star-date" v-model="date" class="hy-input" type="date" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.star.sign") }}</dt>
        <dd>{{ t(`tools.star.${parsed.result.sign}`) }}</dd>
        <dt>{{ t("tools.star.zodiac") }}</dt>
        <dd>{{ t(`tools.shengxiao.a.${parsed.result.zodiacId}`) }}</dd>
      </dl>
    </section>
  </div>
</template>
