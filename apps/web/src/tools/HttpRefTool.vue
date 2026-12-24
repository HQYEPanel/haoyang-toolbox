<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { convertZh } from "@haoyang/text-tools";
import { HTTP_HEADERS, HTTP_METHODS, HTTP_PORTS, HTTP_STATUS } from "@haoyang/dev-tools";

const { t, locale } = useI18n();

type Tab = "status" | "methods" | "headers" | "ports";

const TABS: { id: Tab; labelKey: string }[] = [
  { id: "status", labelKey: "tools.http-ref.tabs.status" },
  { id: "methods", labelKey: "tools.http-ref.tabs.methods" },
  { id: "headers", labelKey: "tools.http-ref.tabs.headers" },
  { id: "ports", labelKey: "tools.http-ref.tabs.ports" },
];

const tab = ref<Tab>("status");
const search = ref("");

function desc(row: { zh: string; en: string }): string {
  if (locale.value === "en-US") return row.en;
  if (locale.value === "zh-TW") return convertZh(row.zh, "s2t");
  return row.zh;
}

const query = computed(() => search.value.trim().toLowerCase());

const statusRows = computed(() =>
  HTTP_STATUS.filter((row) => {
    const q = query.value;
    if (!q) return true;
    return (
      String(row.code).includes(q) ||
      row.name.toLowerCase().includes(q) ||
      desc(row).toLowerCase().includes(q)
    );
  }),
);

const methodRows = computed(() =>
  HTTP_METHODS.filter((row) => {
    const q = query.value;
    if (!q) return true;
    return row.method.toLowerCase().includes(q) || desc(row).toLowerCase().includes(q);
  }),
);

const headerRows = computed(() =>
  HTTP_HEADERS.filter((row) => {
    const q = query.value;
    if (!q) return true;
    return (
      row.name.toLowerCase().includes(q) ||
      row.example.toLowerCase().includes(q) ||
      desc(row).toLowerCase().includes(q)
    );
  }),
);

const portRows = computed(() =>
  HTTP_PORTS.filter((row) => {
    const q = query.value;
    if (!q) return true;
    return (
      String(row.port).includes(q) ||
      row.name.toLowerCase().includes(q) ||
      desc(row).toLowerCase().includes(q)
    );
  }),
);

const total = computed(() => {
  if (tab.value === "status") return statusRows.value.length;
  if (tab.value === "methods") return methodRows.value.length;
  if (tab.value === "headers") return headerRows.value.length;
  return portRows.value.length;
});

function setTab(next: Tab): void {
  tab.value = next;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.http-ref.search") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.http-ref.hint") }}</p>
      <div id="httpref-tabs" class="hy-form-row hp-tabs">
        <button
          v-for="item in TABS"
          :id="`httpref-tab-${item.id}`"
          :key="item.id"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': tab === item.id }"
          :aria-pressed="tab === item.id"
          @click="setTab(item.id)"
        >
          {{ t(item.labelKey) }}
        </button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="httpref-search">{{ t("tools.http-ref.searchLabel") }}</label>
        <input
          id="httpref-search"
          v-model="search"
          class="hy-input"
          type="text"
          spellcheck="false"
          :placeholder="t('tools.http-ref.placeholder')"
        />
      </div>
      <p id="httpref-count" class="hy-note">{{ t("tools.http-ref.count", { n: total }) }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t(`tools.http-ref.tabs.${tab}`) }}</h2>
      </div>
      <p v-if="total === 0" id="httpref-empty" class="hy-note">{{ t("tools.http-ref.empty") }}</p>
      <div v-else id="httpref-rows" class="hp-table-wrap">
        <table v-if="tab === 'status'" id="httpref-table" class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.http-ref.colCode") }}</th>
              <th>{{ t("tools.http-ref.colName") }}</th>
              <th>{{ t("tools.http-ref.colDesc") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in statusRows" :key="row.code" :data-code="row.code">
              <td class="hy-code">{{ row.code }}</td>
              <td class="hy-code">{{ row.name }}</td>
              <td>{{ desc(row) }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else-if="tab === 'methods'" id="httpref-table" class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.http-ref.colMethod") }}</th>
              <th>{{ t("tools.http-ref.colDesc") }}</th>
              <th>{{ t("tools.http-ref.colAttrs") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in methodRows" :key="row.method" :data-code="row.method">
              <td class="hy-code">{{ row.method }}</td>
              <td>{{ desc(row) }}</td>
              <td>
                <span v-if="row.safe" class="hy-chip">{{ t("tools.http-ref.safe") }}</span>
                <span v-if="row.idempotent" class="hy-chip">{{ t("tools.http-ref.idempotent") }}</span>
              </td>
            </tr>
          </tbody>
        </table>

        <table v-else-if="tab === 'headers'" id="httpref-table" class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.http-ref.colHeader") }}</th>
              <th>{{ t("tools.http-ref.colDesc") }}</th>
              <th>{{ t("tools.http-ref.colExample") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in headerRows" :key="row.name" :data-code="row.name">
              <td class="hy-code">{{ row.name }}</td>
              <td>{{ desc(row) }}</td>
              <td class="hy-code">{{ row.example }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else id="httpref-table" class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.http-ref.colPort") }}</th>
              <th>{{ t("tools.http-ref.colName") }}</th>
              <th>{{ t("tools.http-ref.colDesc") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in portRows" :key="row.port" :data-code="row.port">
              <td class="hy-code">{{ row.port }}</td>
              <td class="hy-code">{{ row.name }}</td>
              <td>{{ desc(row) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hp-tabs {
  gap: 8px;
  flex-wrap: wrap;
}
.hp-table-wrap {
  max-height: 620px;
  overflow: auto;
}
</style>
