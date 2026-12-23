<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { currentJieQi, jieQiYear, nextJieQi, type JieQiItem } from "@haoyang/culture-tools";

const { t } = useI18n();

const now = new Date();
const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const thisYear = now.getFullYear();

const year = ref(thisYear);

const list = computed<JieQiItem[]>(() => {
  try {
    return jieQiYear(year.value);
  } catch {
    return [];
  }
});

const next = computed(() => {
  try {
    return nextJieQi(todayIso);
  } catch {
    return null;
  }
});

const current = computed(() => {
  try {
    return currentJieQi(todayIso);
  } catch {
    return null;
  }
});

function statusOf(item: JieQiItem): string {
  if (year.value < thisYear) return t("tools.jieqi.passed");
  if (year.value > thisYear) return t("tools.jieqi.later");
  if (item.date < todayIso) return t("tools.jieqi.passed");
  if (item.date === todayIso) return t("tools.jieqi.upcoming");
  return t("tools.jieqi.later");
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="year -= 1">{{ t("tools.jieqi.prevYear") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="year === thisYear" @click="year = thisYear">
            {{ t("tools.jieqi.thisYear") }}
          </button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="year += 1">{{ t("tools.jieqi.nextYear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.jieqi.hint") }}</p>
      <dl class="hy-kv">
        <template v-if="next">
          <dt>{{ t("tools.jieqi.next") }}</dt>
          <dd class="hy-code">{{ next.item.name }} · {{ next.item.date }}</dd>
          <dt>{{ t("tools.jieqi.countdown") }}</dt>
          <dd class="hy-code">{{ t("tools.jieqi.daysLeft", { days: next.daysLeft }) }}</dd>
        </template>
        <template v-if="current">
          <dt>{{ t("tools.jieqi.current") }}</dt>
          <dd class="hy-code">{{ t("tools.jieqi.currentValue", { name: current.name, day: current.dayIndex + 1 }) }}</dd>
        </template>
      </dl>
      <p class="hy-note">{{ t("tools.jieqi.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ year }} · {{ t("tools.jieqi.name") }}</h2>
      </div>
      <table v-if="list.length" class="hy-table">
        <thead>
          <tr>
            <th>{{ t("tools.jieqi.name") }}</th>
            <th>{{ t("tools.jieqi.date") }}</th>
            <th>{{ t("tools.jieqi.status") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in list" :key="item.name">
            <td>{{ item.name }}</td>
            <td class="hy-code">{{ item.date }}</td>
            <td>{{ statusOf(item) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
