/** 随机 MAC / IPv6 ULA / 端口与 HTTP Basic 认证头（本地生成）。 */

function randomBytes(n: number): Uint8Array {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return bytes;
}

/** 生成 count 个（1–20）本地管理、单播的随机 MAC 地址，形如 AA:BB:CC:DD:EE:FF。 */
export function randomMac(count = 5): string[] {
  const n = Math.min(20, Math.max(1, Math.trunc(Number.isFinite(count) ? count : 1)));
  return Array.from({ length: n }, () => {
    const bytes = randomBytes(6);
    bytes[0] = (bytes[0] & 0xfc) | 0x02;
    return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join(":").toUpperCase();
  });
}

/** 按 RFC 4193 生成 fd00::/8 下随机的 /48 本地网段。 */
export function randomIpv6Ula(): { prefix: string; network: string; first: string } {
  const r = randomBytes(5);
  const a = (0xfd00 | r[0]).toString(16).padStart(4, "0");
  const b = ((r[1] << 8) | r[2]).toString(16).padStart(4, "0");
  const c = ((r[3] << 8) | r[4]).toString(16).padStart(4, "0");
  return {
    prefix: `${a}:${b}:${c}::/48`,
    network: `${a}:${b}:${c}::`,
    first: `${a}:${b}:${c}::1`,
  };
}

function randomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % maxExclusive;
}

/**
 * 生成 1–50 个互不相同的随机端口（升序），范围需在 1–65535 内。
 * 数量超过范围大小时只返回可用数量；范围非法抛出 Error("invalid")。
 */
export function randomPorts(count: number, min: number, max: number): number[] {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 1 || hi > 65535) throw new Error("invalid");
  const n = Math.min(50, Math.max(1, Math.trunc(Number.isFinite(count) ? count : 1)));
  const span = hi - lo + 1;
  const take = Math.min(n, span);
  const out = new Set<number>();
  while (out.size < take) out.add(lo + randomInt(span));
  return [...out].sort((a, b) => a - b);
}

/** 生成 HTTP Basic 认证所需的 Base64 令牌、Authorization 值与完整请求头（支持 UTF-8）。 */
export function basicAuthHeader(user: string, password: string): { token: string; value: string; header: string } {
  const bytes = new TextEncoder().encode(`${user}:${password}`);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const token = btoa(binary);
  return { token, value: `Basic ${token}`, header: `Authorization: Basic ${token}` };
}
