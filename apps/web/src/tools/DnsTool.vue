<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";
import { domainToAscii } from "@haoyang/file-tools";
import {
  DNS_TYPES,
  dohEndpoints,
  formatDnsRecords,
  isPrivateIpLiteral,
  parseDohJson,
  type DnsType,
} from "@haoyang/net-tools";

const { t } = useI18n();

const name = ref("example.com");
const dnsType = ref<DnsType>("A");
const loading = ref(false);
const error = ref("");
const output = ref("");
let runSeq = 0;

function normalizeName(raw: string): string {
  const value = raw.trim();
  if (!value) throw new Error("missing");
  if (isPrivateIpLiteral(value) || value.toLowerCase() === "localhost") throw new Error("private");
  const host = value
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .split(/[/?#]/)[0]!
    .toLowerCase()
    .replace(/\.$/, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".localhost")) throw new Error("private");
  const ascii = domainToAscii(host);
  if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/i.test(ascii)) {
    throw new Error("invalid");
  }
  return ascii;
}

async function run(): Promise<void> {
  const seq = ++runSeq;
  loading.value = true;
  error.value = "";
  output.value = "";
  try {
    let target: string;
    try {
      target = normalizeName(name.value);
    } catch (err) {
      const code = err instanceof Error ? err.message : "invalid";
      if (seq === runSeq) error.value = t(`tools.dns.${code}`);
      return;
    }
    const endpoints = dohEndpoints(target, dnsType.value);
    for (const endpoint of endpoints) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 6000);
      try {
        const res = await appFetch(endpoint.url, {
          signal: controller.signal,
          headers: endpoint.headers,
          redirect: "follow",
          cache: "no-store",
        });
        if (!res.ok) continue;
        const payload = await res.json();
        if (seq !== runSeq) return;
        const parsed = parseDohJson(payload);
        output.value = parsed.records.length ? formatDnsRecords(parsed.records) : t("tools.dns.empty");
        return;
      } catch {
        /* try next resolver */
      } finally {
        window.clearTimeout(timer);
      }
    }
    if (seq === runSeq) error.value = t("tools.dns.failed");
  } finally {
    if (seq === runSeq) loading.value = false;
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <form class="dns-form" @submit.prevent="run">
        <input
          id="dns-name"
          v-model="name"
          class="hy-input dns-name"
          type="text"
          :placeholder="t('tools.dns.placeholder')"
          :aria-label="t('tools.dns.placeholder')"
          autocomplete="off"
          spellcheck="false"
        />
        <select id="dns-type" v-model="dnsType" class="hy-select dns-type" aria-label="Type">
          <option v-for="item in DNS_TYPES" :key="item" :value="item">{{ item }}</option>
        </select>
        <button id="dns-run" type="submit" class="hy-btn hy-btn--primary" :disabled="loading">
          {{ loading ? t("common.tool.actions.working") : t("tools.dns.query") }}
        </button>
      </form>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <textarea
        v-if="output"
        id="dns-output"
        class="hy-textarea dns-output"
        rows="10"
        readonly
        spellcheck="false"
        :value="output"
      ></textarea>
      <p v-else-if="!error" class="hy-note">—</p>
    </section>
  </div>
</template>

<style scoped>
.dns-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.dns-name {
  flex: 1 1 220px;
  min-width: 0;
}
.dns-type {
  width: 104px;
  flex: none;
}
.dns-output {
  margin-top: 12px;
}
</style>
