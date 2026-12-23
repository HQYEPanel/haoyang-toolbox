<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { getJiaqi, JIAQI_ITEMS, type JiaqiId, type JiaqiItem } from "@haoyang/life-tools";

const { t } = useI18n();

const id = ref<JiaqiId>("marriage");

const item = computed<JiaqiItem>(() => getJiaqi(id.value));

const nationalText = computed(() => {
  const it = item.value;
  if (it.nationalDays == null) return t("tools.jiaqi.noNational");
  if (it.unit === "days_range") return t("tools.jiaqi.bereavementRange", { n: it.nationalDays });
  return t("tools.jiaqi.days", { n: it.nationalDays });
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.jiaqi.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="jiaqi-id">{{ t("tools.jiaqi.leave") }}</label>
        <select id="jiaqi-id" v-model="id" class="hy-select">
          <option v-for="x in JIAQI_ITEMS" :key="x.id" :value="x.id">{{ t(`tools.jiaqi.i.${x.id}`) }}</option>
        </select>
      </div>
      <p class="hy-note">{{ t("tools.jiaqi.d." + id) }}</p>
      <p class="hy-note">{{ t("tools.jiaqi.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.jiaqi.national") }}</dt>
        <dd class="hy-code">{{ nationalText }}</dd>
      </dl>
      <template v-if="item.provinceNotes && item.provinceNotes.length">
        <div class="hy-note">
          <div style="margin-bottom: 6px; font-weight: 600">{{ t("tools.jiaqi.provinceTitle") }}</div>
          <ul style="margin: 0; padding-left: 18px; list-style: disc">
            <li v-for="p in item.provinceNotes" :key="p.noteKey">
              {{ t("tools.jiaqi.p." + p.noteKey) }}<template v-if="p.extraDays != null && p.extraDays > 0"> · {{ t("tools.jiaqi.extra", { n: p.extraDays }) }}</template>
            </li>
          </ul>
        </div>
      </template>
      <p v-else class="hy-note">{{ t("tools.jiaqi.localExtend") }}</p>
    </section>
  </div>
</template>
