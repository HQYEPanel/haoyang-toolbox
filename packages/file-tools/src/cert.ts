/** X.509 证书本地解析：PEM ↔ DER，读取持有人、颁发者、序列号与有效期（不校验证书链与签名）。 */

export interface CertificateInfo {
  subject: string;
  issuer: string;
  serial: string;
  notBefore: string;
  notAfter: string;
  pem: string;
  der: Uint8Array;
}

const OID_LABEL: Record<string, string> = {
  "2.5.4.3": "CN",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "1.2.840.113549.1.9.1": "email",
};

interface Asn {
  tag: number;
  start: number;
  end: number;
  children: Asn[];
}

function readLength(bytes: Uint8Array, offset: number): { length: number; next: number } {
  const first = bytes[offset];
  if (first === undefined) throw new Error("cert");
  if (first < 0x80) return { length: first, next: offset + 1 };
  const count = first & 0x7f;
  if (first === 0x80 || count === 0 || count > 3) throw new Error("cert");
  let length = 0;
  for (let i = 0; i < count; i += 1) length = (length << 8) | (bytes[offset + 1 + i] ?? 0);
  return { length, next: offset + 1 + count };
}

function parseAsn(bytes: Uint8Array, offset: number, limit: number, depth = 0): { node: Asn; next: number } {
  if (depth > 64) throw new Error("cert");
  if (offset >= limit) throw new Error("cert");
  const tag = bytes[offset] ?? 0;
  const { length, next } = readLength(bytes, offset + 1);
  const end = next + length;
  if (end > limit) throw new Error("cert");
  const children: Asn[] = [];
  if ((tag & 0x20) === 0x20) {
    let cursor = next;
    while (cursor < end) {
      const child = parseAsn(bytes, cursor, end, depth + 1);
      children.push(child.node);
      cursor = child.next;
    }
  }
  return { node: { tag, start: next, end, children }, next: end };
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  let text = "";
  for (let i = start; i < end; i += 1) text += String.fromCharCode(bytes[i] ?? 0);
  return text;
}

function decodeValue(bytes: Uint8Array, node: Asn): string {
  if (node.tag === 0x0c) return new TextDecoder().decode(bytes.subarray(node.start, node.end));
  if (node.tag === 0x1e) return new TextDecoder("utf-16be").decode(bytes.subarray(node.start, node.end));
  return ascii(bytes, node.start, node.end);
}

/** 解码 OID 内容字节：首个子标识符是 base-128 变长整数（40 * first + second），其余按段解码。 */
export function decodeOidValue(content: Uint8Array): string {
  if (content.length === 0) return "";
  let index = 0;
  let combined = 0;
  while (index < content.length) {
    const byte = content[index]!;
    combined = combined * 128 + (byte & 0x7f);
    index += 1;
    if ((byte & 0x80) === 0) break;
  }
  const first = combined < 40 ? 0 : combined < 80 ? 1 : 2;
  const parts = [first, combined - first * 40];
  let value = 0;
  while (index < content.length) {
    const byte = content[index]!;
    value = value * 128 + (byte & 0x7f);
    index += 1;
    if ((byte & 0x80) === 0) {
      parts.push(value);
      value = 0;
    }
  }
  return parts.join(".");
}

function decodeOid(bytes: Uint8Array, node: Asn): string {
  return decodeOidValue(bytes.subarray(node.start, node.end));
}

function nameText(bytes: Uint8Array, name: Asn): string {
  const parts: string[] = [];
  for (const set of name.children) {
    for (const seq of set.children) {
      const oid = seq.children[0];
      const value = seq.children[1];
      if (!oid || !value) continue;
      const label = OID_LABEL[decodeOid(bytes, oid)] ?? decodeOid(bytes, oid);
      parts.push(`${label}=${decodeValue(bytes, value)}`);
    }
  }
  return parts.join(", ");
}

function timeText(bytes: Uint8Array, node: Asn): string {
  const raw = ascii(bytes, node.start, node.end).replace(/Z$/, "");
  if (node.tag === 0x17) {
    const year = Number(raw.slice(0, 2));
    const full = (year >= 50 ? 1900 + year : 2000 + year).toString();
    return `${full}-${raw.slice(2, 4)}-${raw.slice(4, 6)} ${raw.slice(6, 8)}:${raw.slice(8, 10)}:${raw.slice(10, 12)} UTC`;
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)} ${raw.slice(8, 10)}:${raw.slice(10, 12)}:${raw.slice(12, 14)} UTC`;
}

function hexSerial(bytes: Uint8Array, node: Asn): string {
  let hex = "";
  for (let i = node.start; i < node.end; i += 1) hex += bytes[i]!.toString(16).padStart(2, "0");
  return hex.replace(/^0+/, "") || "0";
}

/** PEM 文本 → DER 字节；去掉 BEGIN/END 头尾与空白，Base64 需合法。 */
export function pemToDer(raw: string): Uint8Array {
  const body = raw
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  if (!body || body.length > 100_000 || !/^[A-Za-z0-9+/=]+$/.test(body)) throw new Error("cert");
  let binary: string;
  try {
    binary = atob(body);
  } catch {
    throw new Error("cert");
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** DER 字节 → 每行 64 字符的 PEM 文本。 */
export function derToPem(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!);
  const body = btoa(binary);
  const lines = body.match(/.{1,64}/g) ?? [];
  return `-----BEGIN CERTIFICATE-----\n${lines.join("\n")}\n-----END CERTIFICATE-----\n`;
}

/** 解析单张 X.509 证书（PEM 或 DER 均可传入 DER 字节会按需包一层 PEM 文本解析）；失败抛 "cert"。 */
export function readCertificate(raw: string): CertificateInfo {
  const der = pemToDer(raw);
  const root = parseAsn(der, 0, der.length).node;
  if (root.tag !== 0x30 || !root.children[0]) throw new Error("cert");
  const tbs = root.children[0];
  let index = tbs.children[0]?.tag === 0xa0 ? 1 : 0;
  const serial = tbs.children[index];
  index += 2;
  const issuer = tbs.children[index];
  const validity = tbs.children[index + 1];
  const subject = tbs.children[index + 2];
  const notBefore = validity?.children[0];
  const notAfter = validity?.children[1];
  if (!serial || !issuer || !subject || !notBefore || !notAfter) throw new Error("cert");
  return {
    subject: nameText(der, subject),
    issuer: nameText(der, issuer),
    serial: hexSerial(der, serial),
    notBefore: timeText(der, notBefore),
    notAfter: timeText(der, notAfter),
    pem: derToPem(der),
    der,
  };
}
