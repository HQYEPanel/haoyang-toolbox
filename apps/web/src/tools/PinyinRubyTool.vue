<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { annotatePinyin, toRubyHtml, type PinyinTone } from "@haoyang/text-tools";

const { t } = useI18n();

const SAMPLE_TEXT = "重庆银行欢迎您，Hello 2026！\n让每个汉字都带上准确的拼音。";

const text = ref(SAMPLE_TEXT);
const tone = ref<PinyinTone>("symbol");

const chars = computed(() => annotatePinyin(text.value, tone.value));
const html = computed(() => toRubyHtml(text.value, tone.value));

function loadSample(): void {
  text.value = SAMPLE_TEXT;
  tone.value = "symbol";
}

function clearAll(): void {
  text.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="ruby-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pinyin-ruby.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="ruby-input">{{ t("tools.pinyin-ruby.inputLabel") }}</label>
        <textarea
          id="ruby-input"
          v-model="text"
          class="hy-textarea"
          rows="8"
          spellcheck="false"
          :placeholder="t('tools.pinyin-ruby.inputPlaceholder')"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="ruby-tone">{{ t("tools.pinyin-ruby.toneLabel") }}</label>
        <select id="ruby-tone" v-model="tone" class="hy-select">
          <option value="symbol">{{ t("tools.pinyin-ruby.tones.symbol") }}</option>
          <option value="num">{{ t("tools.pinyin-ruby.tones.num") }}</option>
          <option value="none">{{ t("tools.pinyin-ruby.tones.none") }}</option>
        </select>
      </div>
      <p class="hy-note">{{ t("tools.pinyin-ruby.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pinyin-ruby.previewTitle") }}</h2>
      </div>
      <p v-if="!text.trim()" id="ruby-empty" class="hy-note">{{ t("tools.pinyin-ruby.empty") }}</p>
      <div v-else id="ruby-preview" class="ruby-preview">
        <template v-for="(item, index) in chars" :key="index">
          <br v-if="item.char === '\n'" />
          <span v-else class="ruby-item" :class="{ 'ruby-item--han': item.isHan }">
            <span class="ruby-py">{{ item.pinyin }}</span>
            <span class="ruby-char">{{ item.char === " " ? "\u00a0" : item.char }}</span>
          </span>
        </template>
      </div>

      <div class="hy-panel__head ruby-html-head">
        <h2>{{ t("tools.pinyin-ruby.htmlTitle") }}</h2>
        <CopyButton
          :text="html"
          :label="t('tools.pinyin-ruby.copyHtml')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!html"
        />
      </div>
      <textarea
        id="ruby-html"
        class="hy-textarea hy-result--mono"
        rows="5"
        readonly
        spellcheck="false"
        :value="html"
        :aria-label="t('tools.pinyin-ruby.htmlTitle')"
      />
    </section>
  </div>
</template>

<style scoped>
.ruby-preview {
  min-height: 140px;
  padding: 14px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface);
  line-height: 2.4;
  white-space: pre-wrap;
  word-break: break-word;
}
.ruby-item {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  vertical-align: bottom;
  min-width: 1em;
  margin: 0 1px;
}
.ruby-py {
  min-height: 1.25em;
  font-size: 12px;
  line-height: 1.25;
  color: var(--hy-accent, #0f766e);
  font-family: "Lucida Sans Unicode", "Segoe UI", sans-serif;
  white-space: nowrap;
}
.ruby-char {
  font-size: 20px;
  line-height: 1.2;
}
.ruby-item--han .ruby-char {
  font-weight: 600;
}
.ruby-html-head {
  margin-top: 16px;
}
</style>
