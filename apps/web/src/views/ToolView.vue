<script setup lang="ts">
import { computed, onErrorCaptured, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { CATALOG } from "../tools/catalog";
import { TOOL_COMPONENTS } from "../tools/components";
import { usageStore } from "../usage";

const route = useRoute();
const { t, te } = useI18n();

const meta = computed(() => CATALOG.find((tool) => tool.id === String(route.params.id)));
const component = computed(() => (meta.value ? TOOL_COMPONENTS[meta.value.id] : undefined));
const available = computed(
  () => meta.value !== undefined && meta.value.status !== "planned" && component.value !== undefined
);
const name = computed(() =>
  meta.value && te(`tools.${meta.value.id}.name`) ? t(`tools.${meta.value.id}.name`) : ""
);
const description = computed(() =>
  meta.value && te(`tools.${meta.value.id}.description`)
    ? t(`tools.${meta.value.id}.description`)
    : ""
);

// 单个工具渲染/运行异常时只降级当前工具页，不让整个应用白屏
const crashed = ref(false);
onErrorCaptured((error) => {
  console.error("[haoyang-toolbox] tool error:", error);
  crashed.value = true;
  return false;
});
watch(
  () => route.params.id,
  () => {
    crashed.value = false;
  }
);

const favorite = computed(() => (meta.value ? usageStore.isFavorite(meta.value.id) : false));
const pageUrl = computed(() => (typeof window === "undefined" ? "" : window.location.href));

function toggleFavorite(): void {
  if (meta.value && available.value) usageStore.toggleFavorite(meta.value.id);
}

// 打开可用工具时记入“最近使用”与使用次数（仅存本机 localStorage）
watch(
  () => route.params.id,
  (id) => {
    if (typeof id === "string" && id && available.value) usageStore.recordVisit(id);
  },
  { immediate: true }
);
</script>

<template>
  <div class="hy-tool-page">
    <RouterLink class="hy-breadcrumb" to="/">← {{ t("common.tool.back") }}</RouterLink>

    <template v-if="meta && available && component && !crashed">
      <header class="hy-tool-head">
        <div class="hy-tool-head__row">
          <div class="hy-tool-head__meta">
            <span class="hy-chip">{{ t(`common.categories.${meta.category}`) }}</span>
            <span class="hy-chip hy-chip--ghost">{{ t(`common.status.${meta.status}`) }}</span>
          </div>
          <div class="hy-tool-head__actions">
            <button
              type="button"
              class="hy-btn hy-btn--ghost hy-fav-btn"
              :class="{ 'is-active': favorite }"
              :aria-pressed="favorite ? 'true' : 'false'"
              :title="favorite ? t('common.tool.favorited') : t('common.tool.favorite')"
              @click="toggleFavorite"
            >
              <span aria-hidden="true">{{ favorite ? "★" : "☆" }}</span>
              {{ favorite ? t("common.tool.favorited") : t("common.tool.favorite") }}
            </button>
            <CopyButton
              :text="pageUrl"
              :label="t('common.tool.copyLink')"
              :copied-label="t('common.tool.copied')"
            />
          </div>
        </div>
        <h1>{{ name }}</h1>
        <p>{{ description }}</p>
        <span class="hy-notice">{{ t("common.tool.privacy") }}</span>
      </header>

      <component :is="component" :key="meta.id" />
    </template>

    <div v-else class="hy-empty" role="alert">
      <p>{{ crashed ? t("common.tool.crashed") : t("common.tool.notFound") }}</p>
      <RouterLink class="hy-btn hy-btn--primary" to="/">
        {{ t("common.tool.notFoundBack") }}
      </RouterLink>
    </div>
  </div>
</template>
