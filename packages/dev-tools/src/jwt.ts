/** JWT 解码查看（不校验签名，仅解出头部与载荷）。 */

function padBase64(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  return padded + "=".repeat((4 - (padded.length % 4)) % 4);
}

function decodePart(part: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    const binary = atob(padBase64(part));
    const json = new TextDecoder().decode(Uint8Array.from(binary, (ch) => ch.charCodeAt(0)));
    parsed = JSON.parse(json) as unknown;
  } catch {
    throw new Error("invalid");
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("invalid");
  }
  return parsed as Record<string, unknown>;
}

function claimTime(value: unknown): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  const ms = value > 1e12 ? value : value * 1000;
  if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) return "";
  return new Date(ms).toISOString();
}

export interface JwtView {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  headerText: string;
  payloadText: string;
  algorithm: string;
  issuedAt: string;
  expiresAt: string;
  notBefore: string;
}

/** 解析 JWT；格式或 Base64/JSON 不合法时抛出 Error("invalid")。 */
export function viewJwt(token: string): JwtView {
  const parts = token.trim().split(".");
  if (parts.length < 2 || parts.length > 3 || !parts[0] || !parts[1]) {
    throw new Error("invalid");
  }
  const header = decodePart(parts[0]);
  const payload = decodePart(parts[1]);
  return {
    header,
    payload,
    headerText: JSON.stringify(header, null, 2),
    payloadText: JSON.stringify(payload, null, 2),
    algorithm: typeof header.alg === "string" ? header.alg : "",
    issuedAt: claimTime(payload.iat),
    expiresAt: claimTime(payload.exp),
    notBefore: claimTime(payload.nbf),
  };
}
