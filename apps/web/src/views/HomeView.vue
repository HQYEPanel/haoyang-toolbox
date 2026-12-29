<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { ToolCategory } from "@haoyang/core";
import { ToolCard } from "@haoyang/ui";
import { CATALOG, CATEGORY_ORDER } from "../tools/catalog";
import { MAX_RECENTS, rankFrequentTools, usageStore } from "../usage";
import {
  RECOMMENDED_TOOL_IDS,
  detectClipboardKind,
  dismissClipboard,
  portalStore,
  previewClipboardText,
  recommendClipboardTools,
} from "../portal";

type CatalogTool = (typeof CATALOG)[number];

const { t, te } = useI18n();
const router = useRouter();
const query = ref("");
const category = ref<ToolCategory | "all">("all");
const searchInput = ref<HTMLInputElement | null>(null);

function label(id: string, field: "name" | "description"): string {
  const key = `tools.${id}.${field}`;
  return te(key) ? t(key) : id;
}

const activeTools = computed(() => CATALOG.filter((tool) => tool.status !== "planned"));
const plannedTools = computed(() => CATALOG.filter((tool) => tool.status === "planned"));
const activeToolMap = computed(() => new Map(activeTools.value.map((tool) => [tool.id, tool])));
const activeIdSet = computed(() => new Set(activeToolMap.value.keys()));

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

function resolveTools(ids: string[]): CatalogTool[] {
  return ids
    .map((id) => activeToolMap.value.get(id))
    .filter((tool): tool is CatalogTool => tool !== undefined);
}

const favoriteTools = computed(() => resolveTools(usageStore.state.favorites));
const recentTools = computed(() =>
  resolveTools(usageStore.state.recents.slice(0, MAX_RECENTS).map((entry) => entry.id))
);
const frequentTools = computed(() =>
  rankFrequentTools(usageStore.state, activeIdSet.value).flatMap((item) => {
    const tool = activeToolMap.value.get(item.id);
    return tool ? [{ tool, count: item.count }] : [];
  })
);
const showRecommended = computed(
  () => favoriteTools.value.length === 0 && recentTools.value.length === 0
);
const recommendedTools = computed(() => resolveTools([...RECOMMENDED_TOOL_IDS]));

const clipboardTrimmed = computed(() => (portalStore.clipboardText ?? "").trim());
const clipboardKind = computed(() => detectClipboardKind(portalStore.clipboardText ?? ""));
const clipboardKindLabel = computed(() => t(`common.home.clipboardKinds.${clipboardKind.value}`));
const clipboardPreview = computed(() => previewClipboardText(portalStore.clipboardText ?? ""));
const clipboardTools = computed(() =>
  resolveTools(recommendClipboardTools(portalStore.clipboardText ?? ""))
);

function clearFilters(): void {
  query.value = "";
  category.value = "all";
}

function openTool(id: string): void {
  void router.push({ name: "tool", params: { id } });
}

function onSearchEscape(event: KeyboardEvent): void {
  if (query.value) {
    event.preventDefault();
    query.value = "";
  }
}

function onLocalKeydown(event: KeyboardEvent): void {
  if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName?.toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return;
    event.preventDefault();
    searchInput.value?.focus();
  }
}

