<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { houseShare, type HouseShareResult } from "@haoyang/life-tools";

const { t } = useI18n();

const rent = ref("4500");
const water = ref("80");
const electric = ref("220");
const gas = ref("60");
const net = ref("100");
const people = ref("3");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: HouseShareResult | null; error: string }>(() => {
  try {
    return { result: houseShare({ rent: num(rent.value), water: num(water.value), electric: num(electric.value), gas: num(gas.value), net: num(net.value), people: num(people.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.houseshare.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.houseshare.total"), value: money(r.total) },
  { label: t("tools.houseshare.per"), value: money(r.perPerson) },
  ];
});

const money = (n: number) => n.toFixed(2);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.houseshare.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="houseshare-rent">{{ t("tools.houseshare.rent") }}</label>
          <input id="houseshare-rent" v-model="rent" class="hy-input" type="number" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="houseshare-water">{{ t("tools.houseshare.water") }}</label>
          <input id="houseshare-water" v-model="water" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="houseshare-electric">{{ t("tools.houseshare.electric") }}</label>
          <input id="houseshare-electric" v-model="electric" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="houseshare-gas">{{ t("tools.houseshare.gas") }}</label>
          <input id="houseshare-gas" v-model="gas" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="houseshare-net">{{ t("tools.houseshare.net") }}</label>
          <input id="houseshare-net" v-model="net" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="houseshare-people">{{ t("tools.houseshare.people") }}</label>
          <input id="houseshare-people" v-model="people" class="hy-input" type="number" step="1" inputmode="decimal" />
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
