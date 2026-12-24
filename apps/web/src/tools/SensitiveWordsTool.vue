<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  buildWordList,
  findSensitiveHits,
  markSensitiveSegments,
  summarizeSensitiveHits,
  type SensitiveCategory,
} from "@haoyang/text-tools";

const { t } = useI18n();

const SAMPLE_TEXT =
  "这是全网最好的产品，国家级品质保证，100% 纯天然无副作用，现在加微信领取专属优惠，错过再无！";
const CATEGORY_ORDER: SensitiveCategory[] = ["absolute", "promise", "medical", "traffic", "custom"];

const text = ref(SAMPLE_TEXT);
const useDefault = ref(true);
const custom = ref("");

const words = computed(() => buildWordList(custom.value, useDefault.value));
const hits = computed(() => findSensitiveHits(text.value, words.value));
const segments = computed(() => markSensitiveSegments(text.value, hits.value));
const summary = computed(() => summarizeSensitiveHits(hits.value));

const grouped = computed(() => {
  const map = new Map<string, { word: string; category: SensitiveCategory; count: number }>();
  for (const hit of hits.value) {
    const key = hit.word.toLowerCase();
    const found = map.get(key);
    if (found) found.count += 1;
    else map.set(key, { word: hit.word, category: hit.category, count: 1 });
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
});

const categoryStats = computed(() =>
  CATEGORY_ORDER.map((cat) => ({ cat, count: summary.value.byCategory[cat] ?? 0 })).filter((item) => item.count > 0),
);
const customCount = computed(() => words.value.filter((item) => item.category === "custom").length);
const builtinCount = computed(() => words.value.length - customCount.value);

function loadSample(): void {
  text.value = SAMPLE_TEXT;
  custom.value = "";
  useDefault.value = true;
}

function clearAll(): void {
  text.value = "";
  custom.value = "";
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="sens-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.sensitive-words.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="sens-text">{{ t("tools.sensitive-words.textLabel") }}</label>
        <textarea
          id="sens-text"
          v-model="text"
          class="hy-textarea"
          rows="7"
          spellcheck="false"
          :placeholder="t('tools.sensitive-words.textPlaceholder')"
        />
      </div>
      <label class="hy-check sens-check" for="sens-default">
        <input id="sens-default" v-model="useDefault" type="checkbox" />
        <span>{{ t("tools.sensitive-words.useDefault") }}（{{ builtinCount }}）</span>
      </label>
      <div class="hy-field hy-field--plain">
        <label for="sens-custom">{{ t("tools.sensitive-words.customLabel") }}</label>
        <textarea
          id="sens-custom"
          v-model="custom"
          class="hy-textarea hy-result--mono"
          rows="3"
          spellcheck="false"
          :placeholder="t('tools.sensitive-words.customPlaceholder')"
        />
      </div>
      <p class="hy-note">{{ t("tools.sensitive-words.customHint") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.sensitive-words.resultTitle") }}</h2>
        <span v-if="hits.length" id="sens-summary" class="hy-note">
          {{ t("tools.sensitive-words.summary", { total: summary.total, unique: summary.unique }) }}
        </span>
      </div>

      <template v-if="text.trim()">
        <p class="hy-note">{{ t("tools.sensitive-words.previewTitle") }}</p>
        <div id="sens-preview" class="sens-preview">
          <template v-for="(seg, index) in segments" :key="index">
            <mark v-if="seg.hit" class="sens-hit" :class="`sens-hit--${seg.category}`" :data-word="seg.text">{{ seg.text }}</mark>
            <span v-else>{{ seg.text }}</span>
          </template>
        </div>

        <template v-if="hits.length">
          <div id="sens-cats" class="hy-chips sens-cats">
            <span v-for="item in categoryStats" :key="item.cat" class="hy-chip" :class="`sens-chip--${item.cat}`">
              {{ t(`tools.sensitive-words.categories.${item.cat}`) }} {{ item.count }}
            </span>
          </div>
          <table id="sens-hits" class="hy-table sens-table">
            <thead>
              <tr>
                <th scope="col">{{ t("tools.sensitive-words.wordCol") }}</th>
                <th scope="col">{{ t("tools.sensitive-words.categoryCol") }}</th>
                <th scope="col">{{ t("tools.sensitive-words.countCol") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in grouped" :key="item.word">
                <td class="hy-code">{{ item.word }}</td>
                <td>{{ t(`tools.sensitive-words.categories.${item.category}`) }}</td>
                <td class="hy-code">{{ item.count }}</td>
              </tr>
            </tbody>
          </table>
        </template>
        <p v-else id="sens-empty" class="hy-note">{{ t("tools.sensitive-words.noHits") }}</p>
      </template>
      <p v-else id="sens-empty-text" class="hy-note">{{ t("tools.sensitive-words.empty") }}</p>

      <p id="sens-note" class="hy-note">{{ t("tools.sensitive-words.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.sens-check {
  margin: 10px 0;
}
.sens-preview {
  margin: 8px 0 12px;
  padding: 12px 14px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
  line-height: 1.9;
  white-space: pre-wrap;
  word-break: break-word;
}
.sens-hit {
  padding: 1px 3px;
  border-radius: 4px;
  color: #1f2937;
  font-weight: 700;
}
.sens-hit--absolute,
.sens-chip--absolute { background: #ffd9c9; }
.sens-hit--promise,
.sens-chip--promise { background: #ffe8bf; }
.sens-hit--medical,
.sens-chip--medical { background: #f6d6ea; }
.sens-hit--traffic,
.sens-chip--traffic { background: #cfe3f7; }
.sens-hit--custom,
.sens-chip--custom { background: #d9f0cf; }
.sens-cats {
  margin: 8px 0 10px;
}
.sens-table {
  max-width: 560px;
}
</style>
