<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { generateArticle, type ArticleLocale } from "@haoyang/text-tools";

const { t, locale } = useI18n();

const topic = ref(t("tools.article.defaultTopic"));
const count = ref<string | number>(3);
const output = ref("");

function run(): void {
  const n = Number(String(count.value ?? "").trim());
  const loc: ArticleLocale = locale.value === "en-US" ? "en-US" : locale.value === "zh-TW" ? "zh-TW" : "zh-CN";
  output.value = generateArticle(topic.value, Number.isFinite(n) ? n : 3, loc);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="article-topic">{{ t("tools.article.topic") }}</label>
        <input
          id="article-topic"
          v-model="topic"
          class="hy-input"
          type="text"
          :placeholder="t('tools.article.placeholder')"
          autocomplete="off"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="article-count">{{ t("tools.article.paragraphs") }}</label>
        <input id="article-count" v-model="count" class="hy-input" type="number" min="1" max="8" step="1" />
      </div>
      <div class="article-actions">
        <button type="button" class="hy-btn hy-btn--primary" @click="run">{{ t("common.tool.actions.generate") }}</button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="output = ''">{{ t("common.tool.actions.clear") }}</button>
      </div>
      <p class="hy-note">{{ t("tools.article.hint") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="output === ''"
        />
      </div>
      <textarea
        id="article-output"
        class="hy-textarea"
        :value="output"
        readonly
        rows="14"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.article-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0;
}
</style>
