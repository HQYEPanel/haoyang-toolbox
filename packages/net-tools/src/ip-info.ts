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

function isIpv4Literal(text: string): boolean {
  const parts = text.split(".");
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

/** 校验 IPv6 字面量：支持 `::` 压缩（至少省略 1 组）与末尾内嵌 IPv4（如 `::ffff:192.168.1.1`）。 */
export function isIpv6Literal(text: string): boolean {
  const value = text.trim();
  if (!value || !value.includes(":")) return false;
  if (!/^[0-9a-fA-F:.]+$/.test(value)) return false;
  if (value.includes(":::")) return false;
  const halves = value.split("::");
  if (halves.length > 2) return false;
  const compressed = halves.length === 2;

  const countGroups = (side: string, allowV4Tail: boolean): number | null => {
    if (side === "") return 0;
    const pieces = side.split(":");
    let groups = 0;
    for (let i = 0; i < pieces.length; i += 1) {
      const piece = pieces[i];
      if (piece.includes(".")) {
        if (!allowV4Tail || i !== pieces.length - 1 || !isIpv4Literal(piece)) return null;
        groups += 2;
        continue;
      }
      if (!/^[0-9a-fA-F]{1,4}$/.test(piece)) return null;
      groups += 1;
    }
    return groups;
  };

  const left = countGroups(halves[0], !compressed);
  if (left === null) return false;
  if (!compressed) return left === 8;
  const right = countGroups(halves[1], true);
  if (right === null) return false;
  return left + right <= 7;
}

/** IP 字面量 → "IPv4" / "IPv6" / ""（不合法时）。 */
export function classifyIp(ip: string): string {
  const value = ip.trim();
  if (!value) return "";
  if (value.includes(":")) return isIpv6Literal(value) ? "IPv6" : "";
  return isIpv4Literal(value) ? "IPv4" : "";
}

/** IP 工具箱入口链接的工具 id 列表。 */
export const IP_TOOLBOX_SLUGS = ["ip", "ipnum", "subnet", "iprange", "ipv6ula"] as const;
