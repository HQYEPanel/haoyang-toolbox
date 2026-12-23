<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { nextCronDates } from "@haoyang/dev-tools";

const { t } = useI18n();

const expr = ref("0 9 * * 1-5");

const evaluated = computed<{ dates: string[]; invalid: boolean }>(() => {
  const raw = expr.value.trim();
  if (raw === "") return { dates: [], invalid: false };
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const dates = nextCronDates(raw, 10, zone).map((date) => date.toLocaleString());
    return { dates, invalid: false };
  } catch {
    return { dates: [], invalid: true };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="expr === ''"
            @click="expr = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="cron-expr">{{ t("tools.cron-expr.expr") }}</label>
        <input
          id="cron-expr"
          v-model="expr"
          class="hy-input"
          type="text"
          :placeholder="t('tools.cron-expr.placeholder')"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
      <p class="hy-note">{{ t("tools.cron-expr.hint") }}</p>
      <p v-if="evaluated.invalid" class="hy-error" role="alert">{{ t("tools.cron-expr.invalid") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <ol v-if="evaluated.dates.length" class="hy-hits">
        <li v-for="date in evaluated.dates" :key="date">{{ date }}</li>
      </ol>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
