<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { randomIpv6Ula } from "@haoyang/net-tools";

const { t } = useI18n();

const info = ref(randomIpv6Ula());

function refresh(): void {
  info.value = randomIpv6Ula();
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.ipv6ula.hint") }}</p>
      <div class="hy-seg">
        <button type="button" class="hy-btn hy-btn--primary" @click="refresh">
          {{ t("common.tool.actions.generate") }}
        </button>
        <CopyButton
          :text="info.prefix"
          :label="t('tools.ipv6ula.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.ipv6ula.prefix") }}</dt>
        <dd class="hy-code">{{ info.prefix }}</dd>
        <dt>{{ t("tools.ipv6ula.network") }}</dt>
        <dd class="hy-code">{{ info.network }}</dd>
        <dt>{{ t("tools.ipv6ula.first") }}</dt>
        <dd class="hy-code">{{ info.first }}</dd>
      </dl>
    </section>
  </div>
</template>
