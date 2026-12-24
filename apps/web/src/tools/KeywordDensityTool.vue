<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { analyzeKeywordDensity, keywordStats } from "@haoyang/seo-tools";

const { t } = useI18n();

const text = ref("");
const keyword = ref("");

const analysis = computed(() => analyzeKeywordDensity(text.value, { limit: 30 }));
const target = computed(() => keywordStats(text.value, keyword.value));
const hasText = computed(() => text.value.trim().length > 0);

function fillSample(): void {
  text.value = t("tools.keyword-density.sample");
  keyword.value = t("tools.keyword-density.sampleKeyword");
}

function clearAll(): void {
  text.value = "";
  keyword.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.keyword-density.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="kd-keyword">{{ t("tools.keyword-density.keyword") }}</label>
        <input
          id="kd-keyword"
          v-model="keyword"
          class="hy-input"
          type="text"
          spellcheck="false"
          :placeholder="t('tools.keyword-density.keywordPh')"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="kd-text">{{ t("tools.keyword-density.text") }}</label>
        <textarea
          id="kd-text"
          v-model="text"
          class="hy-textarea"
          rows="12"
          spellcheck="false"
          :placeholder="t('tools.keyword-density.placeholder')"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="!hasText" class="hy-note">{{ t("tools.keyword-density.empty") }}</p>
      <template v-else>
        <dl v-if="keyword.trim()" id="kd-target" class="hy-kv">
          <dt>{{ t("tools.keyword-density.keyword") }}</dt>
          <dd class="hy-code">{{ target.keyword }}</dd>
          <dt>{{ t("tools.keyword-density.count") }}</dt>
          <dd class="hy-code">{{ target.count }}</dd>
          <dt>{{ t("tools.keyword-density.density") }}</dt>
          <dd class="hy-code">{{ target.density }}%</dd>
          <dt>{{ t("tools.keyword-density.totalChars") }}</dt>
          <dd class="hy-code">{{ analysis.totalChars }}</dd>
        </dl>
        <h3 class="kd-subtitle">{{ t("tools.keyword-density.topTitle") }}</h3>
        <table v-if="analysis.rows.length" id="kd-table" class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.keyword-density.colWord") }}</th>
              <th>{{ t("tools.keyword-density.colCount") }}</th>
              <th>{{ t("tools.keyword-density.colLength") }}</th>
              <th>{{ t("tools.keyword-density.colDensity") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in analysis.rows" :key="row.word">
              <td class="hy-code">{{ row.word }}</td>
              <td>{{ row.count }}</td>
              <td>{{ row.length }}</td>
              <td>{{ row.density }}%</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="hy-note">{{ t("tools.keyword-density.noRows") }}</p>
        <p class="hy-note">{{ t("tools.keyword-density.note") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.kd-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--hy-muted);
}
</style>
