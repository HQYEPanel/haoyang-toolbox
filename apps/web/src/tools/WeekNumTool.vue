<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { weekInfo } from "@haoyang/life-tools";
import { formatIsoDate, parseIsoDate } from "@haoyang/life-tools";

const { t } = useI18n();

const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const date = ref(today);

const result = computed(() => {
  const parsed = parseIsoDate(date.value);
  if (!parsed) return null;
  const info = weekInfo(parsed);
  return {
    iso: `${info.isoYear}-W${String(info.isoWeek).padStart(2, "0")}`,
    weekday: t(`tools.weeknum.dow${info.weekday}`),
    dayOfYear: info.dayOfYear,
    remaining: info.remaining,
    isoDate: formatIsoDate(parsed),
  };
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="weeknum-date">{{ t("tools.weeknum.date") }}</label>
        <input id="weeknum-date" v-model="date" class="hy-input" type="date" />
      </div>
      <p v-if="!result" class="hy-error" role="alert">{{ t("tools.weeknum.invalid") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result" class="hy-kv">
        <dt>{{ t("tools.weeknum.iso") }}</dt>
        <dd class="hy-code">{{ result.iso }}</dd>
        <dt>{{ t("tools.weeknum.weekday") }}</dt>
        <dd>{{ result.weekday }}</dd>
        <dt>{{ t("tools.weeknum.dayOfYear") }}</dt>
        <dd class="hy-code">{{ result.dayOfYear }}</dd>
        <dt>{{ t("tools.weeknum.remaining") }}</dt>
        <dd class="hy-code">{{ result.remaining }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
