<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { diffJson, type JsonDiffRow } from "@haoyang/dev-tools";

const { t } = useI18n();

const left = ref('{\n  "name": "Ada",\n  "age": 36\n}');
const right = ref('{\n  "name": "Ada",\n  "age": 37,\n  "city": "Paris"\n}');

const parsed = computed<{ rows: JsonDiffRow[]; error: string }>(() => {
  try {
    return { rows: diffJson(left.value, right.value), error: "" };
  } catch {
    return { rows: [], error: t("tools.jsondiff.invalid") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="jd-grid">
        <div class="hy-field hy-field--plain">
          <label for="jsondiff-left">{{ t("tools.jsondiff.left") }}</label>
          <textarea id="jsondiff-left" v-model="left" class="hy-textarea hy-code" rows="10" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jsondiff-right">{{ t("tools.jsondiff.right") }}</label>
          <textarea id="jsondiff-right" v-model="right" class="hy-textarea hy-code" rows="10" spellcheck="false" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <p v-else-if="parsed.rows.length === 0" class="hy-note">{{ t("tools.jsondiff.same") }}</p>
      <template v-else>
        <div v-for="(row, index) in parsed.rows" :key="`${index}-${row.path}`" class="jd-row" :class="`jd-row--${row.kind}`">
          <p class="jd-path hy-code">{{ row.path }}</p>
          <p class="jd-line">
            <span class="jd-kind">{{ t(`tools.jsondiff.${row.kind}`) }}</span>
            <span v-if="row.left" class="hy-code">{{ row.left }}</span>
            <span v-if="row.left && row.right"> → </span>
            <span v-if="row.right" class="hy-code">{{ row.right }}</span>
          </p>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.jd-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.jd-row {
  margin-top: 8px;
  padding: 9px 12px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.jd-row--added {
  border-left: 3px solid var(--hy-add-text);
}
.jd-row--removed {
  border-left: 3px solid var(--hy-del-text);
}
.jd-row--changed {
  border-left: 3px solid var(--hy-accent);
}
.jd-path {
  font-size: 12px;
  color: var(--hy-muted);
}
.jd-line {
  margin-top: 4px;
  font-size: 13px;
  word-break: break-all;
}
.jd-kind {
  margin-right: 6px;
  font-weight: 600;
}
@media (max-width: 640px) {
  .jd-grid {
    grid-template-columns: 1fr;
  }
}
</style>
