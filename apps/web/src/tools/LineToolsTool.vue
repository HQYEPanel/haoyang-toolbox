<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { lineStats, transformLines, type LineAction } from "@haoyang/text-tools";

const { t } = useI18n();

const ACTIONS: { action: LineAction; labelKey: string }[] = [
  { action: "sort", labelKey: "tools.line-tools.sort" },
  { action: "sortDesc", labelKey: "tools.line-tools.sortDesc" },
  { action: "unique", labelKey: "tools.line-tools.unique" },
  { action: "reverse", labelKey: "tools.line-tools.reverse" },
  { action: "trim", labelKey: "tools.line-tools.trim" },
  { action: "shuffle", labelKey: "tools.line-tools.shuffle" },
];

const input = ref("");
const stats = computed(() => lineStats(input.value));

function apply(action: LineAction): void {
  input.value = transformLines(input.value, action);
}

function fillSample(): void {
  input.value = t("tools.line-tools.sample");
}
</script>

<template>
  <div class="tool-stack">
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
        :placeholder="t('tools.line-tools.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-panel__actions">
        <span class="hy-note">{{ t("tools.line-tools.lineCount", { count: stats.lines }) }}</span>
        <span class="hy-note">{{ t("tools.line-tools.nonempty", { count: stats.nonempty }) }}</span>
        <span class="hy-note">{{ t("tools.line-tools.uniqueCount", { count: stats.unique }) }}</span>
      </div>
      <div class="hy-seg">
        <button
          v-for="item in ACTIONS"
          :key="item.action"
          type="button"
          class="hy-btn"
          :disabled="input === ''"
          @click="apply(item.action)"
        >
          {{ t(item.labelKey) }}
        </button>
      </div>
    </section>
  </div>
</template>
