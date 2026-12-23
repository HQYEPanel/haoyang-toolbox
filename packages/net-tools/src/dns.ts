/** DNS over HTTPS（JSON）查询的纯逻辑：端点列表与响应记录提取。 */

export const DNS_TYPES = ["A", "AAAA", "CNAME", "MX", "TXT", "NS", "SOA", "CAA", "PTR"] as const;

export type DnsType = (typeof DNS_TYPES)[number];

export interface DohAnswer {
  name?: string;
  type?: number;
  TTL?: number;
  data?: string;
}

export interface DohJson {
  Status?: number;
  Answer?: DohAnswer[];
  Authority?: DohAnswer[];
}

export interface DnsRecord {
  name: string;
  type: number;
  ttl: number;
  data: string;
}

export interface DnsResult {
  status: number;
  records: DnsRecord[];
}

/** 按可达性排序的 DoH JSON 端点（阿里 / Cloudflare / Google；均允许浏览器跨域）。 */
export function dohEndpoints(name: string, type: string): { url: string; headers: Record<string, string> }[] {
  const q = `name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`;
  return [
    { url: `https://dns.alidns.com/resolve?${q}`, headers: { Accept: "application/dns-json" } },
    { url: `https://cloudflare-dns.com/dns-query?${q}`, headers: { Accept: "application/dns-json" } },
    { url: `https://dns.google/resolve?${q}`, headers: { Accept: "application/dns-json" } },
  ];
}

/** 把 DoH JSON 响应整理成 Answer + Authority 记录列表（缺字段的条目丢弃）。 */
export function parseDohJson(payload: unknown): DnsResult {
  const data = (payload && typeof payload === "object" ? payload : {}) as DohJson;
  const rows: DnsRecord[] = [];
  for (const item of [...(data.Answer ?? []), ...(data.Authority ?? [])]) {
    if (!item || typeof item !== "object") continue;
    if (typeof item.name !== "string" || typeof item.data !== "string") continue;
    rows.push({
      name: item.name,
      type: typeof item.type === "number" ? item.type : 0,
      ttl: typeof item.TTL === "number" ? item.TTL : 0,
      data: item.data,
    });
  }
  return { status: typeof data.Status === "number" ? data.Status : 0, records: rows };
}

/** 记录格式化为旧站同款 `name  ttl  data` 多行文本。 */
export function formatDnsRecords(records: DnsRecord[]): string {
  return records.map((item) => `${item.name}  ${item.ttl}  ${item.data}`).join("\n");
}
