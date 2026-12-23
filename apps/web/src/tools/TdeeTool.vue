<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcTdee, TDEE_ACTIVITY, type TdeeActivity } from "@haoyang/life-tools";

const { t } = useI18n();

const sex = ref<"male" | "female">("male");
const age = ref("30");
const cm = ref("175");
const kg = ref("70");
const activity = ref<TdeeActivity>("moderate");

const result = computed(() => {
  try {
    const value = calcTdee({
      sex: sex.value,
      age: Number(age.value),
      cm: Number(cm.value),
      kg: Number(kg.value),
      activity: activity.value,
    });
    return { ok: true as const, ...value };
  } catch {
    return { ok: false as const, error: t("tools.tdee.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.tdee.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tdee-sex">{{ t("tools.tdee.sex") }}</label>
          <select id="tdee-sex" v-model="sex" class="hy-select">
            <option value="male">{{ t("tools.tdee.male") }}</option>
            <option value="female">{{ t("tools.tdee.female") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tdee-age">{{ t("tools.tdee.age") }}</label>
          <input id="tdee-age" v-model="age" class="hy-input" type="number" min="10" max="100" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tdee-cm">{{ t("tools.tdee.height") }}</label>
          <input id="tdee-cm" v-model="cm" class="hy-input" type="number" min="80" max="250" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tdee-kg">{{ t("tools.tdee.weight") }}</label>
          <input id="tdee-kg" v-model="kg" class="hy-input" type="number" min="20" max="400" />
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="tdee-activity">{{ t("tools.tdee.activity") }}</label>
        <select id="tdee-activity" v-model="activity" class="hy-select">
          <option v-for="row in TDEE_ACTIVITY" :key="row.id" :value="row.id">{{ t(`tools.tdee.${row.id}`) }}</option>
        </select>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.tdee.bmr") }}</dt>
        <dd class="hy-code">{{ t("tools.tdee.kcal", { n: result.bmr }) }}</dd>
        <dt>{{ t("tools.tdee.tdee") }}</dt>
        <dd class="hy-code">{{ t("tools.tdee.kcal", { n: result.tdee }) }}</dd>
        <dt>{{ t("tools.tdee.cut") }}</dt>
        <dd class="hy-code">{{ t("tools.tdee.kcal", { n: result.cut }) }}</dd>
        <dt>{{ t("tools.tdee.bulk") }}</dt>
        <dd class="hy-code">{{ t("tools.tdee.kcal", { n: result.bulk }) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
