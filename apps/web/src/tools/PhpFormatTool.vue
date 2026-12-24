<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { formatPhp } from "@haoyang/dev-tools";

const { t } = useI18n();

const PHP_SAMPLE = [
  "<?php",
  "function add($a,$b){if($a>0){return $a+$b;}else{return 0;}}",
  '$sum = add(1,2);',
  'echo "sum=" . $sum;',
].join("\n");

const input = ref("");
const output = computed(() => formatPhp(input.value));

function fillSample(): void {
  input.value = PHP_SAMPLE;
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
      <p class="hy-note">{{ t("tools.php-format.hint") }}</p>
      <textarea
        id="php-input"
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="15"
        spellcheck="false"
        :placeholder="t('tools.php-format.placeholder')"
      />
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
        id="php-output"
        class="hy-textarea hy-result--mono"
        readonly
        rows="15"
        spellcheck="false"
        :value="output"
        :aria-label="t('common.tool.output')"
      />
      <p class="hy-note">{{ t("tools.php-format.note") }}</p>
    </section>
  </div>
</template>
