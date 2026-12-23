<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcPpi } from "@haoyang/life-tools";

const { t } = useI18n();

const PRESETS = [
  { id: "laptop", inch: 15.6, width: 1920, height: 1080 },
  { id: "fhd24", inch: 24, width: 1920, height: 1080 },
  { id: "qhd27", inch: 27, width: 2560, height: 1440 },
  { id: "phone", inch: 6.1, width: 2556, height: 1179 },
] as const;

const inch = ref("15.6");
const width = ref("1920");
const height = ref("1080");

const result = computed(() => {
  try {
    const value = calcPpi(Number(inch.value), Number(width.value), Number(height.value));
    return {
      ok: true as const,
      ppi: value.ppi.toFixed(1),
      aspect: `${value.aspectW}:${value.aspectH}`,
      pixels: value.megapixels.toFixed(2),
    };
  } catch {
    return { ok: false as const, error: t("tools.ppi.invalid") };
  }
});

function applyPreset(item: (typeof PRESETS)[number]): void {
  inch.value = String(item.inch);
  width.value = String(item.width);
  height.value = String(item.height);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.ppi.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ppi-inch">{{ t("tools.ppi.inch") }}</label>
          <input id="ppi-inch" v-model="inch" class="hy-input" type="number" min="1" max="200" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ppi-width">{{ t("tools.ppi.width") }}</label>
          <input id="ppi-width" v-model="width" class="hy-input" type="number" min="1" step="1" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ppi-height">{{ t("tools.ppi.height") }}</label>
          <input id="ppi-height" v-model="height" class="hy-input" type="number" min="1" step="1" inputmode="numeric" />
        </div>
      </div>
      <div class="hy-file-row">
        <button
          v-for="item in PRESETS"
          :key="item.id"
          type="button"
          class="hy-btn hy-btn--ghost"
          @click="applyPreset(item)"
        >
          {{ t(`tools.ppi.${item.id}`) }}
        </button>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.ppi.ppi") }}</dt>
        <dd class="hy-code">{{ result.ppi }}</dd>
        <dt>{{ t("tools.ppi.aspect") }}</dt>
        <dd class="hy-code">{{ result.aspect }}</dd>
        <dt>{{ t("tools.ppi.pixels") }}</dt>
        <dd class="hy-code">{{ result.pixels }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
