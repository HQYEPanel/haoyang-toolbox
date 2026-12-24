<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { convertHtaccess } from "@haoyang/dev-tools";

const { t } = useI18n();

const input = ref("");
const result = computed(() => (input.value.trim() ? convertHtaccess(input.value) : null));

function reasonLabel(reason: string): string {
  return t(`tools.htaccess-nginx.reasons.${reason}`);
}

function fillSample(): void {
  input.value = t("tools.htaccess-nginx.sample");
}

function clearAll(): void {
  input.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.htaccess-nginx.hint") }}</p>
      <textarea
        id="htaccess-input"
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="15"
        spellcheck="false"
        :placeholder="t('tools.htaccess-nginx.placeholder')"
      />
    </section>

    <div class="tool-stack">
      <section class="hy-panel">
        <div class="hy-panel__head">
          <h2>{{ t("common.tool.output") }}</h2>
          <CopyButton
            :text="result?.output ?? ''"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!result?.output"
          />
        </div>
        <p v-if="!result" class="hy-note">{{ t("tools.htaccess-nginx.empty") }}</p>
        <template v-else>
          <p id="htaccess-count" class="hy-note">{{ t("tools.htaccess-nginx.converted", { n: result.converted }) }}</p>
          <textarea
            id="htaccess-output"
            class="hy-textarea hy-result--mono"
            readonly
            rows="11"
            spellcheck="false"
            :value="result.output"
            :aria-label="t('common.tool.output')"
          />
          <p class="hy-note">{{ t("tools.htaccess-nginx.note") }}</p>
        </template>
      </section>

      <section v-if="result && result.warnings.length" class="hy-panel">
        <div class="hy-panel__head">
          <h2>{{ t("tools.htaccess-nginx.warnings", { n: result.warnings.length }) }}</h2>
        </div>
        <ul id="htaccess-warnings" class="hn-warn-list">
          <li v-for="(item, index) in result.warnings" :key="index" :data-reason="item.reason">
            <span class="hy-code">L{{ item.line }}</span>
            <span class="hn-warn-reason">{{ reasonLabel(item.reason) }}</span>
            <span class="hn-warn-text hy-code">{{ item.text }}</span>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.hn-warn-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}
.hn-warn-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  font-size: 13px;
}
.hn-warn-reason {
  color: var(--hy-warn, #b45309);
  font-weight: 600;
}
.hn-warn-text {
  word-break: break-all;
}
</style>
