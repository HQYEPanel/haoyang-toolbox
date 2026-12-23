<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { ToolCategory } from "@haoyang/core";
import { ToolCard } from "@haoyang/ui";
import { CATALOG, CATEGORY_ORDER } from "../tools/catalog";

const { t, te } = useI18n();
const router = useRouter();
const query = ref("");
const category = ref<ToolCategory | "all">("all");

function label(id: string, field: "name" | "description"): string {
  const key = `tools.${id}.${field}`;
  return te(key) ? t(key) : id;
}

const activeTools = computed(() => CATALOG.filter((tool) => tool.status !== "planned"));
const plannedTools = computed(() => CATALOG.filter((tool) => tool.status === "planned"));

function matches(tool: (typeof CATALOG)[number]): boolean {
  if (category.value !== "all" && tool.category !== category.value) return false;
  const q = query.value.trim().toLowerCase();
  if (!q) return true;
  return [
    tool.id,
    tool.category,
    ...tool.tags,
    ...tool.keywords,
    label(tool.id, "name"),
    label(tool.id, "description"),
  ]
    .join(" ")
    .toLowerCase()
    .includes(q);
}

const visibleActive = computed(() => activeTools.value.filter(matches));
const visiblePlanned = computed(() => plannedTools.value.filter(matches));
const totalVisible = computed(() => visibleActive.value.length + visiblePlanned.value.length);
const isFiltering = computed(() => query.value.trim() !== "" || category.value !== "all");

function clearFilters(): void {
  query.value = "";
  category.value = "all";
}

function openTool(id: string): void {
  void router.push({ name: "tool", params: { id } });
}
</script>

<template>
  <div>
    <section class="hy-hero">
      <p class="hy-hero__eyebrow">{{ t("common.home.heroEyebrow") }}</p>
      <h1>{{ t("common.home.heroTitle") }}</h1>
      <p class="hy-hero__lead">{{ t("common.home.heroSubtitle") }}</p>

      <div class="hy-badges">
        <span class="hy-badge">{{ t("common.badges.free") }}</span>
        <span class="hy-badge">{{ t("common.badges.openSource") }}</span>
        <span class="hy-badge">{{ t("common.badges.localFirst") }}</span>
      </div>

      <div class="hy-search">
        <svg
          class="hy-search__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          v-model="query"
          type="search"
          :placeholder="t('common.home.searchPlaceholder')"
          :aria-label="t('common.home.searchAria')"
        />
      </div>

      <p class="hy-search__meta">
        {{
          isFiltering
            ? t("common.home.matchedCount", { count: totalVisible })
            : t("common.home.toolCount", { count: activeTools.length })
        }}
      </p>
    </section>

    <div id="tools" class="hy-chips" role="group">
      <button
        type="button"
        class="hy-chip hy-chip--btn"
        :class="{ 'hy-chip--active': category === 'all' }"
        @click="category = 'all'"
      >
        {{ t("common.categories.all") }}
      </button>
      <button
        v-for="cat in CATEGORY_ORDER"
        :key="cat"
        type="button"
        class="hy-chip hy-chip--btn"
        :class="{ 'hy-chip--active': category === cat }"
        @click="category = cat"
      >
        {{ t(`common.categories.${cat}`) }}
      </button>
    </div>

    <section class="hy-section">
      <div class="hy-section__head">
        <h2 class="hy-section__title">{{ t("common.home.activeTitle") }}</h2>
        <button
          v-if="isFiltering"
          type="button"
          class="hy-btn hy-btn--ghost"
          @click="clearFilters"
        >
          {{ t("common.home.clearSearch") }}
        </button>
      </div>

      <div v-if="visibleActive.length" class="hy-grid">
        <ToolCard
          v-for="tool in visibleActive"
          :key="tool.id"
          :name="label(tool.id, 'name')"
          :description="label(tool.id, 'description')"
          :category-label="t(`common.categories.${tool.category}`)"
          :status-label="tool.status === 'beta' ? t('common.status.beta') : undefined"
          @select="openTool(tool.id)"
        />
      </div>
      <p v-else class="hy-empty">{{ t("common.home.empty") }}</p>
    </section>

    <section v-if="visiblePlanned.length" class="hy-section">
      <div class="hy-section__head">
        <h2 class="hy-section__title">{{ t("common.home.plannedTitle") }}</h2>
        <p class="hy-section__sub">{{ t("common.home.plannedSubtitle") }}</p>
      </div>
      <div class="hy-grid">
        <ToolCard
          v-for="tool in visiblePlanned"
          :key="tool.id"
          :name="label(tool.id, 'name')"
          :description="label(tool.id, 'description')"
          :category-label="t(`common.categories.${tool.category}`)"
          :status-label="t('common.status.planned')"
          planned
        />
      </div>
    </section>
  </div>
</template>
