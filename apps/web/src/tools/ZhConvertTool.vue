<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { convertZh } from "@haoyang/text-tools";

const { t } = useI18n();
const input = ref("");
const output = ref("");

function run(direction: "s2t" | "t2s"): void {
  output.value = convertZh(input.value, direction);
}

function fillSample(): void {
  input.value = t("tools.zhconvert.sample");
}

function clearAll(): void {
  input.value = "";
  output.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === '' && output === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-panel__actions">
        <button type="button" class="hy-btn hy-btn--primary" @click="run('s2t')">
          {{ t("tools.zhconvert.toTrad") }}
        </button>
        <button type="button" class="hy-btn hy-btn--primary" @click="run('t2s')">
          {{ t("tools.zhconvert.toSimp") }}
        </button>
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
