<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcGpa } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("数学 90 3\n英语 85 2");

const result = computed(() => {
  if (!input.value.trim()) return { ok: false as const };
  try {
    return { ok: true as const, ...calcGpa(input.value) };
  } catch {
    return { ok: false as const };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!input" @click="input = ''">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.gpa.hint") }}</p>
      <textarea v-model="input" class="hy-textarea" spellcheck="false" :aria-label="t('tools.gpa.name')" />
      <p v-if="!result.ok && input.trim()" class="hy-error" role="alert">{{ t("tools.gpa.invalid") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <template v-if="result.ok">
        <dl class="hy-kv">
          <dt>{{ t("tools.gpa.avg") }}</dt>
          <dd class="hy-code">{{ result.gpa.toFixed(2) }}</dd>
          <dt>{{ t("tools.gpa.credits") }}</dt>
          <dd class="hy-code">{{ result.credits }}</dd>
        </dl>
        <table class="hy-table">
          <tbody>
            <tr v-for="(row, index) in result.rows" :key="index">
              <td>{{ row.name }}</td>
              <td class="hy-code">{{ row.score }}</td>
              <td class="hy-code">{{ row.gpa }}</td>
            </tr>
          </tbody>
        </table>
      </template>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
