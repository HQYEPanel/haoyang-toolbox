<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";
import { domainToAscii } from "@haoyang/file-tools";
import {
  isPrivateIpLiteral,
  matchDnsBase,
  matchIpv4Base,
  parseRdap,
  type RdapBootstrap,
  type WhoisInfo,
} from "@haoyang/net-tools";

const { t } = useI18n();

const q = ref("example.com");
const loading = ref(false);
const error = ref("");
const info = ref<WhoisInfo | null>(null);
let runSeq = 0;

const bootstrapCache: Partial<Record<"dns" | "ipv4", RdapBootstrap>> = {};

async function fetchWithTimeout(url: string, timeoutMs: number, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await appFetch(url, { ...init, signal: controller.signal, redirect: "follow" });
  } finally {
    window.clearTimeout(timer);
  }
}

async function loadBootstrap(kind: "dns" | "ipv4"): Promise<RdapBootstrap | null> {
  const cached = bootstrapCache[kind];
  if (cached) return cached;
  try {
    const res = await fetchWithTimeout(`https://data.iana.org/rdap/${kind}.json`, 8000, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as RdapBootstrap;
    if (!data || !Array.isArray(data.services)) return null;
    bootstrapCache[kind] = data;
    return data;
  } catch {
    return null;
  }
}

function normalizeTarget(raw: string): { kind: "domain" | "ip"; target: string } {
  const value = raw.trim();
  if (!value) throw new Error("missing");
  const bracketless = value.replace(/^\[|\]$/g, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(bracketless) || bracketless.includes(":")) {
    if (isPrivateIpLiteral(bracketless)) throw new Error("private");
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(bracketless)) {
      const parts = bracketless.split(".").map(Number);
      if (parts.some((n) => n < 0 || n > 255)) throw new Error("invalid");
    }
    return { kind: "ip", target: bracketless };
  }
  const host = value
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .split(/[/?#]/)[0]!
    .toLowerCase()
    .replace(/\.$/, "");
  const ascii = domainToAscii(host);
  if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(ascii)) {
    throw new Error("invalid");
  }
  if (ascii === "localhost" || ascii.endsWith(".localhost") || ascii.endsWith(".local") || ascii.endsWith(".internal")) {
    throw new Error("private");
  }
  return { kind: "domain", target: ascii };
}

async function rdapUrls(kind: "domain" | "ip", target: string): Promise<string[]> {
  const urls: string[] = [];
  try {
    if (kind === "domain") {
      const boot = await loadBootstrap("dns");
      const base = boot ? matchDnsBase(boot, target) : "";
      if (base) urls.push(`${base}domain/${encodeURIComponent(target)}`);
    } else if (!target.includes(":")) {
      const boot = await loadBootstrap("ipv4");
      const base = boot ? matchIpv4Base(boot, target) : "";
      if (base) urls.push(`${base}ip/${encodeURIComponent(target)}`);
    }
  } catch {
    /* fall through to rdap.org */
  }
  urls.push(`https://rdap.org/${kind}/${encodeURIComponent(target)}`);
  return [...new Set(urls)];
}

async function run(): Promise<void> {
  const seq = ++runSeq;
  loading.value = true;
  error.value = "";
  info.value = null;
  try {
    let target: { kind: "domain" | "ip"; target: string };
    try {
      target = normalizeTarget(q.value);
    } catch (err) {
      const code = err instanceof Error ? err.message : "invalid";
      if (seq === runSeq) error.value = t(`tools.whois.${code}`);
      return;
    }
    if (seq !== runSeq) return;
    const urls = await rdapUrls(target.kind, target.target);
    if (seq !== runSeq) return;
    let notFound = false;
    for (const url of urls) {
      try {
        const res = await fetchWithTimeout(url, 10000, {
          headers: { Accept: "application/rdap+json, application/json" },
        });
        if (seq !== runSeq) return;
        if (res.status === 404) {
          notFound = true;
          continue;
        }
        if (!res.ok) continue;
        const payload = await res.json();
        if (seq !== runSeq) return;
        info.value = parseRdap(payload, target.target);
        return;
      } catch {
        if (seq !== runSeq) return;
        /* try next endpoint */
      }
    }
    if (seq === runSeq) error.value = notFound ? t("tools.whois.notfound") : t("tools.whois.upstream");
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
      <form class="whois-form" @submit.prevent="run">
        <input
          id="whois-input"
          v-model="q"
          class="hy-input whois-input"
          type="text"
          :placeholder="t('tools.whois.placeholder')"
          :aria-label="t('tools.whois.labelName')"
          autocomplete="off"
          spellcheck="false"
        />
        <button id="whois-run" type="submit" class="hy-btn hy-btn--primary" :disabled="loading">
          {{ loading ? t("common.tool.actions.working") : t("tools.whois.query") }}
        </button>
      </form>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <dl v-else-if="info" id="whois-rows" class="hy-kv whois-rows">
        <dt>{{ t("tools.whois.labelName") }}</dt>
        <dd class="hy-code">{{ info.name }}</dd>
        <dt>{{ t("tools.whois.registrar") }}</dt>
        <dd class="hy-code">{{ info.registrar || "—" }}</dd>
        <dt>{{ t("tools.whois.status") }}</dt>
        <dd class="hy-code">{{ info.status.join(", ") || "—" }}</dd>
        <dt>{{ t("tools.whois.ns") }}</dt>
        <dd class="hy-code">{{ info.nameservers.join(" ") || "—" }}</dd>
        <dt>{{ t("tools.whois.created") }}</dt>
        <dd class="hy-code">{{ info.registered || "—" }}</dd>
        <dt>{{ t("tools.whois.expires") }}</dt>
        <dd class="hy-code">{{ info.expires || "—" }}</dd>
        <dt>{{ t("tools.whois.changed") }}</dt>
        <dd class="hy-code">{{ info.changed || "—" }}</dd>
        <dt>{{ t("tools.whois.dnssec") }}</dt>
        <dd class="hy-code">{{ info.dnssec === "yes" ? "DNSSEC" : "—" }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>

<style scoped>
.whois-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.whois-input {
  flex: 1 1 220px;
  min-width: 0;
}
.whois-rows {
  margin-top: 12px;
}
</style>
