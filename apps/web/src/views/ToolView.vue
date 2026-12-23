<script setup lang="ts">
import { computed, onErrorCaptured, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { CATALOG } from "../tools/catalog";
import { TOOL_COMPONENTS } from "../tools/components";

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
</script>

<template>
  <div class="hy-tool-page">
    <RouterLink class="hy-breadcrumb" to="/">← {{ t("common.tool.back") }}</RouterLink>

    <template v-if="meta && available && component && !crashed">
      <header class="hy-tool-head">
        <div class="hy-tool-head__meta">
          <span class="hy-chip">{{ t(`common.categories.${meta.category}`) }}</span>
          <span class="hy-chip hy-chip--ghost">{{ t(`common.status.${meta.status}`) }}</span>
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
