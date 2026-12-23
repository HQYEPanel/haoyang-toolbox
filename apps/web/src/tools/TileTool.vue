<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { tileNeed, type TileResult } from "@haoyang/life-tools";

const { t } = useI18n();

const length = ref("4");
const width = ref("3.5");
const tileW = ref("60");
const tileH = ref("60");
const waste = ref("10");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: TileResult | null; error: string }>(() => {
  try {
    return { result: tileNeed({ length: num(length.value), width: num(width.value), tileW: num(tileW.value), tileH: num(tileH.value), waste: num(waste.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.tile.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.tile.area"), value: r.area.toFixed(2) },
  { label: t("tools.tile.pieces"), value: String(r.pieces) },
  ];
});

</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.tile.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tile-length">{{ t("tools.tile.length") }}</label>
          <input id="tile-length" v-model="length" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tile-width">{{ t("tools.tile.width") }}</label>
          <input id="tile-width" v-model="width" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tile-tileW">{{ t("tools.tile.tileW") }}</label>
          <input id="tile-tileW" v-model="tileW" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tile-tileH">{{ t("tools.tile.tileH") }}</label>
          <input id="tile-tileH" v-model="tileH" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tile-waste">{{ t("tools.tile.waste") }}</label>
          <input id="tile-waste" v-model="waste" class="hy-input" type="number" step="1" inputmode="decimal" />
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
