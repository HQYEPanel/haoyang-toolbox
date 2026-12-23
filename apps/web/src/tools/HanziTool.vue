<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { inspectHanzi } from "@haoyang/text-tools";

const { t } = useI18n();

const query = ref("汉");
const items = computed(() => inspectHanzi(query.value, 48));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.hanzi.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="hanzi-input">{{ t("tools.hanzi.char") }}</label>
        <input
          id="hanzi-input"
          v-model="query"
          class="hy-input"
          type="text"
          :placeholder="t('tools.hanzi.placeholder')"
          autocomplete="off"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="!items.length" class="hy-note">{{ t("tools.hanzi.empty") }}</p>
      <div v-else class="hz-wrap">
        <table class="hy-table hz-table">
          <thead>
            <tr>
              <th>{{ t("tools.hanzi.char") }}</th>
              <th>{{ t("tools.hanzi.pinyin") }}</th>
              <th>{{ t("tools.hanzi.pinyinNum") }}</th>
              <th>{{ t("tools.hanzi.unicode") }}</th>
              <th>{{ t("tools.hanzi.utf8") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in items" :key="`${index}-${item.unicode}`">
              <td class="hz-char">{{ item.char }}</td>
              <td class="hy-code">{{ item.pinyin || "—" }}</td>
              <td class="hy-code hz-muted">{{ item.pinyinNum || "—" }}</td>
              <td class="hy-code">{{ item.unicode }}</td>
              <td class="hy-code hz-muted hz-utf8">{{ item.utf8Hex }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hy-note">{{ t("tools.hanzi.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.hz-wrap {
  overflow-x: auto;
}
.hz-table td {
  vertical-align: middle;
}
.hz-char {
  font-size: 20px;
  font-weight: 700;
}
.hz-muted {
  color: var(--hy-muted);
}
.hz-utf8 {
  font-size: 12px;
  white-space: nowrap;
}
</style>
