<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { ARTICLE_FORMAT_DEFAULTS, formatArticle } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("");
const indent = ref(ARTICLE_FORMAT_DEFAULTS.indent);
const paragraphSpacing = ref(ARTICLE_FORMAT_DEFAULTS.paragraphSpacing);
const cjkSpacing = ref(ARTICLE_FORMAT_DEFAULTS.cjkSpacing);
const punctuation = ref(ARTICLE_FORMAT_DEFAULTS.punctuation);

const output = computed(() =>
  formatArticle(input.value, {
    indent: indent.value,
    paragraphSpacing: paragraphSpacing.value,
    cjkSpacing: cjkSpacing.value,
    punctuation: punctuation.value,
  }),
);

function fillSample(): void {
  input.value = t("tools.article-format.sample");
}

function clearAll(): void {
  input.value = "";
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
      <p class="hy-note">{{ t("tools.article-format.hint") }}</p>
      <textarea
        id="article-format-input"
        v-model="input"
        class="hy-textarea"
        rows="13"
        spellcheck="false"
        :placeholder="t('tools.article-format.placeholder')"
      />
      <div class="hy-options">
        <label class="hy-check">
          <input v-model="indent" type="checkbox" />
          <span>{{ t("tools.article-format.indent") }}</span>
        </label>
        <label class="hy-check">
          <input v-model="paragraphSpacing" type="checkbox" />
          <span>{{ t("tools.article-format.paragraphSpacing") }}</span>
        </label>
        <label class="hy-check">
          <input v-model="cjkSpacing" type="checkbox" />
          <span>{{ t("tools.article-format.cjkSpacing") }}</span>
        </label>
        <label class="hy-check">
          <input v-model="punctuation" type="checkbox" />
          <span>{{ t("tools.article-format.punctuation") }}</span>
        </label>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!output"
        />
      </div>
      <textarea
        id="article-format-output"
        class="hy-textarea hy-result--mono"
        :value="output"
        readonly
        rows="16"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
      <p v-if="!input.trim()" class="hy-note">{{ t("tools.article-format.empty") }}</p>
      <p v-else class="hy-note">{{ t("tools.article-format.note") }}</p>
    </section>
  </div>
</template>
