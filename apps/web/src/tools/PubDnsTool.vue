<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { PUB_DNS } from "@haoyang/net-tools";

const { t } = useI18n();
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pubdns.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.pubdns.hint") }}</p>
      <div id="pubdns-list" class="pubdns-list">
        <div v-for="entry in PUB_DNS" :key="entry.name" class="pubdns-card">
          <div class="pubdns-head">
            <div>
              <p class="pubdns-name">{{ entry.name }}</p>
              <p v-if="entry.note" class="pubdns-note">{{ entry.note }}</p>
            </div>
            <CopyButton
              :text="entry.ipv4.join('\n')"
              :label="t('common.tool.actions.copy')"
              :copied-label="t('common.tool.actions.copied')"
              :failed-label="t('common.tool.actions.copyFailed')"
            />
          </div>
          <dl class="hy-kv pubdns-kv">
            <dt>IPv4</dt>
            <dd class="hy-code">{{ entry.ipv4.join(" · ") }}</dd>
            <template v-if="entry.ipv6?.length">
              <dt>IPv6</dt>
              <dd class="hy-code pubdns-v6">{{ entry.ipv6.join(" · ") }}</dd>
            </template>
          </dl>
        </div>
      </div>
      <p class="hy-note pubdns-foot">{{ t("tools.pubdns.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.pubdns-list {
  display: grid;
  gap: 10px;
  margin-top: 12px;
}
.pubdns-card {
  padding: 12px 14px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
.pubdns-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.pubdns-name {
  margin: 0;
  font-weight: 600;
  color: var(--hy-text);
}
.pubdns-note {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--hy-muted);
}
.pubdns-kv {
  margin-top: 10px;
}
.pubdns-v6 {
  word-break: break-all;
}
.pubdns-foot {
  margin-top: 12px;
}
</style>
