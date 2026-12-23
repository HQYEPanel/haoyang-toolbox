<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { splitBill } from "@haoyang/life-tools";

const { t } = useI18n();

const total = ref("100");
const people = ref("3");

const result = computed(() => {
  try {
    const value = splitBill(Number(total.value), Number(people.value));
    return {
      ok: true as const,
      per: value.per.toFixed(2),
      extra: value.extra.toFixed(2),
      remainder: value.remainder,
      people: value.people,
    };
  } catch {
    return { ok: false as const, error: t("tools.splitbill.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="splitbill-total">{{ t("tools.splitbill.total") }}</label>
          <input id="splitbill-total" v-model="total" class="hy-input" type="number" min="0.01" step="0.01" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="splitbill-people">{{ t("tools.splitbill.people") }}</label>
          <input id="splitbill-people" v-model="people" class="hy-input" type="number" min="2" max="99" step="1" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <template v-if="result.ok">
        <dl class="hy-kv">
          <dt>{{ t("tools.splitbill.per") }}</dt>
          <dd class="hy-code">{{ result.per }}</dd>
          <template v-if="result.remainder > 0">
            <dt>{{ t("tools.splitbill.extra") }}</dt>
            <dd class="hy-code">{{ result.extra }}</dd>
          </template>
        </dl>
        <p v-if="result.remainder > 0" class="hy-note">
          {{ t("tools.splitbill.extraHint", { n: result.remainder, amount: result.extra }) }}
        </p>
      </template>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
