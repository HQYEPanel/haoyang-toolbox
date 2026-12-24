<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  ZODIAC_BRANCHES,
  ZODIAC_KEYS,
  ZODIAC_RELATION_GROUPS,
  zodiacFromYear,
  zodiacRelations,
  type ZodiacKey,
} from "@haoyang/culture-tools";

const { t } = useI18n();

const a = ref<ZodiacKey>("rat");
const b = ref<ZodiacKey>("ox");

const yearsByZodiac = computed(() => {
  const map = new Map<ZodiacKey, number[]>();
  for (const key of ZODIAC_KEYS) map.set(key, []);
  for (let year = 2026; year >= 1970; year -= 1) {
    const list = map.get(zodiacFromYear(year))!;
    if (list.length < 3) list.push(year);
  }
  return map;
});

function animalName(key: ZodiacKey): string {
  return t(`tools.zodiac-match.animals.${key}`);
}

function fullName(key: ZodiacKey): string {
  return `${ZODIAC_BRANCHES[key]}${animalName(key)}`;
}

function optionLabel(key: ZodiacKey): string {
  return `${animalName(key)}（${(yearsByZodiac.value.get(key) ?? []).join(" / ")}）`;
}

const relations = computed(() => zodiacRelations(a.value, b.value));

const reference = computed(() =>
  ZODIAC_RELATION_GROUPS.map((group) => {
    let items: string[] = [];
    if (group.pairs) items = group.pairs.map(([x, y]) => `${fullName(x)} + ${fullName(y)}`);
    else if (group.triples) items = group.triples.map((triple) => triple.map(fullName).join(" · "));
    else if (group.groups) items = group.groups.map((list) => list.map(fullName).join("、"));
    return { key: group.key, items };
  }),
);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.zodiac-match.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="zodiac-a">{{ t("tools.zodiac-match.aLabel") }}</label>
        <select id="zodiac-a" v-model="a" class="hy-select">
          <option v-for="key in ZODIAC_KEYS" :key="key" :value="key">{{ optionLabel(key) }}</option>
        </select>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="zodiac-b">{{ t("tools.zodiac-match.bLabel") }}</label>
        <select id="zodiac-b" v-model="b" class="hy-select">
          <option v-for="key in ZODIAC_KEYS" :key="key" :value="key">{{ optionLabel(key) }}</option>
        </select>
      </div>
      <p class="hy-note">{{ t("tools.zodiac-match.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.zodiac-match.resultTitle") }}</h2>
      </div>
      <div id="zodiac-result" class="zod-result">
        <div class="zod-animal">
          <span class="zod-animal__branch hy-code">{{ ZODIAC_BRANCHES[a] }}</span>
          <span class="zod-animal__name">{{ animalName(a) }}</span>
        </div>
        <span class="zod-plus">×</span>
        <div class="zod-animal">
          <span class="zod-animal__branch hy-code">{{ ZODIAC_BRANCHES[b] }}</span>
          <span class="zod-animal__name">{{ animalName(b) }}</span>
        </div>
      </div>
      <template v-if="relations.length > 0">
        <div id="zodiac-tags" class="zod-tags">
          <span v-for="key in relations" :key="key" class="hy-chip zod-tag" :class="`zod-tag--${key}`" :data-relation="key">
            {{ t(`tools.zodiac-match.relations.${key}`) }}
          </span>
        </div>
        <ul id="zodiac-desc" class="zod-desc">
          <li v-for="key in relations" :key="key">{{ t(`tools.zodiac-match.relationDesc.${key}`) }}</li>
        </ul>
      </template>
      <p v-else id="zodiac-neutral" class="hy-note">{{ t("tools.zodiac-match.neutral") }}</p>
      <p class="hy-note">{{ t("tools.zodiac-match.note") }}</p>
    </section>

    <section class="hy-panel zod-ref-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.zodiac-match.referenceTitle") }}</h2>
      </div>
      <div id="zodiac-ref" class="zod-ref">
        <div v-for="group in reference" :key="group.key" class="zod-ref__group" :data-relation="group.key">
          <h3>{{ t(`tools.zodiac-match.relations.${group.key}`) }}</h3>
          <div class="zod-ref__items">
            <span v-for="item in group.items" :key="item" class="hy-chip">{{ item }}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.zod-result {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin: 6px 0 12px;
}
.zod-animal {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 96px;
  padding: 10px 14px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface);
}
.zod-animal__branch {
  font-size: 13px;
  opacity: 0.7;
}
.zod-animal__name {
  font-size: 22px;
  font-weight: 800;
}
.zod-plus {
  font-size: 20px;
  opacity: 0.5;
}
.zod-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin-bottom: 10px;
}
.zod-tag {
  padding: 4px 12px;
  font-size: 14px;
  font-weight: 700;
  color: #1f2937;
}
.zod-tag--liuhe { background: #d9f0cf; }
.zod-tag--sanhe { background: #cfe3f7; }
.zod-tag--chong { background: #ffd9c9; }
.zod-tag--hai { background: #ffe8bf; }
.zod-tag--xing { background: #e5e7eb; }
.zod-desc {
  margin: 0 0 8px;
  padding-left: 20px;
  line-height: 1.8;
  font-size: 14px;
}
.zod-ref-panel {
  grid-column: 1 / -1;
}
.zod-ref {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
}
.zod-ref__group h3 {
  margin: 0 0 6px;
  font-size: 14px;
}
.zod-ref__items {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
