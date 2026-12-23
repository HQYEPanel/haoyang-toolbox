<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { randomInts } from "@haoyang/file-tools";

const { t } = useI18n();

const min = ref("1");
const max = ref("100");
const count = ref("5");
const unique = ref(false);
const numbers = ref<number[]>([]);
const error = ref("");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

function generate(): void {
  error.value = "";
  try {
    numbers.value = randomInts(num(min.value), num(max.value), num(count.value), unique.value);
  } catch (err) {
    numbers.value = [];
    error.value = err instanceof Error && err.message === "unique" ? t("tools.randnum.uniqueErr") : t("tools.randnum.invalid");
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="randnum-min">{{ t("tools.randnum.min") }}</label>
          <input id="randnum-min" v-model="min" class="hy-input" type="number" step="1" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="randnum-max">{{ t("tools.randnum.max") }}</label>
          <input id="randnum-max" v-model="max" class="hy-input" type="number" step="1" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="randnum-count">{{ t("tools.randnum.count") }}</label>
          <input id="randnum-count" v-model="count" class="hy-input" type="number" min="1" max="200" step="1" inputmode="numeric" />
        </div>
      </div>
      <label class="hy-check">
        <input v-model="unique" type="checkbox" />
        <span>{{ t("tools.randnum.unique") }}</span>
      </label>
      <button type="button" class="hy-btn hy-btn--primary" @click="generate">{{ t("common.tool.actions.generate") }}</button>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <dl v-else-if="numbers.length" class="hy-kv">
        <dt>{{ t("tools.randnum.count") }}</dt>
        <dd class="hy-code">{{ numbers.join(", ") }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
