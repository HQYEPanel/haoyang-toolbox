<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { convertCnUnit, formatCnUnit, unitsInCat, type CnUnitCat } from "@haoyang/culture-tools";

const { t } = useI18n();

const CATS: CnUnitCat[] = ["weight", "area", "length"];
const DEFAULTS: Record<CnUnitCat, { from: string; to: string }> = {
  weight: { from: "jin", to: "kg" },
  area: { from: "mu", to: "m2" },
  length: { from: "li", to: "km" },
};

const cat = ref<CnUnitCat>("weight");
const value = ref<string | number>("1");
const fromId = ref(DEFAULTS.weight.from);
const toId = ref(DEFAULTS.weight.to);

watch(cat, (next) => {
  fromId.value = DEFAULTS[next].from;
  toId.value = DEFAULTS[next].to;
});

const options = computed(() => unitsInCat(cat.value));

const parsed = computed<{ text: string; error: string }>(() => {
  const raw = String(value.value ?? "").trim();
  if (raw === "" || !Number.isFinite(Number(raw))) return { text: "", error: t("tools.cnunit.invalid") };
  try {
    const out = convertCnUnit(Number(raw), fromId.value, toId.value);
    return { text: `${formatCnUnit(out)} ${t(`tools.cnunit.u.${toId.value}`)}`, error: "" };
  } catch {
    return { text: "", error: t("tools.cnunit.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.cnunit.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="cnunit-cat">{{ t("tools.cnunit.category") }}</label>
        <select id="cnunit-cat" v-model="cat" class="hy-select">
          <option v-for="c in CATS" :key="c" :value="c">{{ t(`tools.cnunit.cat.${c}`) }}</option>
        </select>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="cnunit-value">{{ t("tools.cnunit.value") }}</label>
          <input id="cnunit-value" v-model="value" class="hy-input" type="number" step="any" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cnunit-from">{{ t("tools.cnunit.from") }}</label>
          <select id="cnunit-from" v-model="fromId" class="hy-select">
            <option v-for="u in options" :key="u.id" :value="u.id">{{ t(`tools.cnunit.u.${u.id}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="cnunit-to">{{ t("tools.cnunit.to") }}</label>
          <select id="cnunit-to" v-model="toId" class="hy-select">
            <option v-for="u in options" :key="u.id" :value="u.id">{{ t(`tools.cnunit.u.${u.id}`) }}</option>
          </select>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else class="hy-kv">
        <dt>{{ t("tools.cnunit.result") }}</dt>
        <dd class="hy-code">{{ parsed.text }}</dd>
      </dl>
      <p class="hy-note">{{ t("tools.cnunit.note") }}</p>
    </section>
  </div>
</template>
