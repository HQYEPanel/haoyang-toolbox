<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcPartition } from "@haoyang/dev-tools";

const { t } = useI18n();

const gb = ref<string | number>("10");

const result = computed<{ ntfs: number; fat32: number; cylinders: number; error: string } | null>(() => {
  const raw = String(gb.value ?? "").trim();
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0 || value > 10_485_760) {
    return { ntfs: 0, fat32: 0, cylinders: 0, error: t("tools.partition.invalid") };
  }
  try {
    const data = calcPartition(value);
    return { ntfs: data.ntfs, fat32: data.fat32, cylinders: data.cylinders, error: "" };
  } catch {
    return { ntfs: 0, fat32: 0, cylinders: 0, error: t("tools.partition.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.partition.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="partition-gb">{{ t("tools.partition.gbLabel") }}</label>
        <input
          id="partition-gb"
          v-model="gb"
          class="hy-input"
          type="number"
          min="0.1"
          step="0.01"
          inputmode="decimal"
          :placeholder="t('tools.partition.placeholder')"
        />
      </div>
      <p class="hy-note">{{ t("tools.partition.formulaNote") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="!result" id="partition-empty" class="hy-note">{{ t("tools.partition.empty") }}</p>
      <p v-else-if="result.error" id="partition-error" class="hy-error" role="alert">{{ result.error }}</p>
      <template v-else>
        <dl class="hy-kv">
          <dt>{{ t("tools.partition.ntfsLabel") }}</dt>
          <dd><span id="partition-ntfs" class="pt-num">{{ result.ntfs }}</span> MB</dd>
          <dt>{{ t("tools.partition.fat32Label") }}</dt>
          <dd><span id="partition-fat32" class="pt-num">{{ result.fat32 }}</span> MB</dd>
          <dt>{{ t("tools.partition.cylindersLabel") }}</dt>
          <dd id="partition-cylinders">{{ result.cylinders }}</dd>
        </dl>
        <p id="partition-summary" class="hy-note">
          {{ t("tools.partition.summary", { ntfs: result.ntfs, fat32: result.fat32 }) }}
        </p>
        <p class="hy-note">{{ t("tools.partition.cNote") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pt-num {
  font-family: var(--hy-mono);
  font-size: 20px;
  font-weight: 700;
}
</style>
