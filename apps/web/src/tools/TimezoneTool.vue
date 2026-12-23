<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { convertTimeZone, TIME_ZONES } from "@haoyang/life-tools";

const { t } = useI18n();

function nowLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function zoneLabel(zone: string): string {
  return t(`tools.timezone.z.${zone.replace(/\//g, "_")}`);
}

const when = ref(nowLocal());
const from = ref("Asia/Shanghai");
const to = ref("UTC");
const error = ref("");
const result = ref<{ instant: string; from: string; to: string } | null>(null);

function run(): void {
  try {
    result.value = convertTimeZone(when.value, from.value, to.value);
    error.value = "";
  } catch {
    result.value = null;
    error.value = t("tools.timezone.invalid");
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="tz-when">{{ t("tools.timezone.when") }}</label>
        <input id="tz-when" v-model="when" class="hy-input" type="datetime-local" />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tz-from">{{ t("tools.timezone.from") }}</label>
          <select id="tz-from" v-model="from" class="hy-select">
            <option v-for="zone in TIME_ZONES" :key="zone" :value="zone">{{ zoneLabel(zone) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tz-to">{{ t("tools.timezone.to") }}</label>
          <select id="tz-to" v-model="to" class="hy-select">
            <option v-for="zone in TIME_ZONES" :key="zone" :value="zone">{{ zoneLabel(zone) }}</option>
          </select>
        </div>
      </div>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="run">{{ t("common.tool.actions.convert") }}</button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result" class="hy-kv">
        <dt>{{ t("tools.timezone.from") }}</dt>
        <dd class="hy-code">{{ result.from }}</dd>
        <dt>{{ t("tools.timezone.to") }}</dt>
        <dd class="hy-code">{{ result.to }}</dd>
        <dt>{{ t("tools.timezone.utc") }}</dt>
        <dd class="hy-code">{{ result.instant }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
