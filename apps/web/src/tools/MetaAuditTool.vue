<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { auditMeta, type AuditCheck } from "@haoyang/seo-tools";

const { t } = useI18n();

const html = ref("");

const result = computed(() => (html.value.trim() ? auditMeta(html.value) : null));

function checkLabel(id: string): string {
  return t(`tools.meta-audit.checks.${id}.label`);
}

function checkHint(id: string): string {
  return t(`tools.meta-audit.checks.${id}.hint`);
}

function statusLabel(status: AuditCheck["status"]): string {
  return t(`tools.meta-audit.status.${status}`);
}

function valueText(check: AuditCheck): string {
  const current = result.value;
  if (!current) return "—";
  switch (check.id) {
    case "title":
    case "description":
      return t("tools.meta-audit.charsValue", { n: check.value });
    case "h1":
    case "jsonld":
      return t("tools.meta-audit.countValue", { n: check.value });
    case "imgAlt":
      return t("tools.meta-audit.altValue", { missing: current.stats.missingAlt, total: current.stats.images });
    case "og": {
      if (!check.value) return "—";
      const parts = check.value
        .split(",")
        .filter(Boolean)
        .map((key) => t(`tools.meta-audit.og.${key}`));
      return parts.join(" / ");
    }
    default:
      return check.value || "—";
  }
}

function fillSample(): void {
  html.value = t("tools.meta-audit.sample");
}

function clearAll(): void {
  html.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.meta-audit.hint") }}</p>
      <textarea
        id="meta-audit-input"
        v-model="html"
        class="hy-textarea hy-result--mono"
        rows="14"
        spellcheck="false"
        :placeholder="t('tools.meta-audit.placeholder')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="!result" class="hy-note">{{ t("tools.meta-audit.empty") }}</p>
      <template v-else>
        <div id="meta-audit-score" class="ma-score">
          <span class="hy-stat__value">{{ result.score }}</span>
          <span class="hy-note">/ 100</span>
        </div>
        <p id="meta-audit-stats" class="hy-note">
          {{
            t("tools.meta-audit.statsLine", {
              images: result.stats.images,
              missingAlt: result.stats.missingAlt,
              links: result.stats.links,
              externalLinks: result.stats.externalLinks,
            })
          }}
        </p>
        <table id="meta-audit-table" class="hy-table ma-table">
          <thead>
            <tr>
              <th>{{ t("tools.meta-audit.colStatus") }}</th>
              <th>{{ t("tools.meta-audit.colItem") }}</th>
              <th>{{ t("tools.meta-audit.colValue") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="check in result.checks" :key="check.id" :data-check="check.id" :class="`ma-row--${check.status}`">
              <td>
                <span class="ma-badge" :class="`ma-badge--${check.status}`">{{ statusLabel(check.status) }}</span>
              </td>
              <td>
                <div class="ma-label">{{ checkLabel(check.id) }}</div>
                <div class="ma-hint">{{ checkHint(check.id) }}</div>
              </td>
              <td class="ma-value">
                <div>{{ valueText(check) }}</div>
                <div v-if="check.detail" class="ma-detail">{{ check.detail }}</div>
              </td>
            </tr>
          </tbody>
        </table>
        <p class="hy-note">{{ t("tools.meta-audit.note") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ma-score {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.ma-table td {
  vertical-align: top;
}

.ma-badge {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 12px;
  white-space: nowrap;
}

.ma-badge--pass {
  background: var(--hy-add-bg);
  color: var(--hy-add-text);
}

.ma-badge--warn {
  background: var(--hy-accent-soft);
  color: var(--hy-accent-strong);
}

.ma-badge--fail {
  background: var(--hy-danger-soft);
  color: var(--hy-danger);
}

.ma-label {
  font-weight: 500;
}

.ma-hint,
.ma-detail {
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--hy-muted);
  word-break: break-word;
}

.ma-value {
  word-break: break-word;
}
</style>
