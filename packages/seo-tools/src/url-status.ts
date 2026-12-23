/**
 * URL 批量状态检测的纯计算部分：输入解析与校验、状态归类、汇总统计、CSV 导出。
 * 实际请求由浏览器完成（同源或允许 CORS 的目标可读取完整状态码；跨域且无 CORS 头时只能做连通性探测）。
 */

export type ProbeKind = "pending" | "cors" | "opaque" | "failed" | "timeout" | "aborted";

export interface ProbeRow {
  url: string;
  kind: ProbeKind;
  /** 仅 kind = "cors" 时有效 */
  status: number;
  statusText: string;
  /** 重定向后的最终地址（响应可见时） */
  finalUrl: string;
  /** 响应的 content-type（去掉参数） */
  type: string;
  ms: number;
  error: string;
}

export type StatusClass = "pending" | "ok" | "redirect" | "client" | "server" | "blocked" | "failed" | "timeout" | "aborted";

export interface UrlListResult {
  urls: string[];
  /** 被忽略的无效行数（空行与 # 注释行不计） */
  invalid: number;
  duplicate: number;
}

export interface ProbeSummary {
  total: number;
  ok: number;
  redirect: number;
  client: number;
  server: number;
  blocked: number;
  failed: number;
  timeout: number;
  aborted: number;
  pending: number;
}

/** 把用户输入按行拆成可请求的 URL：自动补 https://、忽略空行 / 注释、去掉重复与无效行 */
export function normalizeUrlList(input: string): UrlListResult {
  const seen = new Set<string>();
  const urls: string[] = [];
  let invalid = 0;
  let duplicate = 0;
  for (const rawLine of input.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "" || line.startsWith("#")) continue;
    let candidate = line;
    if (!/^https?:\/\//i.test(candidate)) {
      // 其他协议（ftp://、javascript:、mailto: 等）直接判为无效
      if (/^[a-z][a-z\d+.-]*:\/\//i.test(candidate)) {
        invalid += 1;
        continue;
      }
      if (/^[a-z][a-z\d+.-]*:/i.test(candidate) && !/^[a-z0-9.-]+:\d+(?:[/?#]|$)/i.test(candidate)) {
        invalid += 1;
        continue;
      }
      candidate = `https://${candidate}`;
    }
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      invalid += 1;
      continue;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      invalid += 1;
      continue;
    }
    if (!parsed.hostname || /\s/.test(parsed.hostname)) {
      invalid += 1;
      continue;
    }
    const normalized = parsed.toString();
    if (seen.has(normalized)) {
      duplicate += 1;
      continue;
    }
    seen.add(normalized);
    urls.push(normalized);
  }
  return { urls, invalid, duplicate };
}

/** 把一条探测结果归为展示用的状态类别 */
export function classifyProbe(row: Pick<ProbeRow, "kind" | "status">): StatusClass {
  if (row.kind === "pending") return "pending";
  if (row.kind === "opaque") return "blocked";
  if (row.kind === "failed") return "failed";
  if (row.kind === "timeout") return "timeout";
  if (row.kind === "aborted") return "aborted";
  const status = row.status;
  if (status >= 200 && status < 300) return "ok";
  if (status >= 300 && status < 400) return "redirect";
  if (status >= 400 && status < 500) return "client";
  if (status >= 500 && status < 600) return "server";
  return "failed";
}

/** 统计各类状态数量 */
export function summarizeProbes(rows: ProbeRow[]): ProbeSummary {
  const summary: ProbeSummary = {
    total: rows.length,
    ok: 0,
    redirect: 0,
    client: 0,
    server: 0,
    blocked: 0,
    failed: 0,
    timeout: 0,
    aborted: 0,
    pending: 0,
  };
  for (const row of rows) summary[classifyProbe(row)] += 1;
  return summary;
}

/** 毫秒耗时展示：小于 1 秒显示 `320 ms`，否则 `1.24 s` */
export function formatProbeMs(ms: number): string {
  const value = Math.max(0, Math.round(ms));
  if (value < 1000) return `${value} ms`;
  return `${(value / 1000).toFixed(2)} s`;
}

/** 状态码 / 结果类别对应的语言包键（tools.url-status.<key>） */
export function statusLabelKey(cls: StatusClass): string {
  const map: Record<StatusClass, string> = {
    pending: "clsPending",
    ok: "clsOk",
    redirect: "clsRedirect",
    client: "clsClient",
    server: "clsServer",
    blocked: "clsBlocked",
    failed: "clsFailed",
    timeout: "clsTimeout",
    aborted: "clsAborted",
  };
  return map[cls];
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** 把探测结果导出为 CSV（含表头：序号,URL,类别,状态码,耗时ms,最终地址,类型,备注） */
export function probeRowsToCsv(rows: ProbeRow[], labels: {
  header: string[];
  classes: Record<StatusClass, string>;
}): string {
  const lines = [labels.header.map(csvCell).join(",")];
  rows.forEach((row, index) => {
    const cls = classifyProbe(row);
    lines.push(
      [
        index + 1,
        row.url,
        labels.classes[cls],
        row.kind === "cors" ? row.status : "",
        row.kind === "pending" ? "" : row.ms,
        row.finalUrl,
        row.type,
        row.error,
      ]
        .map(csvCell)
        .join(",")
    );
  });
  return lines.join("\r\n");
}
