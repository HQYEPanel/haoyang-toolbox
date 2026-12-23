<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildIcs, formatDateTimeLocal, parseDateTimeLocal } from "@haoyang/life-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

function nextHourSlot(): { start: string; end: string } {
  const from = new Date();
  from.setDate(from.getDate() + 1);
  from.setHours(9, 0, 0, 0);
  const to = new Date(from);
  to.setHours(10, 0, 0, 0);
  return { start: formatDateTimeLocal(from), end: formatDateTimeLocal(to) };
}

const slot = nextHourSlot();
const title = ref(t("tools.ics.titleDefault"));
const start = ref(slot.start);
const end = ref(slot.end);
const location = ref("");
const note = ref("");

const parsed = computed<{ ics: string; error: string }>(() => {
  const startDate = parseDateTimeLocal(start.value);
  const endDate = parseDateTimeLocal(end.value);
  try {
    if (!startDate || !endDate) throw new Error("empty");
    const ics = buildIcs({
      title: title.value,
      start: startDate,
      end: endDate,
      location: location.value,
      note: note.value,
    });
    return { ics, error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { ics: "", error: code === "order" ? t("tools.ics.order") : t("tools.ics.empty") };
  }
});

function download(): void {
  if (!parsed.value.ics) return;
  const blob = new Blob([parsed.value.ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, "event.ics");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.ics.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="ics-title">{{ t("tools.ics.titleField") }}</label>
        <input id="ics-title" v-model="title" class="hy-input" type="text" />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ics-start">{{ t("tools.ics.start") }}</label>
          <input id="ics-start" v-model="start" class="hy-input" type="datetime-local" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ics-end">{{ t("tools.ics.end") }}</label>
          <input id="ics-end" v-model="end" class="hy-input" type="datetime-local" />
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="ics-location">{{ t("tools.ics.location") }}</label>
        <input id="ics-location" v-model="location" class="hy-input" type="text" />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="ics-note">{{ t("tools.ics.note") }}</label>
        <textarea id="ics-note" v-model="note" class="hy-textarea hy-textarea--short" rows="3" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="parsed.ics"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="parsed.ics === ''"
          />
          <button type="button" class="hy-btn hy-btn--primary" :disabled="parsed.ics === ''" @click="download">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <textarea
        v-if="parsed.ics"
        class="hy-textarea hy-result--mono"
        :value="parsed.ics"
        readonly
        rows="14"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
