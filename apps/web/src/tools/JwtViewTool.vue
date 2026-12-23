<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { viewJwt, type JwtView } from "@haoyang/dev-tools";

const { t } = useI18n();

const token = ref("");
const view = ref<JwtView | null>(null);
const error = ref("");

function decode(): void {
  try {
    view.value = viewJwt(token.value);
    error.value = "";
  } catch {
    view.value = null;
    error.value = t("tools.jwt-view.invalid");
  }
}

function fillSample(): void {
  token.value = t("tools.jwt-view.sample");
  view.value = null;
  error.value = "";
}

function clearAll(): void {
  token.value = "";
  view.value = null;
  error.value = "";
}
</script>

<template>
  <div class="tool-stack">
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
            :disabled="token === '' && view === null && error === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="jwt-token">{{ t("tools.jwt-view.token") }}</label>
        <textarea
          id="jwt-token"
          v-model="token"
          class="hy-textarea hy-textarea--short"
          :placeholder="t('tools.jwt-view.placeholder')"
          spellcheck="false"
        />
      </div>
      <p class="hy-note">{{ t("tools.jwt-view.hint") }}</p>
      <div class="hy-seg">
        <button
          type="button"
          class="hy-btn hy-btn--primary"
          :disabled="token.trim() === ''"
          @click="decode"
        >
          {{ t("tools.jwt-view.decode") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section v-if="view" class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.jwt-view.alg") }}</dt>
        <dd>{{ view.algorithm || "—" }}</dd>
        <dt>{{ t("tools.jwt-view.iat") }}</dt>
        <dd>{{ view.issuedAt || "—" }}</dd>
        <dt>{{ t("tools.jwt-view.exp") }}</dt>
        <dd>{{ view.expiresAt || "—" }}</dd>
        <dt>{{ t("tools.jwt-view.nbf") }}</dt>
        <dd>{{ view.notBefore || "—" }}</dd>
      </dl>
      <div class="tool-grid">
        <div class="hy-panel">
          <div class="hy-panel__head">
            <h2>{{ t("tools.jwt-view.header") }}</h2>
            <CopyButton
              :text="view.headerText"
              :label="t('common.tool.actions.copy')"
              :copied-label="t('common.tool.actions.copied')"
              :failed-label="t('common.tool.actions.copyFailed')"
            />
          </div>
          <textarea
            class="hy-textarea hy-textarea--short"
            :value="view.headerText"
            :aria-label="t('tools.jwt-view.header')"
            readonly
            spellcheck="false"
          />
        </div>
        <div class="hy-panel">
          <div class="hy-panel__head">
            <h2>{{ t("tools.jwt-view.payload") }}</h2>
            <CopyButton
              :text="view.payloadText"
              :label="t('common.tool.actions.copy')"
              :copied-label="t('common.tool.actions.copied')"
              :failed-label="t('common.tool.actions.copyFailed')"
            />
          </div>
          <textarea
            class="hy-textarea hy-textarea--short"
            :value="view.payloadText"
            :aria-label="t('tools.jwt-view.payload')"
            readonly
            spellcheck="false"
          />
        </div>
      </div>
    </section>
  </div>
</template>
