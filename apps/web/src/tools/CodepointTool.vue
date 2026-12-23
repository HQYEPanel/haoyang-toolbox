<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { inspectChars } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("HAOYANG 中");
const rows = computed(() => inspectChars(input.value));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="codepoint-input">{{ t("tools.codepoint.input") }}</label>
        <textarea id="codepoint-input" v-model="input" class="hy-textarea hy-textarea--short" rows="4" spellcheck="false" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <span class="hy-chip">{{ rows.length }}</span>
      </div>
      <div v-if="rows.length" class="cp-wrap">
        <table class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.codepoint.char") }}</th>
              <th>Unicode</th>
              <th>{{ t("tools.codepoint.dec") }}</th>
              <th>UTF-8</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="`${row.index}-${row.hex}`">
              <td class="cp-char">{{ row.char }}</td>
              <td class="hy-code">{{ row.hex }}</td>
              <td class="hy-code">{{ row.dec }}</td>
              <td class="hy-code">{{ row.utf8 }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="hy-note">{{ t("tools.codepoint.empty") }}</p>
    </section>
  </div>
</template>

<style scoped>
.cp-wrap {
  overflow-x: auto;
}
.cp-char {
  font-size: 18px;
  line-height: 1.2;
}
</style>
