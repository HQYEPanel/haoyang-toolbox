<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { wallpaperNeed, type WallpaperResult } from "@haoyang/life-tools";

const { t } = useI18n();

const length = ref("4");
const width = ref("3.5");
const height = ref("2.7");
const waste = ref("10");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: WallpaperResult | null; error: string }>(() => {
  try {
    return { result: wallpaperNeed({ length: num(length.value), width: num(width.value), height: num(height.value), waste: num(waste.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.wallpaper.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.wallpaper.wall"), value: r.wall.toFixed(2) },
  { label: t("tools.wallpaper.rolls"), value: String(r.rolls) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.wallpaper.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="wallpaper-length">{{ t("tools.wallpaper.length") }}</label>
          <input id="wallpaper-length" v-model="length" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wallpaper-width">{{ t("tools.wallpaper.width") }}</label>
          <input id="wallpaper-width" v-model="width" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wallpaper-height">{{ t("tools.wallpaper.height") }}</label>
          <input id="wallpaper-height" v-model="height" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wallpaper-waste">{{ t("tools.wallpaper.waste") }}</label>
          <input id="wallpaper-waste" v-model="waste" class="hy-input" type="number" step="1" inputmode="decimal" />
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
