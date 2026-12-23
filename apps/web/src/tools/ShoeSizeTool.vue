<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { matchShoe, SHOE_SYSTEMS, type ShoeSystem } from "@haoyang/life-tools";

const { t } = useI18n();

const KEYS: ShoeSystem[] = ["eu", "uk", "usm", "usw", "cn"];

const system = ref<ShoeSystem>("eu");
const size = ref("42");

const result = computed(() => {
  try {
    return { ok: true as const, row: matchShoe(system.value, Number(size.value)) };
  } catch {
    return { ok: false as const };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.shoesize.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="shoe-system">{{ t("tools.shoesize.system") }}</label>
          <select id="shoe-system" v-model="system" class="hy-select">
            <option v-for="item in SHOE_SYSTEMS" :key="item" :value="item">{{ t(`tools.shoesize.${item}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="shoe-size">{{ t("tools.shoesize.size") }}</label>
          <input id="shoe-size" v-model="size" class="hy-input" type="number" min="1" step="0.5" inputmode="decimal" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ t("tools.shoesize.invalid") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <template v-for="key in KEYS" :key="key">
          <dt>{{ t(`tools.shoesize.${key}`) }}</dt>
          <dd class="hy-code">{{ result.row[key] }}{{ key === "cn" ? " mm" : "" }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
