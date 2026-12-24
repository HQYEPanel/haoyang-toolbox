<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { htmlToMarkdown, markdownToHtml } from "@haoyang/text-tools";

const { t } = useI18n();

type Mode = "html2md" | "md2html";

const MODES: { value: Mode; labelKey: string }[] = [
  { value: "html2md", labelKey: "tools.html-markdown.modeHtml2Md" },
  { value: "md2html", labelKey: "tools.html-markdown.modeMd2Html" },
];

const mode = ref<Mode>("html2md");
const input = ref("");

const output = computed(() => (mode.value === "html2md" ? htmlToMarkdown(input.value) : markdownToHtml(input.value)));

function onMode(event: Event): void {
  const next = (event.target as HTMLSelectElement).value as Mode;
  mode.value = next;
  input.value = "";
}

function fillSample(): void {
  input.value = t(mode.value === "html2md" ? "tools.html-markdown.sampleHtml" : "tools.html-markdown.sampleMarkdown");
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
      <div class="hy-field hy-field--plain">
        <label for="html-markdown-mode">{{ t("tools.html-markdown.mode") }}</label>
        <select id="html-markdown-mode" class="hy-select" :value="mode" @change="onMode">
          <option v-for="item in MODES" :key="item.value" :value="item.value">{{ t(item.labelKey) }}</option>
        </select>
      </div>
      <p class="hy-note">{{ t(`tools.html-markdown.hint.${mode}`) }}</p>
      <textarea
        id="html-markdown-input"
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="13"
        spellcheck="false"
        :placeholder="t(`tools.html-markdown.placeholder.${mode}`)"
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
        id="html-markdown-output"
        class="hy-textarea hy-result--mono"
        :value="output"
        readonly
        rows="16"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
      <p v-if="!input.trim()" class="hy-note">{{ t("tools.html-markdown.empty") }}</p>
      <p v-else class="hy-note">{{ t("tools.html-markdown.note") }}</p>
    </section>
  </div>
</template>
