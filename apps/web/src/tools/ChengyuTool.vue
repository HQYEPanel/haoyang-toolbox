<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CHENGYU_COUNT, searchChengyu } from "@haoyang/text-tools";

const { t } = useI18n();

const query = ref("一");
const items = computed(() => searchChengyu(query.value, 40));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.chengyu.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="chengyu-input">{{ t("tools.chengyu.count") }}</label>
        <input
          id="chengyu-input"
          v-model="query"
          class="hy-input"
          type="search"
          :placeholder="t('tools.chengyu.placeholder')"
          autocomplete="off"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <span class="hy-note">{{ items.length }} {{ t("tools.chengyu.count") }}</span>
      </div>
      <p v-if="!items.length" class="hy-note">{{ t("tools.chengyu.empty") }}</p>
      <ul v-else class="cy-list">
        <li v-for="item in items" :key="item.word" class="cy-item">
          <div class="cy-head">
            <span class="cy-word">{{ item.word }}</span>
            <span class="cy-pinyin hy-code">{{ item.pinyin }}</span>
          </div>
          <p class="cy-meaning">{{ item.meaning }}</p>
          <p v-if="item.example" class="cy-example">{{ t("tools.chengyu.example") }}：{{ item.example }}</p>
        </li>
      </ul>
      <p class="hy-note">{{ t("tools.chengyu.note") }} · {{ CHENGYU_COUNT }} {{ t("tools.chengyu.count") }}</p>
    </section>
  </div>
</template>

<style scoped>
.cy-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.cy-item {
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.cy-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.cy-word {
  font-size: 17px;
  font-weight: 700;
}
.cy-pinyin {
  font-size: 12px;
  color: var(--hy-muted);
}
.cy-meaning {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.7;
}
.cy-example {
  margin-top: 4px;
  font-size: 12px;
  color: var(--hy-muted);
}
</style>
