<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { IP_TOOLBOX_SLUGS } from "@haoyang/net-tools";

const { t } = useI18n();
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.iptoolbox.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.iptoolbox.hint") }}</p>
      <div id="iptoolbox-links" class="iptb-grid">
        <router-link v-for="slug in IP_TOOLBOX_SLUGS" :key="slug" class="iptb-link" :to="`/tools/${slug}`">
          <span class="iptb-title">{{ t(`tools.${slug}.name`) }}</span>
          <span class="iptb-desc">{{ t(`tools.${slug}.description`) }}</span>
        </router-link>
      </div>
      <p class="hy-note iptb-foot">{{ t("tools.iptoolbox.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.iptb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
  margin-top: 12px;
}
.iptb-link {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
  color: var(--hy-text);
  text-decoration: none;
  transition: border-color 0.15s ease;
}
.iptb-link:hover {
  border-color: var(--hy-accent);
}
.iptb-title {
  font-weight: 600;
}
.iptb-desc {
  font-size: 12px;
  color: var(--hy-muted);
}
.iptb-foot {
  margin-top: 12px;
}
</style>
