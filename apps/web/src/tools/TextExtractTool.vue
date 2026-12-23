<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { extractFromText } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("");
const found = computed(() => extractFromText(input.value));
const output = computed(() => {
  const parts: string[] = [];
  if (found.value.emails.length) {
    parts.push(`${t("tools.text-extract.emails")}\n${found.value.emails.join("\n")}`);
  }
  if (found.value.urls.length) {
    parts.push(`${t("tools.text-extract.urls")}\n${found.value.urls.join("\n")}`);
  }
  return parts.join("\n\n");
});

function fillSample(): void {
  input.value = t("tools.text-extract.sample", { at: "@" });
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === ''"
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.text-extract.hint") }}</p>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.text-extract.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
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
      <template v-if="found.emails.length || found.urls.length">
        <div v-if="found.emails.length">
          <p class="hy-note">{{ t("tools.text-extract.emails") }}</p>
          <ul class="hy-hits">
            <li v-for="email in found.emails" :key="email">
              <span class="hy-code">{{ email }}</span>
            </li>
          </ul>
        </div>
        <div v-if="found.urls.length">
          <p class="hy-note">{{ t("tools.text-extract.urls") }}</p>
          <ul class="hy-hits">
            <li v-for="url in found.urls" :key="url">
              <span class="hy-code">{{ url }}</span>
            </li>
          </ul>
        </div>
      </template>
      <p v-else class="hy-note">{{ t("tools.text-extract.empty") }}</p>
    </section>
  </div>
</template>
