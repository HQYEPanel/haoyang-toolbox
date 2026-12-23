<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { decimalToDms, dmsToDecimal, formatDms, parseDmsText, parsePair } from "@haoyang/life-tools";

const { t } = useI18n();

const pair = ref("39.9042, 116.4074");
const dmsLat = ref(`39°54'15.12"N`);
const dmsLng = ref(`116°24'26.64"E`);
const error = ref("");
const rows = ref<{ label: string; value: string }[] | null>(null);
const primary = ref("");

function fromDecimal(): void {
  try {
    const { lat, lng } = parsePair(pair.value);
    const la = decimalToDms(lat);
    const ln = decimalToDms(lng);
    const latText = formatDms({ ...la, deg: Math.abs(la.deg), hemi: lat < 0 ? "S" : "N" }, "lat");
    const lngText = formatDms({ ...ln, deg: Math.abs(ln.deg), hemi: lng < 0 ? "W" : "E" }, "lng");
    dmsLat.value = latText;
    dmsLng.value = lngText;
    primary.value = `${lat}, ${lng}`;
    rows.value = [
      { label: t("tools.coord.latDms"), value: latText },
      { label: t("tools.coord.lngDms"), value: lngText },
    ];
    error.value = "";
  } catch {
    error.value = t("tools.coord.invalid");
    rows.value = null;
    primary.value = "";
  }
}

function fromDms(): void {
  try {
    const lat = dmsToDecimal(parseDmsText(dmsLat.value));
    const lng = dmsToDecimal(parseDmsText(dmsLng.value));
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error("range");
    pair.value = `${lat}, ${lng}`;
    primary.value = `${lat}, ${lng}`;
    rows.value = [
      { label: t("tools.coord.lat"), value: String(lat) },
      { label: t("tools.coord.lng"), value: String(lng) },
    ];
    error.value = "";
  } catch {
    error.value = t("tools.coord.invalidDms");
    rows.value = null;
    primary.value = "";
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.coord.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="coord-pair">{{ t("tools.coord.decimal") }}</label>
        <input id="coord-pair" v-model="pair" class="hy-input" type="text" placeholder="39.9042, 116.4074" spellcheck="false" />
      </div>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="fromDecimal">{{ t("tools.coord.toDms") }}</button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="coord-lat">{{ t("tools.coord.latDms") }}</label>
          <input id="coord-lat" v-model="dmsLat" class="hy-input" type="text" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="coord-lng">{{ t("tools.coord.lngDms") }}</label>
          <input id="coord-lng" v-model="dmsLng" class="hy-input" type="text" spellcheck="false" />
        </div>
      </div>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="fromDms">{{ t("tools.coord.toDecimal") }}</button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="primary"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="primary === ''"
        />
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <template v-else-if="rows">
        <p class="hy-result-primary">{{ primary }}</p>
        <dl class="hy-kv">
          <template v-for="row in rows" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd class="hy-code">{{ row.value }}</dd>
          </template>
        </dl>
      </template>
      <p v-else class="hy-note">{{ t("tools.coord.result") }} —</p>
      <p class="hy-note">{{ t("tools.coord.note") }}</p>
    </section>
  </div>
</template>
