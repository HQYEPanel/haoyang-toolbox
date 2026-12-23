/** 链接小工具：mailto 草稿链接、去除追踪参数、Outlook 安全链接还原。 */

/** 生成 mailto: 链接；收件人为空抛 "empty"。cc / bcc / subject / body 为空时省略。 */
export function buildMailto(fields: { to: string; cc: string; bcc: string; subject: string; body: string }): string {
  const to = fields.to.trim();
  if (!to) throw new Error("empty");
  const params = new URLSearchParams();
  if (fields.cc.trim()) params.set("cc", fields.cc.trim());
  if (fields.bcc.trim()) params.set("bcc", fields.bcc.trim());
  if (fields.subject.trim()) params.set("subject", fields.subject.trim());
  if (fields.body.trim()) params.set("body", fields.body.trim());
  const query = params.toString().replace(/\+/g, "%20");
  return query ? `mailto:${to}?${query}` : `mailto:${to}`;
}

const TRACK_KEY =
  /^(utm_|utm$)|^(fbclid|gclid|gclsrc|dclid|msclkid|yclid|ttclid|mc_eid|mc_cid|igshid|si|spm|_hsenc|_hsmi|mkt_tok|vero_id|ref_src|ref_url|fb_action_ids|fb_action_types)$/i;

/** 从网址中删除常见追踪参数（utm_*、fbclid、gclid、mc_eid 等），其余参数与锚点保留。 */
export function stripTracking(input: string): string {
  const raw = input.trim();
  if (!raw) throw new Error("empty");
  const href = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(raw) ? raw : `https://${raw}`;
  const url = new URL(href);
  for (const key of [...url.searchParams.keys()]) {
    if (TRACK_KEY.test(key) || key.toLowerCase().startsWith("utm_")) url.searchParams.delete(key);
  }
  return url.toString();
}

/** 从 Outlook safelinks（?url= / ?u= / ?q=）中解出原网址，最多解码 3 层；非 http(s) 结果抛 "invalid"。 */
export function decodeSafelink(input: string): string {
  const raw = input.trim();
  if (!raw) throw new Error("empty");
  const href = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(raw) ? raw : `https://${raw}`;
  const url = new URL(href);
  const encoded = url.searchParams.get("url") ?? url.searchParams.get("u") ?? url.searchParams.get("q");
  if (!encoded) throw new Error("invalid");
  let current = encoded;
  for (let i = 0; i < 3; i += 1) {
    try {
      const next = decodeURIComponent(current);
      if (next === current) break;
      current = next;
    } catch {
      break;
    }
  }
  if (!/^https?:\/\//i.test(current)) throw new Error("invalid");
  return current;
}
