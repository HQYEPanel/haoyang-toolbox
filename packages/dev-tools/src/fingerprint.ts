/**
 * 浏览器指纹辅助（纯函数）：确定性 64 位 FNV-1a 哈希，用于把 Canvas / WebGL / 音频 / 字体等特征值转成短摘要。
 * 仅用于特征对比与展示，不是密码学哈希，不涉及上传或网络请求。
 */

const encoder = new TextEncoder();
const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK_64 = 0xffffffffffffffffn;

/** 64 位 FNV-1a 哈希，返回 16 位小写十六进制串。 */
export function fingerprintHash(input: string): string {
  let hash = FNV_OFFSET;
  for (const byte of encoder.encode(input)) {
    hash ^= BigInt(byte);
    hash = (hash * FNV_PRIME) & MASK_64;
  }
  return hash.toString(16).padStart(16, "0");
}

/** 把多个特征值按顺序拼接后求整体指纹（顺序固定，保证同一组值得到同一摘要）。 */
export function combineFingerprint(parts: string[]): string {
  // 长度前缀编码：即使单个特征值里含有分隔符，也不会与多段值混淆。
  return fingerprintHash(parts.map((part) => `${part.length}:${part}`).join("|"));
}
