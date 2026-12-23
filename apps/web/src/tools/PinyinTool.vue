<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { toPinyin, type PinyinTone } from "@haoyang/text-tools";

const { t } = useI18n();
const input = ref("汉语拼音");
const tone = ref<PinyinTone>("symbol");
const output = computed(() => toPinyin(input.value, tone.value));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === ''"
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.pinyin.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-field hy-field--plain" style="max-width: 220px">
        <label for="pinyin-tone">{{ t("tools.pinyin.toneLabel") }}</label>
        <select id="pinyin-tone" v-model="tone" class="hy-select">
          <option value="symbol">{{ t("tools.pinyin.mark") }}</option>
          <option value="num">{{ t("tools.pinyin.num") }}</option>
          <option value="none">{{ t("tools.pinyin.none") }}</option>
        </select>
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
        />
      </div>
      <textarea
        class="hy-textarea"
        :value="output"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
