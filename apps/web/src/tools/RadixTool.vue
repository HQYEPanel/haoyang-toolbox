<script setup lang="ts">
import { reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import { convertRadix, type Radix, type RadixValues } from "@haoyang/file-tools";

const { t } = useI18n();

const FIELDS: { key: keyof RadixValues; radix: Radix; labelKey: string }[] = [
  { key: "bin", radix: 2, labelKey: "tools.hex.bin" },
  { key: "oct", radix: 8, labelKey: "tools.hex.oct" },
  { key: "dec", radix: 10, labelKey: "tools.hex.dec" },
  { key: "hex", radix: 16, labelKey: "tools.hex.hex" },
];

const values = reactive<RadixValues>({ bin: "0", oct: "0", dec: "0", hex: "0" });
const error = ref("");

function onInput(key: keyof RadixValues, event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  values[key] = raw;
  if (raw.trim() === "") {
    error.value = "";
    return;
  }
  try {
    const next = convertRadix(raw, FIELDS.find((item) => item.key === key)!.radix);
    Object.assign(values, next);
    error.value = "";
  } catch {
    error.value = t("tools.hex.invalid");
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <div v-for="field in FIELDS" :key="field.key" class="hy-field hy-field--plain">
        <label :for="`radix-${field.key}`">{{ t(field.labelKey) }}</label>
        <input
          :id="`radix-${field.key}`"
          class="hy-input"
          style="font-family: var(--hy-mono)"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :value="values[field.key]"
          @input="onInput(field.key, $event)"
        />
      </div>
    </section>
  </div>
</template>
