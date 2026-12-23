#!/usr/bin/env node
/**
 * 三语检查：
 * 1. zh-CN / zh-TW / en-US 三个语言包的键集合必须完全一致，且没有空文案；
 * 2. 文案里不能出现 vue-i18n 的特殊字符（|、@）或未配对的花括号（占位符 {name} 除外）；
 * 3. 工具目录（apps/web/src/tools/catalog.ts）中的每个 id 必须在三语 tools.json 中都有 name/description，
 *    且 tools.json 不能有多余的工具键。
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const localesDir = join(root, "packages", "locales");
const LOCALES = ["zh-CN", "zh-TW", "en-US"];
const NAMESPACES = ["common", "tools", "docs"];
const PLACEHOLDER_RE = /\{[a-zA-Z0-9_]+\}/g;

const errors = [];

function flatten(node, prefix = "", out = new Map()) {
  for (const [key, value] of Object.entries(node)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      flatten(value, full, out);
    } else {
      out.set(full, value);
    }
  }
  return out;
}

const maps = {};

for (const locale of LOCALES) {
  maps[locale] = {};
  for (const ns of NAMESPACES) {
    const file = join(localesDir, locale, `${ns}.json`);
    let data;
    try {
      data = JSON.parse(readFileSync(file, "utf8"));
    } catch (error) {
      errors.push(`解析失败 ${locale}/${ns}.json: ${error.message}`);
      continue;
    }
    const flat = flatten(data);
    maps[locale][ns] = flat;
    for (const [key, value] of flat) {
      if (typeof value !== "string" || value.trim() === "") {
        errors.push(`空文案 ${locale}/${ns}.json -> ${key}`);
        continue;
      }
      const stripped = value.replace(PLACEHOLDER_RE, "");
      if (/[{}]/.test(stripped)) errors.push(`花括号未配对(占位符应为 {name}) ${locale}/${ns}.json -> ${key}`);
      if (/[|@]/.test(value)) errors.push(`包含 vue-i18n 特殊字符 | 或 @ ${locale}/${ns}.json -> ${key}`);
    }
  }
}

// 1) 键集合一致性
for (const ns of NAMESPACES) {
  const base = maps["zh-CN"]?.[ns];
  if (!base) continue;
  for (const locale of LOCALES.slice(1)) {
    const other = maps[locale]?.[ns] ?? new Map();
    for (const key of base.keys()) {
      if (!other.has(key)) errors.push(`缺少翻译 ${locale}/${ns}.json -> ${key}`);
    }
    for (const key of other.keys()) {
      if (!base.has(key)) errors.push(`多余键 ${locale}/${ns}.json -> ${key}`);
    }
  }
}

// 2) 工具目录与语言包对齐
const catalogSource = readFileSync(join(root, "apps", "web", "src", "tools", "catalog.ts"), "utf8");
const catalogIds = [...catalogSource.matchAll(/\bid:\s*"([a-z0-9-]+)"/g)].map((m) => m[1]);
if (catalogIds.length === 0) errors.push("未能从 catalog.ts 中解析出任何工具 id");

// 2.1) 目录唯一性、分类与状态合法性（每个工具对象内没有嵌套花括号）
const seenIds = new Set();
for (const block of catalogSource.matchAll(/\{[^{}]*?\bid:\s*"([a-z0-9-]+)"[^{}]*?\}/g)) {
  const id = block[1];
  const body = block[0];
  if (seenIds.has(id)) errors.push(`catalog.ts 中工具 id 重复: ${id}`);
  seenIds.add(id);
  const category = body.match(/\bcategory:\s*"([a-z]+)"/)?.[1];
  const status = body.match(/\bstatus:\s*"([a-z]+)"/)?.[1];
  const common = maps["zh-CN"]?.common;
  if (!category || !common?.has(`categories.${category}`)) {
    errors.push(`catalog.ts 工具 ${id} 的 category 非法或缺少 common.categories.${category}`);
  }
  if (!status || !common?.has(`status.${status}`)) {
    errors.push(`catalog.ts 工具 ${id} 的 status 非法或缺少 common.status.${status}`);
  }
  const hasTags = /\btags:\s*\[[^\]]+\]/.test(body);
  const hasKeywords = /\bkeywords:\s*\[[^\]]+\]/.test(body);
  if (!hasTags || !hasKeywords) errors.push(`catalog.ts 工具 ${id} 缺少 tags 或 keywords`);
}

for (const locale of LOCALES) {
  const tools = maps[locale]?.tools;
  if (!tools) continue;
  for (const id of catalogIds) {
    for (const field of ["name", "description"]) {
      const key = `${id}.${field}`;
      if (!tools.has(key)) errors.push(`工具缺少文案 ${locale}/tools.json -> ${key}`);
    }
  }
  for (const key of tools.keys()) {
    const id = key.split(".")[0];
    if (!catalogIds.includes(id)) errors.push(`tools.json 存在目录之外的工具 ${locale}: ${id}`);
  }
}

let total = 0;
for (const ns of NAMESPACES) total += maps["zh-CN"]?.[ns]?.size ?? 0;

if (errors.length > 0) {
  console.error(`i18n 检查失败，共 ${errors.length} 个问题：`);
  for (const error of errors) console.error("  - " + error);
  process.exitCode = 1;
} else {
  console.log(`i18n 检查通过：${LOCALES.length} 种语言 × ${NAMESPACES.length} 个命名空间，zh-CN 共 ${total} 条文案，工具 ${catalogIds.length} 个。`);
}
