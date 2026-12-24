/** 本机 IP 多源探测与 IP 工具箱入口的纯定义。 */

export interface IpSource {
  id: string;
  label: string;
  url: string;
  /** 从响应文本里取出 IP 字段 */
  parse: (text: string) => string;
}

/** 4 个允许浏览器跨域访问的公开 "我的 IP" 来源。 */
export const IP_SOURCES: IpSource[] = [
  {
    id: "geojs",
    label: "GeoJS",
    url: "https://get.geojs.io/v1/ip.json",
    parse: (text) => String((JSON.parse(text) as { ip?: string }).ip ?? ""),
  },
  {
    id: "ipify",
    label: "ipify",
    url: "https://api.ipify.org?format=json",
    parse: (text) => String((JSON.parse(text) as { ip?: string }).ip ?? ""),
  },
  {
    id: "ipify6",
    label: "ipify IPv6",
    url: "https://api64.ipify.org?format=json",
    parse: (text) => String((JSON.parse(text) as { ip?: string }).ip ?? ""),
  },
  {
    id: "seeip",
    label: "SeeIP",
    url: "https://api.seeip.org/jsonip",
    parse: (text) => String((JSON.parse(text) as { ip?: string }).ip ?? ""),
  },
];

/** IP 字面量 → "IPv4" / "IPv6" / ""（不合法时）。 */
export function classifyIp(ip: string): string {
  const value = ip.trim();
  if (!value) return "";
  if (value.includes(":")) {
    if (!/^[0-9a-fA-F:.]+$/.test(value)) return "";
    if (value.includes(":::")) return "";
    const compressed = value.includes("::");
    if (!compressed && value.split(":").filter(Boolean).length < 3) return "";
    if (compressed && value.split("::").length > 2) return "";
    return "IPv6";
  }
  const parts = value.split(".");
  if (parts.length !== 4 || !parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)) return "";
  return "IPv4";
}

/** IP 工具箱入口链接的工具 id 列表。 */
export const IP_TOOLBOX_SLUGS = ["ip", "ipnum", "subnet", "iprange", "ipv6ula"] as const;
