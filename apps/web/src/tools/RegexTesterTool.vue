<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { testRegex, type RegexHit } from "@haoyang/file-tools";

const { t } = useI18n();
const FLAGS = ["g", "i", "m", "s"] as const;

const pattern = ref("\\d+");
const flags = ref("g");
const text = ref("order-12 and order-345");

const evaluated = computed<{ hits: RegexHit[]; error: string }>(() => {
  if (pattern.value === "") return { hits: [], error: "" };
  try {
    return { hits: testRegex(pattern.value, flags.value, text.value), error: "" };
  } catch {
    return { hits: [], error: t("tools.regex-tester.invalid") };
  }
});

function toggleFlag(flag: string): void {
  flags.value = flags.value.includes(flag)
    ? flags.value
        .split("")
        .filter((item) => item !== flag)
        .join("")
    : `${flags.value}${flag}`;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field" style="flex: 2 1 260px">
          <label for="regex-pattern">{{ t("tools.regex-tester.pattern") }}</label>
          <input
            id="regex-pattern"
            v-model="pattern"
            class="hy-input"
            type="text"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <div class="hy-field" style="flex: 0 1 auto">
          <span class="hy-note">{{ t("tools.regex-tester.flags") }}</span>
          <div class="hy-options">
            <label v-for="flag in FLAGS" :key="flag" class="hy-option">
              <input
                type="checkbox"
                :checked="flags.includes(flag)"
                @change="toggleFlag(flag)"
              />
              <span class="hy-code">{{ flag }}</span>
            </label>
          </div>
        </div>
      </div>
      <textarea
        v-model="text"
        class="hy-textarea hy-textarea--short"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="evaluated.error" class="hy-error" role="alert">{{ evaluated.error }}</p>
      <template v-else>
        <p class="hy-note">{{ t("tools.regex-tester.count", { count: evaluated.hits.length }) }}</p>
        <ol v-if="evaluated.hits.length" class="hy-hits">
          <li v-for="(hit, index) in evaluated.hits" :key="`${hit.index}-${index}`">
            <span class="hy-code">{{ hit.value || "∅" }}</span>
            <span class="hy-note"> @{{ hit.index }}</span>
            <div v-if="hit.groups.length" class="hy-note">
              <div v-for="(group, groupIndex) in hit.groups" :key="groupIndex">
                ${{ groupIndex + 1 }}: {{ group || "—" }}
              </div>
            </div>
          </li>
        </ol>
      </template>
    </section>
  </div>
</template>
