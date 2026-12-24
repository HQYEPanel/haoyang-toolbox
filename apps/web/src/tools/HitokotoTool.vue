<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";
import { CopyButton } from "@haoyang/ui";

interface Hitokoto {
  hitokoto: string;
  from?: string;
  from_who?: string | null;
}

const { t, locale } = useI18n();

const item = ref<Hitokoto | null>(null);
const loading = ref(false);
const error = ref("");

const source = computed(() => [item.value?.from_who, item.value?.from].filter(Boolean).join(" · "));

let loadSeq = 0;

async function load(): Promise<void> {
  const seq = ++loadSeq;
  loading.value = true;
  error.value = "";
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const lang = locale.value === "en-US" ? "en" : "zh";
    const res = await appFetch(`https://v1.hitokoto.cn/?c=d&c=i&c=k&lang=${lang}`, { signal: controller.signal });
    if (!res.ok) throw new Error("hitokoto");
    const data = (await res.json()) as Hitokoto;
    if (!data || typeof data.hitokoto !== "string" || !data.hitokoto.trim()) throw new Error("hitokoto");
    if (seq !== loadSeq) return;
    item.value = data;
  } catch {
    if (seq !== loadSeq) return;
    item.value = null;
    error.value = t("tools.hitokoto.failed");
  } finally {
    window.clearTimeout(timer);
    if (seq === loadSeq) loading.value = false;
  }
}

onMounted(() => {
  void load();
});

watch(locale, () => {
  void load();
});

onUnmounted(() => {
  loadSeq += 1;
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.hitokoto.name") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="item?.hitokoto ?? ''"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!item"
          />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.hitokoto.hint") }}</p>
      <div class="hitokoto-actions">
        <button id="hitokoto-load" type="button" class="hy-btn hy-btn--primary" :disabled="loading" @click="load">
          {{ loading ? t("common.tool.actions.working") : item ? t("tools.hitokoto.again") : t("tools.hitokoto.load") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <blockquote v-if="item" id="hitokoto-quote" class="hitokoto-quote">
        <p class="hitokoto-text">{{ item.hitokoto }}</p>
        <p v-if="source" class="hitokoto-source">— {{ source }}</p>
      </blockquote>
      <p v-else-if="!error && !loading" class="hy-note">—</p>
    </section>
  </div>
</template>

<style scoped>
.hitokoto-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.hitokoto-quote {
  margin: 0;
  padding: 18px 20px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
.hitokoto-text {
  margin: 0;
  font-size: 18px;
  line-height: 1.8;
  color: var(--hy-text);
}
.hitokoto-source {
  margin: 10px 0 0;
  font-size: 14px;
  color: var(--hy-muted);
}
</style>
