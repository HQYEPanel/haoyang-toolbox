<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { PAPER_SIZES, paperPixels, type PaperId, type PaperPixelResult } from "@haoyang/life-tools";

const { t } = useI18n();

const id = ref<PaperId>("a4");
const dpi = ref("300");
const width = ref("210");
const height = ref("297");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

function onSelect(value: string): void {
  const next = value as PaperId;
  id.value = next;
  const preset = PAPER_SIZES.find((item) => item.id === next);
  if (preset) {
    width.value = String(preset.mm[0]);
    height.value = String(preset.mm[1]);
  }
}

function onSize(): void {
  id.value = "custom";
}

const parsed = computed<{ result: PaperPixelResult | null; error: string }>(() => {
  try {
    return { result: paperPixels(num(width.value), num(height.value), num(dpi.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.papersize.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.papersize.mm"), value: `${r.mmW} × ${r.mmH}` },
    { label: t("tools.papersize.inch"), value: `${r.inchW.toFixed(2)} × ${r.inchH.toFixed(2)}` },
    { label: t("tools.papersize.px"), value: `${r.pxW} × ${r.pxH}` },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.papersize.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="papersize-id">{{ t("tools.papersize.size") }}</label>
          <select id="papersize-id" :value="id" class="hy-select" @change="onSelect(($event.target as HTMLSelectElement).value)">
            <option v-for="item in PAPER_SIZES" :key="item.id" :value="item.id">{{ t(`tools.papersize.${item.id}`) }}</option>
            <option value="custom">{{ t("tools.papersize.custom") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="papersize-dpi">{{ t("tools.papersize.dpi") }}</label>
          <input id="papersize-dpi" v-model="dpi" class="hy-input" type="number" min="36" max="1200" step="1" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="papersize-width">{{ t("tools.papersize.width") }}</label>
          <input id="papersize-width" v-model="width" class="hy-input" type="number" min="1" max="5000" step="0.1" inputmode="decimal" @input="onSize" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="papersize-height">{{ t("tools.papersize.height") }}</label>
          <input id="papersize-height" v-model="height" class="hy-input" type="number" min="1" max="5000" step="0.1" inputmode="decimal" @input="onSize" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
