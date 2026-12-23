<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { lookupPostal, type PostalHit } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("100010");

function placeOf(hit: PostalHit): string {
  return [hit.province, hit.city, hit.name].filter(Boolean).join(" / ");
}

const parsed = computed<{ primary: string; rows: { label: string; value: string }[]; error: string }>(() => {
  const raw = input.value.trim();
  if (!raw) return { primary: "", rows: [], error: "" };
  const info = lookupPostal(raw);
  if (!info.ok) return { primary: "", rows: [], error: t("tools.zip.none") };
  if (info.mode === "zip") {
    const places = info.hits.map(placeOf);
    return {
      primary: info.primary,
      rows: [
        { label: t("tools.zip.place"), value: places[0] || "—" },
        ...(places.length > 1 ? [{ label: t("tools.zip.more"), value: places.slice(1).join("；") }] : []),
        { label: t("tools.zip.matchCount"), value: String(info.hits.length) },
      ],
      error: "",
    };
  }
  const first = info.hits[0];
  return {
    primary: info.primary,
    rows: [
      { label: t("tools.zip.place"), value: first ? placeOf(first) : "—" },
      { label: t("tools.zip.code"), value: first?.zip ?? "—" },
      ...(info.hits.length > 1
        ? [
            {
              label: t("tools.zip.more"),
              value: info.hits
                .slice(1)
                .map((hit) => `${hit.zip}（${[hit.city, hit.name].filter(Boolean).join("")}）`)
                .join("；"),
            },
          ]
        : []),
      { label: t("tools.zip.matchCount"), value: String(info.hits.length) },
    ],
    error: "",
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.zip.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="zip-input">{{ t("tools.zip.code") }}</label>
        <input
          id="zip-input"
          v-model="input"
          class="hy-input hy-code"
          type="text"
          :placeholder="t('tools.zip.placeholder')"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.rows.length" class="hy-kv">
        <template v-for="row in parsed.rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
      <p class="hy-note">{{ t("tools.zip.note") }}</p>
    </section>
  </div>
</template>
