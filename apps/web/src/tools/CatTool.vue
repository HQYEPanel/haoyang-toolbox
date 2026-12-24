<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";

const { t } = useI18n();

const fact = ref("");
const loading = ref(false);
const error = ref("");

async function load(): Promise<void> {
  loading.value = true;
  error.value = "";
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await appFetch("https://catfact.ninja/fact", { signal: controller.signal });
    if (!res.ok) throw new Error("cat");
    const data = (await res.json()) as { fact?: string };
    if (!data.fact) throw new Error("cat");
    fact.value = data.fact;
  } catch {
    error.value = t("tools.cat.failed");
  } finally {
    window.clearTimeout(timer);
    loading.value = false;
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.cat.name") }}</h2>
      </div>
      <div class="cat-actions">
        <button id="cat-load" type="button" class="hy-btn hy-btn--primary" :disabled="loading" @click="load">
          {{ loading ? t("tools.cat.loading") : fact ? t("tools.cat.again") : t("tools.cat.load") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <blockquote v-if="fact" id="cat-fact" class="cat-fact">{{ fact }}</blockquote>
      <p v-else-if="!error" class="hy-note">{{ t("tools.cat.hint") }}</p>
    </section>
  </div>
</template>

<style scoped>
.cat-actions {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.cat-fact {
  margin: 0;
  padding: 16px 18px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
  font-size: 17px;
  line-height: 1.8;
  color: var(--hy-text);
}
</style>
