<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ABO_TYPES, bloodChildren, type AboType, type BloodResult, type RhType } from "@haoyang/life-tools";

const { t } = useI18n();

const father = ref<AboType>("A");
const mother = ref<AboType>("B");
const fatherRh = ref<RhType>("+");
const motherRh = ref<RhType>("-");

const parsed = computed<{ result: BloodResult | null; error: string }>(() => {
  try {
    return { result: bloodChildren(father.value, mother.value, fatherRh.value, motherRh.value), error: "" };
  } catch {
    return { result: null, error: t("tools.blood.invalid") };
  }
});

const rhLabel = (rh: RhType) => (rh === "+" ? t("tools.blood.pos") : t("tools.blood.neg"));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.blood.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="blood-father">{{ t("tools.blood.father") }}</label>
          <select id="blood-father" v-model="father" class="hy-select">
            <option v-for="type in ABO_TYPES" :key="type" :value="type">{{ type }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="blood-father-rh">{{ t("tools.blood.fatherRh") }}</label>
          <select id="blood-father-rh" v-model="fatherRh" class="hy-select">
            <option value="+">{{ t("tools.blood.pos") }}</option>
            <option value="-">{{ t("tools.blood.neg") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="blood-mother">{{ t("tools.blood.mother") }}</label>
          <select id="blood-mother" v-model="mother" class="hy-select">
            <option v-for="type in ABO_TYPES" :key="type" :value="type">{{ type }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="blood-mother-rh">{{ t("tools.blood.motherRh") }}</label>
          <select id="blood-mother-rh" v-model="motherRh" class="hy-select">
            <option value="+">{{ t("tools.blood.pos") }}</option>
            <option value="-">{{ t("tools.blood.neg") }}</option>
          </select>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.blood.abo") }}</dt>
        <dd class="hy-code">{{ parsed.result.abo.join(" / ") }}</dd>
        <dt>{{ t("tools.blood.rh") }}</dt>
        <dd class="hy-code">{{ parsed.result.rh.map(rhLabel).join(" / ") }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
