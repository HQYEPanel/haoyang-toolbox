<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { segmentChinese } from "@haoyang/text-tools";

const { t } = useI18n();

const SAMPLE =
  "我们每天都在用工具箱：格式化 JSON、处理文本、计算工程问题。\n昊炀开源工具箱，打开浏览器就能用，全部在本地完成，不上传数据。";

const input = ref(SAMPLE);
const removePunctuation = ref(false);

const result = computed(() =>
  segmentChinese(input.value, { removePunctuation: removePunctuation.value, topN: 12 })
);

const statItems = computed(() => [
  { key: "chars", id: "zs-chars", value: result.value.stats.chars },
  { key: "charsNoSpace", id: "zs-chars-nospace", value: result.value.stats.charsNoSpace },
  { key: "words", id: "zs-words", value: result.value.stats.words },
  { key: "unique", id: "zs-unique", value: result.value.stats.uniqueWords },
  { key: "sentences", id: "zs-sentences", value: result.value.stats.sentences },
  { key: "tokens", id: "zs-tokens-count", value: result.value.stats.tokens },
]);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" id="zs-sample" @click="input = SAMPLE">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            id="zs-clear"
            :disabled="input === ''"
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        id="zs-input"
        class="hy-textarea"
        :placeholder="t('tools.zh-segment.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <label class="zs-check" for="zs-remove">
        <input id="zs-remove" v-model="removePunctuation" type="checkbox" />
        <span>{{ t("tools.zh-segment.removePunctuation") }}</span>
      </label>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.zh-segment.statsTitle") }}</h2>
      </div>
      <div class="zs-stats">
        <div v-for="item in statItems" :key="item.key" class="zs-stat">
          <span class="zs-stat__label">{{ t(`tools.zh-segment.stats.${item.key}`) }}</span>
          <strong class="zs-stat__value hy-code" :id="item.id">{{ item.value }}</strong>
        </div>
      </div>

      <div class="hy-panel__head zs-head">
        <h2>{{ t("tools.zh-segment.tokensTitle") }}</h2>
      </div>
      <div v-if="result.tokens.length" id="zs-tokens" class="zs-tokens">
        <span
          v-for="(token, index) in result.tokens"
          :key="index"
          class="zs-token"
          :class="{ 'is-punct': !token.isWordLike }"
        >{{ token.text }}</span>
      </div>
      <p v-else class="hy-note" id="zs-empty">{{ t("tools.zh-segment.empty") }}</p>

      <div class="hy-panel__head zs-head">
        <h2>{{ t("tools.zh-segment.segmentedTitle") }}</h2>
        <CopyButton
          :text="result.segmentedText"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <textarea
        id="zs-segmented"
        class="hy-textarea hy-textarea--short zs-segmented"
        readonly
        spellcheck="false"
        :aria-label="t('tools.zh-segment.segmentedTitle')"
        :value="result.segmentedText"
      />
    </section>

    <section class="hy-panel zs-top-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.zh-segment.topTitle") }}</h2>
      </div>
      <div v-if="result.top.length" class="zs-top-wrap">
        <table class="hy-table" id="zs-top">
          <thead>
            <tr>
              <th>{{ t("tools.zh-segment.word") }}</th>
              <th>{{ t("tools.zh-segment.count") }}</th>
              <th>{{ t("tools.zh-segment.ratio") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in result.top" :key="row.word" class="zs-top-row">
              <td class="hy-code">{{ row.word }}</td>
              <td class="hy-code">{{ row.count }}</td>
              <td>
                <div class="zs-bar">
                  <span class="zs-bar__fill" :style="{ width: `${Math.max(4, row.ratio * 100)}%` }"></span>
                  <span class="zs-bar__text">{{ (row.ratio * 100).toFixed(1) }}%</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="hy-note" id="zs-top-empty">{{ t("tools.zh-segment.noTop") }}</p>
    </section>
  </div>
</template>

<style scoped>
.zs-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-top: 12px;
  font-size: 0.9rem;
  color: var(--hy-muted);
  cursor: pointer;
}
.zs-check input {
  width: 16px;
  height: 16px;
  accent-color: var(--hy-accent);
}
.zs-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(108px, 1fr));
  gap: 10px;
}
.zs-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface-2);
}
.zs-stat__label {
  font-size: 0.78rem;
  color: var(--hy-muted);
}
.zs-stat__value {
  font-size: 1.2rem;
}
.zs-head {
  margin-top: 18px;
}
.zs-tokens {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 230px;
  overflow: auto;
  padding: 10px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface-2);
}
.zs-token {
  padding: 2px 8px;
  border-radius: 7px;
  background: var(--hy-accent-soft);
  color: var(--hy-text);
  font-size: 0.92rem;
  line-height: 1.7;
  white-space: pre;
}
.zs-token.is-punct {
  background: transparent;
  color: var(--hy-muted);
  padding: 2px 2px;
}
.zs-segmented {
  min-height: 96px;
}
.zs-top-panel {
  grid-column: 1 / -1;
}
.zs-top-wrap {
  max-height: 380px;
  overflow: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
.zs-bar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 130px;
}
.zs-bar__fill {
  display: inline-block;
  height: 8px;
  border-radius: 999px;
  background: var(--hy-accent);
  opacity: 0.75;
}
.zs-bar__text {
  font-size: 0.78rem;
  color: var(--hy-muted);
  white-space: nowrap;
}
</style>
