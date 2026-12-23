<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { wordFreq } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("昊炀工具箱 打开就能用。HAOYANG tools you can use right away.");

const stats = computed(() => wordFreq(input.value));

const summary = computed(() => {
  const s = stats.value;
  return [
    { label: t("tools.wordfreq.latin"), value: String(s.latinCount) },
    { label: t("tools.wordfreq.cjk"), value: String(s.cjkCount) },
    { label: t("tools.wordfreq.minutes"), value: s.minutes ? t("tools.wordfreq.about", { n: s.minutes }) : "—" },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        rows="12"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl class="hy-kv">
        <template v-for="row in summary" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <div v-if="stats.rows.length" class="wf-wrap">
        <table class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.wordfreq.word") }}</th>
              <th>{{ t("tools.wordfreq.count") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in stats.rows" :key="row.word">
              <td class="hy-code">{{ row.word }}</td>
              <td class="hy-code">{{ row.count }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="hy-note">{{ t("tools.wordfreq.empty") }}</p>
    </section>
  </div>
</template>

<style scoped>
.wf-wrap {
  max-height: 420px;
  overflow: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
</style>
