<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { sleepPlan } from "@haoyang/life-tools";

const { t } = useI18n();

const mode = ref<"sleepNow" | "wakeAt">("sleepNow");
const wakeTime = ref("07:00");

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

const plan = computed(() => {
  let origin = new Date();
  if (mode.value === "wakeAt") {
    const [hour, minute] = wakeTime.value.split(":").map(Number);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return [];
    origin = new Date(origin.getFullYear(), origin.getMonth(), origin.getDate(), hour, minute, 0, 0);
  }
  const items = sleepPlan(origin, mode.value);
  const dayOf = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return items.map((item) => {
    const days = Math.round((dayOf(item.at) - dayOf(origin)) / 86_400_000);
    return {
      key: item.cycles,
      label: t("tools.sleep.cycles", { n: item.cycles, h: item.hours }),
      time: `${pad2(item.at.getHours())}:${pad2(item.at.getMinutes())}`,
      dayOffset: days > 0 ? `+${days}` : days < 0 ? String(days) : "",
    };
  });
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.sleep.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="sleep-mode">{{ t("tools.sleep.mode") }}</label>
        <select id="sleep-mode" v-model="mode" class="hy-select">
          <option value="sleepNow">{{ t("tools.sleep.sleepNow") }}</option>
          <option value="wakeAt">{{ t("tools.sleep.wakeAt") }}</option>
        </select>
      </div>
      <div v-if="mode === 'wakeAt'" class="hy-field hy-field--plain">
        <label for="sleep-wake">{{ t("tools.sleep.wakeTime") }}</label>
        <input id="sleep-wake" v-model="wakeTime" class="hy-input" type="time" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="plan.length" class="hy-kv">
        <template v-for="item in plan" :key="item.key">
          <dt>{{ item.label }}</dt>
          <dd class="hy-code">{{ item.time }}{{ item.dayOffset }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
