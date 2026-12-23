<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import JsBarcode from "jsbarcode";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const FORMATS = ["CODE128", "CODE39", "EAN13", "EAN8", "UPC", "ITF"] as const;
type BarcodeFormat = (typeof FORMATS)[number];

const value = ref("HAOYANG-128");
const format = ref<BarcodeFormat>("CODE128");
const error = ref("");
const svgRef = ref<SVGSVGElement | null>(null);

function render(): void {
  const svg = svgRef.value;
  if (!svg) return;
  try {
    JsBarcode(svg, value.value || " ", {
      format: format.value,
      displayValue: true,
      background: "#ffffff",
      lineColor: "#111111",
      width: 2,
      height: 90,
      margin: 12,
    });
    error.value = "";
  } catch {
    svg.innerHTML = "";
    error.value = t("tools.barcode.invalid");
  }
}

watch([value, format], render, { flush: "post" });
onMounted(render);

function download(): void {
  const svg = svgRef.value;
  if (!svg || error.value) return;
  const xml = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([xml], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, "barcode.svg");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="!value && !error"
            @click="
              value = '';
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="barcode-value">{{ t("tools.barcode.content") }}</label>
        <input
          id="barcode-value"
          v-model="value"
          class="hy-input"
          type="text"
          spellcheck="false"
          :aria-label="t('tools.barcode.content')"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="barcode-format">{{ t("tools.barcode.format") }}</label>
        <select id="barcode-format" v-model="format" class="hy-select">
          <option v-for="item in FORMATS" :key="item" :value="item">{{ item }}</option>
        </select>
      </div>
      <p class="hy-note">{{ t("tools.barcode.hint") }}</p>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!!error || !value" @click="download">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <div class="hy-svg-box">
        <svg ref="svgRef" role="img" :aria-label="t('tools.barcode.name')" />
      </div>
    </section>
  </div>
</template>
