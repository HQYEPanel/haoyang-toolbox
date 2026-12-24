/**
 * RSA 密钥生成与加解密（浏览器 Web Crypto API）：RSA-OAEP + SHA-256，支持 2048 / 3072 / 4096 位。
 * 密钥以 PEM（SPKI 公钥 / PKCS#8 私钥）文本导入导出，密文与明文仅在本地加解密。
 * 单次加密长度受密钥长度限制（2048 位最多 190 字节 UTF-8），超出时抛 "toolarge"。
 */

export type RsaModulusBits = 2048 | 3072 | 4096;

const HASH_BYTES = 32;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("unsupported");
  return subtle;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(text: string): Uint8Array<ArrayBuffer> {
  let binary: string;
  try {
    binary = atob(text);
  } catch {
    throw new Error("pem");
  }
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

/** DER 字节转 PEM 文本（每 64 字符换行）。 */
export function rsaDerToPem(der: ArrayBuffer | Uint8Array, label: "PUBLIC KEY" | "PRIVATE KEY"): string {
  const bytes = der instanceof Uint8Array ? der : new Uint8Array(der);
  const base64 = bytesToBase64(bytes);
  const lines: string[] = [];
  for (let i = 0; i < base64.length; i += 64) lines.push(base64.slice(i, i + 64));
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----\n`;
}

/** PEM 文本转 DER 字节；缺少对应头尾、Base64 非法或内容为空时抛 "pem"。 */
export function rsaPemToDer(pem: string, label: "PUBLIC KEY" | "PRIVATE KEY"): Uint8Array<ArrayBuffer> {
  const header = `-----BEGIN ${label}-----`;
  const footer = `-----END ${label}-----`;
  const text = pem.replace(/\r\n?/g, "\n").trim();
  const start = text.indexOf(header);
  const end = text.indexOf(footer);
  if (start < 0 || end < 0 || end <= start) throw new Error("pem");
  const body = text.slice(start + header.length, end).replace(/\s+/g, "");
  if (!body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body) || body.length % 4 !== 0) throw new Error("pem");
  const bytes = base64ToBytes(body);
  if (bytes.length === 0) throw new Error("pem");
  return bytes;
}

/** 指定模数长度下 RSA-OAEP(SHA-256) 单次可加密的最大明文字节数。 */
export function maxPlaintextBytes(modulusBits: number): number {
  if (!Number.isFinite(modulusBits) || modulusBits <= 0) return 0;
  return Math.max(0, Math.floor(modulusBits / 8) - 2 * HASH_BYTES - 2);
}

export interface RsaKeyPairPem {
  publicKeyPem: string;
  privateKeyPem: string;
}

/** 生成 RSA-OAEP 密钥对并导出为 SPKI / PKCS#8 PEM。 */
export async function generateRsaKeyPair(bits: RsaModulusBits = 2048): Promise<RsaKeyPairPem> {
  if (bits !== 2048 && bits !== 3072 && bits !== 4096) throw new Error("bits");
  const subtle = getSubtle();
  const pair = (await subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: bits,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"],
  )) as CryptoKeyPair;
  const spki = await subtle.exportKey("spki", pair.publicKey);
  const pkcs8 = await subtle.exportKey("pkcs8", pair.privateKey);
  return {
    publicKeyPem: rsaDerToPem(spki, "PUBLIC KEY"),
    privateKeyPem: rsaDerToPem(pkcs8, "PRIVATE KEY"),
  };
}

async function importPublicKey(pem: string): Promise<CryptoKey> {
  const der = rsaPemToDer(pem, "PUBLIC KEY");
  try {
    return await getSubtle().importKey("spki", der, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  } catch {
    throw new Error("pem");
  }
}

async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const der = rsaPemToDer(pem, "PRIVATE KEY");
  try {
    return await getSubtle().importKey("pkcs8", der, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["decrypt"]);
  } catch {
    throw new Error("pem");
  }
}

/** 用 SPKI 公钥 PEM 加密文本，返回 Base64 密文；明文超出限制抛 "toolarge"，密钥非法抛 "pem"。 */
export async function rsaEncrypt(plainText: string, publicKeyPem: string): Promise<string> {
  const key = await importPublicKey(publicKeyPem);
  const algorithm = key.algorithm as RsaHashedKeyAlgorithm;
  const max = maxPlaintextBytes(algorithm.modulusLength);
  const data = encoder.encode(plainText);
  if (data.length > max) throw new Error("toolarge");
  try {
    const encrypted = await getSubtle().encrypt({ name: "RSA-OAEP" }, key, data);
    return bytesToBase64(new Uint8Array(encrypted));
  } catch {
    throw new Error("encrypt");
  }
}

/** 用 PKCS#8 私钥 PEM 解密 Base64 密文，返回 UTF-8 文本；密文非法抛 "cipher"，解密失败抛 "decrypt"。 */
export async function rsaDecrypt(cipherBase64: string, privateKeyPem: string): Promise<string> {
  const key = await importPrivateKey(privateKeyPem);
  const cleaned = cipherBase64.replace(/\s+/g, "");
  if (!cleaned || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 !== 0) throw new Error("cipher");
  const bytes = base64ToBytes(cleaned);
  try {
    const plain = await getSubtle().decrypt({ name: "RSA-OAEP" }, key, bytes);
    return decoder.decode(plain);
  } catch {
    throw new Error("decrypt");
  }
}
