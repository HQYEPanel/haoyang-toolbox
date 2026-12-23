<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcPhoneBundle,
  calcSanbaoDeadline,
  SANBAO_ITEMS,
  type SanbaoCatId,
  type SanbaoDeadline,
} from "@haoyang/culture-tools";

const { t } = useI18n();

const now = new Date();
const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

const cat = ref<SanbaoCatId>("online7");
const anchor = ref(todayYmd);

const parsed = computed<{ rows: SanbaoDeadline[]; error: string }>(() => {
  try {
    if (cat.value === "phone_bundle") return { rows: calcPhoneBundle(anchor.value), error: "" };
    return { rows: [calcSanbaoDeadline(cat.value, anchor.value)], error: "" };
  } catch {
    return { rows: [], error: t("tools.sanbao.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-notice">{{ t("tools.sanbao.disclaimer") }}</p>
      <p class="hy-note">{{ t("tools.sanbao.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="sanbao-cat">{{ t("tools.sanbao.cat") }}</label>
        <select id="sanbao-cat" v-model="cat" class="hy-select">
          <option v-for="item in SANBAO_ITEMS" :key="item.id" :value="item.id">{{ t(`tools.sanbao.i.${item.id}`) }}</option>
        </select>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="sanbao-anchor">{{ t("tools.sanbao.anchor") }}</label>
        <input id="sanbao-anchor" v-model="anchor" class="hy-input" type="text" placeholder="YYYY-MM-DD" spellcheck="false" autocomplete="off" />
      </div>
      <p class="hy-note">{{ t("tools.sanbao.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else class="hy-kv">
        <template v-for="row in parsed.rows" :key="row.catId">
          <dt>{{ t("tools.sanbao.deadlineFor", { name: t(`tools.sanbao.i.${row.catId}`) }) }}</dt>
          <dd class="hy-code">{{ t("tools.sanbao.deadlineValue", { date: row.deadline, days: row.days }) }}</dd>
        </template>
      </dl>
    </section>
  </div>
</template>
