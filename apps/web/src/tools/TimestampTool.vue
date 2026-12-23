<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  dateToUnixSeconds,
  parseLocalInputValue,
  toLocalInputValue,
  unixToDate,
} from "@haoyang/file-tools";

const { t } = useI18n();
const seconds = ref("");
const millis = ref("");
const local = ref("");
const utc = ref("");
const error = ref("");

function applyDate(date: Date): void {
  error.value = "";
  seconds.value = String(dateToUnixSeconds(date));
  millis.value = String(date.getTime());
  local.value = toLocalInputValue(date);
  utc.value = date.toISOString();
}

function applyNow(): void {
  applyDate(new Date());
}

function clearAll(): void {
  seconds.value = "";
  millis.value = "";
  local.value = "";
  utc.value = "";
  error.value = "";
}

function onSecondsChange(): void {
  if (seconds.value.trim() === "") return;
  const date = unixToDate(Number(seconds.value));
  if (!date) {
    error.value = t("tools.timestamp.invalid");
    return;
  }
  applyDate(date);
}

function onMillisChange(): void {
  if (millis.value.trim() === "") return;
  const n = Number(millis.value);
  const date = Number.isFinite(n) ? new Date(n) : null;
  if (!date || Number.isNaN(date.getTime())) {
    error.value = t("tools.timestamp.invalid");
    return;
  }
  applyDate(date);
}

function onLocalChange(): void {
  const date = parseLocalInputValue(local.value);
  if (!date) {
    error.value = t("tools.timestamp.invalid");
    return;
  }
  applyDate(date);
}

applyNow();
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn" @click="applyNow">
            {{ t("common.tool.actions.now") }}
          </button>
          <CopyButton
            :text="utc"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="seconds === '' && millis === '' && local === '' && utc === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>

      <div class="hy-form-row">
        <div class="hy-field">
          <label for="ts-seconds">{{ t("tools.timestamp.seconds") }}</label>
          <input
            id="ts-seconds"
            v-model="seconds"
            class="hy-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            @change="onSecondsChange"
          />
        </div>
        <div class="hy-field">
          <label for="ts-millis">{{ t("tools.timestamp.millis") }}</label>
          <input
            id="ts-millis"
            v-model="millis"
            class="hy-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            @change="onMillisChange"
          />
        </div>
      </div>

      <div class="hy-field hy-field--plain">
        <label for="ts-local">{{ t("tools.timestamp.local") }}</label>
        <input
          id="ts-local"
          v-model="local"
          class="hy-input"
          type="datetime-local"
          step="1"
          @change="onLocalChange"
        />
      </div>

      <div class="hy-field hy-field--plain">
        <span class="hy-note">{{ t("tools.timestamp.utc") }}</span>
        <div class="hy-result hy-result--mono" aria-live="polite">{{ utc || "—" }}</div>
      </div>

      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>
  </div>
</template>
