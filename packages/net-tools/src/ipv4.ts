/** IPv4 地址与网段计算（纯函数）。 */

/** 把点分十进制 IPv4 解析为无符号 32 位整数；非法输入抛出 Error("invalid")。 */
export function parseIpv4(text: string): number {
  const parts = text.trim().split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) throw new Error("invalid");
  const nums = parts.map(Number);
  if (nums.some((n) => n < 0 || n > 255)) throw new Error("invalid");
  return ((nums[0] << 24) | (nums[1] << 16) | (nums[2] << 8) | nums[3]) >>> 0;
}

/** 把 0–4294967295 的整数格式化为点分十进制。 */
export function formatIpv4(value: number): string {
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255].join(".");
}

function prefixFromMask(mask: number): number {
  const bits = mask.toString(2).padStart(32, "0");
  if (!/^1*0*$/.test(bits)) throw new Error("invalid");
  return bits.includes("0") ? bits.indexOf("0") : 32;
}

export interface SubnetInfo {
  /** 原始地址 */
  ip: string;
  prefix: number;
  cidr: string;
  network: string;
  broadcast: string;
  mask: string;
  wildcard: string;
  first: string;
  last: string;
  hosts: number;
}

/**
 * 解析 "192.168.1.10/24" 或 "192.168.1.10 255.255.255.0"，返回网段详情。
 * 非法输入抛出 Error("invalid")。前缀 ≥ 31 时按点对点 / 单主机处理。
 */
export function parseSubnet(input: string): SubnetInfo {
  const text = input.trim();
  const slash = text.split("/");
  let ip: number;
  let prefix: number;
  if (slash.length === 2) {
    ip = parseIpv4(slash[0]);
    const tail = slash[1].trim();
    if (tail.includes(".")) prefix = prefixFromMask(parseIpv4(tail));
    else if (/^\d{1,2}$/.test(tail)) prefix = Number(tail);
    else throw new Error("invalid");
  } else {
    const parts = text.split(/\s+/);
    if (parts.length !== 2) throw new Error("invalid");
    ip = parseIpv4(parts[0]);
    prefix = prefixFromMask(parseIpv4(parts[1]));
  }
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error("invalid");
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const size = 2 ** (32 - prefix);
  const pointToPoint = prefix >= 31;
  const first = pointToPoint ? network : (network + 1) >>> 0;
  const last = pointToPoint ? broadcast : (broadcast - 1) >>> 0;
  const hosts = prefix === 32 ? 1 : prefix === 31 ? 2 : size - 2;
  return {
    ip: formatIpv4(ip),
    prefix,
    cidr: `${formatIpv4(network)}/${prefix}`,
    network: formatIpv4(network),
    broadcast: formatIpv4(broadcast),
    mask: formatIpv4(mask),
    wildcard: formatIpv4((~mask) >>> 0),
    first: formatIpv4(first),
    last: formatIpv4(last),
    hosts,
  };
}

function trailingZeros32(value: number): number {
  if (value === 0) return 32;
  return 31 - Math.clz32(value & -value);
}

/**
 * 把起止 IPv4 区间拆成尽量少的 CIDR 列表（最多 64 条）。
 * 起始大于结束抛出 Error("order")，地址非法抛出 Error("invalid")。
 */
export function expandIpv4Range(fromText: string, toText: string): string[] {
  const start = parseIpv4(fromText);
  const end = parseIpv4(toText);
  if (start > end) throw new Error("order");
  const cidrs: string[] = [];
  let cur = start;
  while (cur <= end && cidrs.length < 64) {
    let prefix = 32 - trailingZeros32(cur);
    let size = 2 ** (32 - prefix);
    while (prefix < 32 && cur + size - 1 > end) {
      prefix += 1;
      size = 2 ** (32 - prefix);
    }
    cidrs.push(`${formatIpv4(cur)}/${prefix}`);
    if (prefix === 0) break;
    const next = cur + size;
    if (next > 0xffffffff) break;
    cur = next >>> 0;
    if (cur < start) break;
  }
  return cidrs;
}
