<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { toSlug } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("汉字转拼音 Hello World!");
const output = computed(() => toSlug(input.value));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="slugify-input">{{ t("tools.slugify.placeholder") }}</label>
        <input
          id="slugify-input"
          v-model="input"
          class="hy-input"
          type="text"
          :placeholder="t('tools.slugify.placeholder')"
          spellcheck="false"
          autocomplete="off"
        />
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
          :disabled="output === ''"
        />
      </div>
      <p v-if="output" class="hy-result hy-result--mono">{{ output }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
