/** RDAP（域名 / IP 注册信息）纯逻辑：IANA bootstrap 匹配与响应字段提取。 */

export interface RdapEntity {
  roles?: string[];
  vcardArray?: [string, unknown[]];
  entities?: RdapEntity[];
}

export interface RdapResponse {
  ldhName?: string;
  unicodeName?: string;
  handle?: string;
  name?: string;
  status?: string[];
  nameservers?: { ldhName?: string }[];
  events?: { eventAction?: string; eventDate?: string }[];
  entities?: RdapEntity[];
  secureDNS?: { delegationSigned?: boolean };
}

export interface RdapBootstrap {
  services: [string[], string[]][];
}

export interface WhoisInfo {
  name: string;
  handle: string;
  status: string[];
  nameservers: string[];
  registered: string;
  expires: string;
  changed: string;
  registrar: string;
  dnssec: "yes" | "no";
}

function vcardName(entity?: RdapEntity): string {
  const rows = entity?.vcardArray?.[1];
  if (!Array.isArray(rows)) return "";
  for (const row of rows) {
    if (Array.isArray(row) && row[0] === "fn" && typeof row[3] === "string") return row[3];
  }
  return "";
}

/** 递归展开 entities（注册商可能嵌套在子实体里）。 */
export function flattenEntities(entities: RdapEntity[] = [], acc: RdapEntity[] = []): RdapEntity[] {
  for (const entity of entities) {
    acc.push(entity);
    if (entity.entities) flattenEntities(entity.entities, acc);
  }
  return acc;
}

export function eventDate(events: RdapResponse["events"], action: string): string {
  return events?.find((item) => item.eventAction === action)?.eventDate ?? "";
}

/** 优先取 https 端点并保证以 / 结尾。 */
export function httpsBase(urls: string[]): string {
  const url = urls.find((item) => item.startsWith("https://")) ?? urls[0] ?? "";
  if (!url) return "";
  return url.endsWith("/") ? url : `${url}/`;
}

/** 从 IANA dns.json bootstrap 中找到域名后缀对应的 RDAP 基址（最长匹配）。 */
export function matchDnsBase(bootstrap: RdapBootstrap, domain: string): string {
  const labels = domain.toLowerCase().split(".");
  for (let i = 0; i < labels.length; i += 1) {
    const suffix = labels.slice(i).join(".");
    for (const [keys, urls] of bootstrap.services ?? []) {
      if (keys.includes(suffix)) return httpsBase(urls);
    }
  }
  return "";
}

export function ipv4ToInt(ip: string): number {
  const parts = ip.split(".").map(Number);
  return (((parts[0] ?? 0) << 24) | ((parts[1] ?? 0) << 16) | ((parts[2] ?? 0) << 8) | (parts[3] ?? 0)) >>> 0;
}

function isIpv4Literal(text: string): boolean {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(text)) return false;
  return text.split(".").every((part) => Number(part) <= 255);
}

export function ipv4InCidr(ip: string, cidr: string): boolean {
  const [base, bitsRaw] = cidr.split("/");
  if (!base || !isIpv4Literal(base) || !isIpv4Literal(ip)) return false;
  const bits = Number(bitsRaw);
  if (!Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

/** IPv4 地址 → 最具体的 RDAP 基址（按 CIDR 前缀长度取最大）；找不到返回空串。 */
export function matchIpv4Base(bootstrap: RdapBootstrap, ip: string): string {
  let bestBits = -1;
  let best = "";
  for (const [cidrs, urls] of bootstrap.services ?? []) {
    for (const cidr of cidrs) {
      if (!ipv4InCidr(ip, cidr)) continue;
      const bits = Number(cidr.split("/")[1] ?? -1);
      if (bits >= bestBits) {
        bestBits = bits;
        best = httpsBase(urls);
      }
    }
  }
  return best;
}

/** RDAP 响应 → 统一字段（域名与 IP 共用；缺失字段为空串）。 */
export function parseRdap(json: unknown, fallbackName: string): WhoisInfo {
  const data = (json && typeof json === "object" ? json : {}) as RdapResponse;
  const entities = flattenEntities(data.entities);
  const registrar = entities.find((item) => item.roles?.includes("registrar"));
  return {
    name: data.unicodeName || data.ldhName || data.name || fallbackName,
    handle: data.handle || "",
    status: Array.isArray(data.status) ? data.status.filter((item): item is string => typeof item === "string") : [],
    nameservers: (data.nameservers ?? [])
      .map((item) => item?.ldhName)
      .filter((name): name is string => Boolean(name)),
    registered: eventDate(data.events, "registration"),
    expires: eventDate(data.events, "expiration"),
    changed: eventDate(data.events, "last changed"),
    registrar: vcardName(registrar),
    dnssec: data.secureDNS?.delegationSigned ? "yes" : "no",
  };
}

/** 判断 IP 字面量是否属于内网 / 回环 / 链路本地 / 保留段（纯字面判断，不做 DNS 解析）。 */
export function isPrivateIpLiteral(ip: string): boolean {
  const value = ip.trim().toLowerCase();
  if (!value) return false;
  if (value.includes(":")) {
    if (value === "::" || value === "::1") return true;
    if (/^f[cd][0-9a-f]{0,2}:/.test(value)) return true;
    if (/^fe[89ab][0-9a-f]?:/.test(value)) return true;
    if (value.startsWith("::ffff:")) return isPrivateIpLiteral(value.slice(7));
    return false;
  }
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return false;
  const parts = value.split(".").map(Number);
  if (parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts as [number, number, number, number];
  if (a === 10 || a === 0 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}
