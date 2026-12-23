<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { appendKinHop, KIN_HOPS, kinTitles, popKinHop } from "@haoyang/text-tools";

const { t, locale } = useI18n();

const sex = ref<"0" | "1">("1");
const chain = ref("妈妈的哥哥");
const reverse = ref(false);

const titles = computed(() => kinTitles(chain.value, Number(sex.value) as 0 | 1, reverse.value, locale.value === "zh-TW"));
const output = computed(() => titles.value.join(" / "));
const error = computed(() => (chain.value.trim() && titles.value.length === 0 ? t("tools.kin.empty") : ""));

function addHop(hop: (typeof KIN_HOPS)[number]): void {
  chain.value = appendKinHop(chain.value, hop);
}

function back(): void {
  chain.value = popKinHop(chain.value);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.kin.hint") }}</p>
      <div class="kin-top">
        <div class="hy-field hy-field--plain kin-sex">
          <label for="kin-sex">{{ t("tools.kin.sex") }}</label>
          <select id="kin-sex" v-model="sex" class="hy-select">
            <option value="1">{{ t("tools.kin.male") }}</option>
            <option value="0">{{ t("tools.kin.female") }}</option>
          </select>
        </div>
        <label class="kin-check">
          <input id="kin-reverse" v-model="reverse" type="checkbox" />
          <span>{{ t("tools.kin.reverse") }}</span>
        </label>
      </div>
      <div class="kin-hops">
        <button v-for="hop in KIN_HOPS" :key="hop" type="button" class="hy-btn hy-btn--ghost" @click="addHop(hop)">
          {{ t(`tools.kin.hop.${hop}`) }}
        </button>
        <button type="button" class="hy-btn" @click="back">{{ t("tools.kin.back") }}</button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="chain = ''">{{ t("common.tool.actions.clear") }}</button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="kin-chain">{{ t("tools.kin.chain") }}</label>
        <input
          id="kin-chain"
          v-model="chain"
          class="hy-input"
          type="text"
          :placeholder="t('tools.kin.placeholder')"
          autocomplete="off"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="output === ''"
        />
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <template v-else>
        <dl class="hy-kv">
          <dt>{{ t("tools.kin.result") }}</dt>
          <dd id="kin-output" class="hy-code kin-out">{{ output || "—" }}</dd>
        </dl>
      </template>
    </section>
  </div>
</template>

<style scoped>
.kin-top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 16px;
  margin-bottom: 10px;
}
.kin-sex {
  min-width: 140px;
}
.kin-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding-bottom: 8px;
  font-size: 13px;
  color: var(--hy-muted);
}
.kin-hops {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.kin-out {
  font-size: 18px;
  font-weight: 700;
}
</style>
