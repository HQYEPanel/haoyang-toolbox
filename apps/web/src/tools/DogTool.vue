<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";

const { t } = useI18n();

const url = ref("");
const loading = ref(false);
const error = ref("");

async function load(): Promise<void> {
  loading.value = true;
  error.value = "";
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await appFetch("https://dog.ceo/api/breeds/image/random", { signal: controller.signal });
    if (!res.ok) throw new Error("dog");
    const data = (await res.json()) as { status: string; message: string };
    if (data.status !== "success" || !data.message) {
      error.value = t("tools.dog.empty");
      return;
    }
    url.value = data.message;
  } catch {
    error.value = t("tools.dog.failed");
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
        <h2>{{ t("tools.dog.name") }}</h2>
      </div>
      <div class="dog-actions">
        <button id="dog-load" type="button" class="hy-btn hy-btn--primary" :disabled="loading" @click="load">
          {{ loading ? t("tools.dog.loading") : url ? t("tools.dog.again") : t("tools.dog.load") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <img v-if="url" id="dog-img" class="dog-img" :src="url" :alt="t('tools.dog.alt')" />
      <p v-else-if="!error" class="hy-note">{{ t("tools.dog.hint") }}</p>
    </section>
  </div>
</template>

<style scoped>
.dog-actions {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.dog-img {
  display: block;
  max-width: 100%;
  max-height: 28rem;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
  object-fit: contain;
}
</style>
