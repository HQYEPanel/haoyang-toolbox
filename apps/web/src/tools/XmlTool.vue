<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { formatXml, jsonToXml, xmlToJson } from "@haoyang/dev-tools";

const { t } = useI18n();

type Mode = "format" | "toJson" | "fromJson";

const XML_SAMPLE = "<root><item>hello</item><item>world</item></root>";
const JSON_SAMPLE = '{\n  "hello": "world"\n}';

const mode = ref<Mode>("format");
const input = ref(XML_SAMPLE);

function onMode(event: Event): void {
  const next = (event.target as HTMLSelectElement).value as Mode;
  mode.value = next;
  const trimmed = input.value.trim();
  if (next === "fromJson" && trimmed.startsWith("<")) input.value = JSON_SAMPLE;
  if (next !== "fromJson" && trimmed.startsWith("{")) input.value = XML_SAMPLE;
}

const parsed = computed<{ output: string; error: string }>(() => {
  try {
    if (!input.value.trim()) return { output: "", error: "" };
    if (mode.value === "format") return { output: formatXml(input.value), error: "" };
    if (mode.value === "toJson") return { output: xmlToJson(input.value), error: "" };
    return { output: jsonToXml(input.value), error: "" };
  } catch {
    return { output: "", error: t("tools.xml.invalid") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="xml-mode">{{ t("tools.xml.mode") }}</label>
        <select id="xml-mode" class="hy-select" :value="mode" @change="onMode">
          <option value="format">{{ t("tools.xml.format") }}</option>
          <option value="toJson">{{ t("tools.xml.toJson") }}</option>
          <option value="fromJson">{{ t("tools.xml.fromJson") }}</option>
        </select>
      </div>
      <textarea
        id="xml-input"
        v-model="input"
        class="hy-textarea hy-code"
        rows="10"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="parsed.output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="parsed.output === ''"
        />
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <textarea
        id="xml-output"
        class="hy-textarea hy-code"
        :value="parsed.output"
        readonly
        rows="12"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
