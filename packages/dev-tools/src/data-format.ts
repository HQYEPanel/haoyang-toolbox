/** YAML ↔ JSON 与 SQL 格式化。 */
import { JSON_SCHEMA, dump, load } from "js-yaml";
import { format } from "sql-formatter";

export function parseYaml(text: string): unknown {
  return load(text, { schema: JSON_SCHEMA });
}

export function formatYaml(text: string): string {
  return dump(parseYaml(text), { lineWidth: 88, noRefs: true }).trimEnd();
}

export function yamlToJson(text: string): string {
  return JSON.stringify(parseYaml(text), null, 2);
}

export function jsonToYaml(text: string): string {
  return dump(JSON.parse(text), { lineWidth: 88, noRefs: true }).trimEnd();
}

export const SQL_DIALECTS = ["sql", "mysql", "postgresql", "sqlite", "transactsql", "mariadb"] as const;

export type SqlDialect = (typeof SQL_DIALECTS)[number];

export function formatSql(text: string, dialect: SqlDialect): string {
  return format(text, { language: dialect, tabWidth: 2, keywordCase: "upper" });
}