onMounted(() => window.addEventListener("keydown", onLocalKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onLocalKeydown));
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
          ref="searchInput"
          v-model="query"
          type="search"
          :placeholder="t('common.home.searchPlaceholder')"
          :aria-label="t('common.home.searchAria')"
          @keydown.esc="onSearchEscape"
        />
        <kbd class="hy-kbd" aria-hidden="true">Ctrl K</kbd>
      </div>

      <p class="hy-search__meta">
        {{
          isFiltering
            ? t("common.home.matchedCount", { count: totalVisible })
            : t("common.home.toolCount", { count: activeTools.length })
        }}
      </p>
    </section>

    <section
      v-if="portalStore.clipboardText !== null"
      id="clipboard-panel"
      class="hy-clipboard"
      :aria-label="t('common.home.clipboardTitle')"
    >
      <div class="hy-clipboard__head">
        <h2 class="hy-section__title">{{ t("common.home.clipboardTitle") }}</h2>
        <span class="hy-chip">{{ clipboardKindLabel }}</span>
        <button type="button" class="hy-btn hy-btn--ghost" @click="dismissClipboard">
          {{ t("common.home.clipboardClose") }}
        </button>
      </div>
      <p v-if="!clipboardTrimmed" class="hy-section__sub">{{ t("common.home.clipboardEmpty") }}</p>
      <template v-else>
        <pre class="hy-clipboard__preview">{{ clipboardPreview }}</pre>
        <p class="hy-section__sub">{{ t("common.home.clipboardHint") }}</p>
        <div v-if="clipboardTools.length" class="hy-clipboard__actions">
          <button
            v-for="tool in clipboardTools"
            :key="tool.id"
            type="button"
            class="hy-btn hy-btn--primary"
            @click="openTool(tool.id)"
          >
            {{ label(tool.id, "name") }}
          </button>
        </div>
      </template>
    </section>

    <template v-if="!isFiltering">
      <section
        v-if="showRecommended && recommendedTools.length"
        id="portal-recommended"
        class="hy-section hy-portal"
      >
        <div class="hy-section__head">
          <h2 class="hy-section__title">{{ t("common.home.recommendedTitle") }}</h2>
        </div>
        <div class="hy-portal-grid">
          <button
            v-for="tool in recommendedTools"
            :key="tool.id"
            type="button"
            class="hy-portal-card"
            @click="openTool(tool.id)"
          >
            <span class="hy-portal-card__name">{{ label(tool.id, "name") }}</span>
            <span class="hy-portal-card__desc">{{ label(tool.id, "description") }}</span>
          </button>
        </div>
      </section>

      <section v-if="favoriteTools.length" id="portal-favorites" class="hy-section hy-portal">
        <div class="hy-section__head">
          <h2 class="hy-section__title">{{ t("common.home.favoritesTitle") }}</h2>
        </div>
        <div class="hy-portal-grid">
          <div v-for="tool in favoriteTools" :key="tool.id" class="hy-portal-item">
            <button type="button" class="hy-portal-card" @click="openTool(tool.id)">
              <span class="hy-portal-card__name">{{ label(tool.id, "name") }}</span>
              <span class="hy-portal-card__desc">{{ label(tool.id, "description") }}</span>
            </button>
            <button
              type="button"
              class="hy-portal-remove"
              :aria-label="t('common.home.removeFavorite')"
              :title="t('common.home.removeFavorite')"
              @click="usageStore.removeFavorite(tool.id)"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        </div>
      </section>

      <section v-if="recentTools.length" id="portal-recents" class="hy-section hy-portal">
        <div class="hy-section__head">
          <h2 class="hy-section__title">{{ t("common.home.recentsTitle") }}</h2>
          <button type="button" class="hy-btn hy-btn--ghost" @click="usageStore.clearRecents()">
            {{ t("common.home.clearRecents") }}
          </button>
        </div>
        <div class="hy-portal-grid">
          <button
            v-for="tool in recentTools"
            :key="tool.id"
            type="button"
            class="hy-portal-card"
            @click="openTool(tool.id)"
          >
            <span class="hy-portal-card__name">{{ label(tool.id, "name") }}</span>
            <span class="hy-portal-card__desc">{{ label(tool.id, "description") }}</span>
          </button>
        </div>
      </section>

      <section v-if="frequentTools.length" id="portal-frequent" class="hy-section hy-portal">
        <div class="hy-section__head">
          <h2 class="hy-section__title">{{ t("common.home.frequentTitle") }}</h2>
        </div>
        <div class="hy-portal-grid">
          <button
            v-for="item in frequentTools"
            :key="item.tool.id"
            type="button"
            class="hy-portal-card"
            @click="openTool(item.tool.id)"
          >
            <span class="hy-portal-card__name">{{ label(item.tool.id, "name") }}</span>
            <span class="hy-portal-card__meta">
              {{ t("common.home.usedTimes", { count: item.count }) }}
            </span>
          </button>
        </div>
      </section>
    </template>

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
          :favorited="usageStore.isFavorite(tool.id)"
          :favorite-label="t('common.tool.favorite')"
          :unfavorite-label="t('common.tool.favorited')"
          @select="openTool(tool.id)"
          @toggle-favorite="usageStore.toggleFavorite(tool.id)"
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
