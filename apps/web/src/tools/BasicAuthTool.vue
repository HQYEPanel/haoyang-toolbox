<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { basicAuthHeader } from "@haoyang/net-tools";

const { t } = useI18n();

const user = ref("ada");
const password = ref("secret");
const result = computed(() => basicAuthHeader(user.value, password.value));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="basicauth-user">{{ t("tools.basicauth.user") }}</label>
        <input
          id="basicauth-user"
          v-model="user"
          class="hy-input"
          style="font-family: var(--hy-mono)"
          type="text"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="basicauth-password">{{ t("tools.basicauth.password") }}</label>
        <input
          id="basicauth-password"
          v-model="password"
          class="hy-input"
          style="font-family: var(--hy-mono)"
          type="text"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result.header"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.basicauth.header") }}</dt>
        <dd class="hy-code">{{ result.header }}</dd>
        <dt>{{ t("tools.basicauth.value") }}</dt>
        <dd class="hy-code">{{ result.value }}</dd>
      </dl>
    </section>
  </div>
</template>
