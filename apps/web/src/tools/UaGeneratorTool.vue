<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  UA_VERSIONS,
  browsersForOs,
  buildUserAgent,
  randomUserAgent,
  type UaBrowser,
  type UaOs,
} from "@haoyang/dev-tools";

const { t } = useI18n();

const os = ref<UaOs>("win10x64");
const browser = ref<UaBrowser>("chrome");
const version = ref(UA_VERSIONS.chrome[0] ?? "131.0.6778.86");

const availableBrowsers = computed(() => browsersForOs(os.value));
const versions = computed(() => UA_VERSIONS[browser.value] ?? []);

const result = computed<{ text: string; error: string }>(() => {
  try {
    return { text: buildUserAgent({ os: os.value, browser: browser.value, version: version.value }), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { text: "", error: code === "version" ? t("tools.ua-generator.errVersion") : t("tools.ua-generator.errCombo") };
  }
});

function onOs(event: Event): void {
  const next = (event.target as HTMLSelectElement).value as UaOs;
  os.value = next;
  if (!browsersForOs(next).includes(browser.value)) {
    browser.value = browsersForOs(next)[0] ?? "chrome";
    version.value = UA_VERSIONS[browser.value]?.[0] ?? "";
  }
}

function onBrowser(event: Event): void {
  const next = (event.target as HTMLSelectElement).value as UaBrowser;
  browser.value = next;
  version.value = UA_VERSIONS[next]?.[0] ?? "";
}

function randomize(): void {
  const pick = randomUserAgent();
  os.value = pick.os;
  browser.value = pick.browser;
  version.value = pick.version;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="ua-random" type="button" class="hy-btn hy-btn--ghost" @click="randomize">{{ t("tools.ua-generator.random") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.ua-generator.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="ua-os">{{ t("tools.ua-generator.osLabel") }}</label>
        <select id="ua-os" class="hy-select" :value="os" @change="onOs">
          <option value="win10x64">{{ t("tools.ua-generator.os.win10x64") }}</option>
          <option value="win10x32">{{ t("tools.ua-generator.os.win10x32") }}</option>
          <option value="win81x64">{{ t("tools.ua-generator.os.win81x64") }}</option>
          <option value="win7x64">{{ t("tools.ua-generator.os.win7x64") }}</option>
          <option value="win7x32">{{ t("tools.ua-generator.os.win7x32") }}</option>
          <option value="macos">{{ t("tools.ua-generator.os.macos") }}</option>
          <option value="android">{{ t("tools.ua-generator.os.android") }}</option>
          <option value="ios">{{ t("tools.ua-generator.os.ios") }}</option>
        </select>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ua-browser">{{ t("tools.ua-generator.browserLabel") }}</label>
          <select id="ua-browser" class="hy-select" :value="browser" @change="onBrowser">
            <option v-for="item in availableBrowsers" :key="item" :value="item">
              {{ t(`tools.ua-generator.browsers.${item}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ua-version">{{ t("tools.ua-generator.versionLabel") }}</label>
          <select id="ua-version" v-model="version" class="hy-select">
            <option v-for="item in versions" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.ua-generator.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result.text"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!result.text"
        />
      </div>
      <p v-if="result.error" id="ua-error" class="hy-error" role="alert">{{ result.error }}</p>
      <textarea
        v-else
        id="ua-output"
        class="hy-textarea hy-result--mono"
        readonly
        rows="6"
        spellcheck="false"
        :value="result.text"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
