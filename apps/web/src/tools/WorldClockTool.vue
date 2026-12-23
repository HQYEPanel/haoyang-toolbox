<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatInZone, TIME_ZONES } from "@haoyang/life-tools";

const { t } = useI18n();

const now = ref(new Date());
let timer: number | undefined;

onMounted(() => {
  timer = window.setInterval(() => {
    now.value = new Date();
  }, 1000);
});
onUnmounted(() => {
  if (timer !== undefined) window.clearInterval(timer);
});

const beijing = computed(() => formatInZone(now.value, "Asia/Shanghai"));

const rows = computed(() =>
  TIME_ZONES.map((zone) => ({
    zone,
    label: t(`tools.timezone.z.${zone.replace(/\//g, "_")}`),
    value: formatInZone(now.value, zone),
  })),
);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="wc-hero">
        <div class="wc-hero-label">{{ t("tools.worldclock.beijing") }}</div>
        <div class="wc-hero-time">{{ beijing.slice(11) }}</div>
        <div class="wc-hero-date">{{ beijing.slice(0, 10) }}</div>
        <router-link class="wc-link" to="/tools/bjtime">{{ t("tools.worldclock.syncLink") }}</router-link>
      </div>
    </section>

    <section class="hy-panel">
      <table class="hy-table wc-table">
        <thead>
          <tr>
            <th>{{ t("tools.timezone.from") }}</th>
            <th>{{ t("tools.timezone.to") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.zone">
            <td>{{ row.label }} <span class="wc-zone">{{ row.zone }}</span></td>
            <td class="hy-code">{{ row.value }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style scoped>
.wc-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 0 6px;
  text-align: center;
}
.wc-hero-label {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--hy-muted);
}
.wc-hero-time {
  font-family: var(--hy-mono);
  font-size: 44px;
  font-weight: 800;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  color: var(--hy-text);
}
.wc-hero-date {
  font-size: 14px;
  color: var(--hy-muted);
}
.wc-link {
  margin-top: 6px;
  font-size: 13px;
  color: var(--hy-accent);
}
.wc-table td {
  vertical-align: top;
}
.wc-zone {
  margin-left: 6px;
  font-family: var(--hy-mono);
  font-size: 11.5px;
  color: var(--hy-muted);
}
@media (max-width: 640px) {
  .wc-hero-time {
    font-size: 34px;
  }
}
</style>
