<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcHeartRate, type HeartRateResult } from "@haoyang/life-tools";

const { t } = useI18n();

const age = ref("30");
const rest = ref("");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: HeartRateResult | null; error: string }>(() => {
  try {
    const restRaw = String(rest.value ?? "").trim();
    return { result: calcHeartRate(num(age.value), restRaw === "" ? 0 : num(restRaw)), error: "" };
  } catch {
    return { result: null, error: t("tools.heartrate.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  const zone = (z: { lo: number; hi: number }) => `${z.lo}–${z.hi}`;
  return [
    { label: t("tools.heartrate.max"), value: String(r.max) },
    { label: t("tools.heartrate.z1"), value: zone(r.z1) },
    { label: t("tools.heartrate.z2"), value: zone(r.z2) },
    { label: t("tools.heartrate.z3"), value: zone(r.z3) },
    { label: t("tools.heartrate.z4"), value: zone(r.z4) },
    { label: t("tools.heartrate.z5"), value: zone(r.z5) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.heartrate.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="heartrate-age">{{ t("tools.heartrate.age") }}</label>
          <input id="heartrate-age" v-model="age" class="hy-input" type="number" min="10" max="100" step="1" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="heartrate-rest">{{ t("tools.heartrate.rest") }}</label>
          <input id="heartrate-rest" v-model="rest" class="hy-input" type="number" min="30" max="120" step="1" inputmode="numeric" />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.heartrate.restHint") }}</p>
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
