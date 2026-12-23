<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { drawOne, flipCoin, rollDice } from "@haoyang/file-tools";

const { t } = useI18n();

const coin = ref("");
const dice = ref("");
const list = ref("看电影\n出去走走\n在家休息\n点一份外卖");
const picked = ref("");
const listError = ref("");

function flip(): void {
  coin.value = flipCoin() === "heads" ? t("tools.lucky.heads") : t("tools.lucky.tails");
}

function roll(): void {
  dice.value = String(rollDice(6));
}

function draw(): void {
  listError.value = "";
  const result = drawOne(list.value);
  if (!result) {
    picked.value = "";
    listError.value = t("tools.lucky.empty");
    return;
  }
  picked.value = result;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-seg">
        <button type="button" class="hy-btn" @click="flip">{{ t("tools.lucky.flip") }}</button>
        <button type="button" class="hy-btn" @click="roll">{{ t("tools.lucky.roll") }}</button>
        <button type="button" class="hy-btn" @click="draw">{{ t("tools.lucky.draw") }}</button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="lucky-list">{{ t("tools.lucky.list") }}</label>
        <textarea id="lucky-list" v-model="list" class="hy-textarea" rows="6" spellcheck="false" :placeholder="t('tools.lucky.listHint')" />
      </div>
      <p v-if="listError" class="hy-error" role="alert">{{ listError }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.lucky.coin") }}</dt>
        <dd class="hy-code">{{ coin || "—" }}</dd>
        <dt>{{ t("tools.lucky.dice") }}</dt>
        <dd class="hy-code">{{ dice || "—" }}</dd>
        <dt>{{ t("tools.lucky.draw") }}</dt>
        <dd class="hy-code">{{ picked || "—" }}</dd>
      </dl>
    </section>
  </div>
</template>
