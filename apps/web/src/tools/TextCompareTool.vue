<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { diffLines } from "@haoyang/file-tools";

const { t } = useI18n();
const left = ref("");
const right = ref("");
const rows = computed(() => diffLines(left.value, right.value));

function fillSample(): void {
  left.value = t("tools.text-compare.sampleLeft");
  right.value = t("tools.text-compare.sampleRight");
}

function clearAll(): void {
  left.value = "";
  right.value = "";
}
</script>

<template>
  <div class="tool-stack">
    <div class="tool-grid">
      <section class="hy-panel">
        <div class="hy-panel__head">
          <h2>{{ t("tools.text-compare.left") }}</h2>
          <div class="hy-panel__actions">
            <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
              {{ t("common.tool.actions.sample") }}
            </button>
            <button
              type="button"
              class="hy-btn hy-btn--ghost"
              :disabled="left === '' && right === ''"
              @click="clearAll"
            >
              {{ t("common.tool.actions.clear") }}
            </button>
          </div>
        </div>
        <textarea
          v-model="left"
          class="hy-textarea"
          :aria-label="t('tools.text-compare.left')"
          spellcheck="false"
        />
      </section>

      <section class="hy-panel">
        <div class="hy-panel__head">
          <h2>{{ t("tools.text-compare.right") }}</h2>
        </div>
        <textarea
          v-model="right"
          class="hy-textarea"
          :aria-label="t('tools.text-compare.right')"
          spellcheck="false"
        />
      </section>
    </div>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <div v-if="rows.length" class="hy-diff" role="region" :aria-label="t('common.tool.output')">
        <span
          v-for="(row, index) in rows"
          :key="index"
          class="hy-diff__row"
          :class="{
            'hy-diff__row--add': row.type === 'add',
            'hy-diff__row--del': row.type === 'del',
          }"
          >{{ row.type === "add" ? "+ " : row.type === "del" ? "- " : "  " }}{{ row.text || " " }}</span
        >
      </div>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
