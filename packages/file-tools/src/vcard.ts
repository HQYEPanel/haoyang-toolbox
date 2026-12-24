/** vCard 3.0 电子名片文本生成（纯本地，不查询号码、不上传）。 */

function escapeVcard(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** 生成 vCard 3.0 文本（CRLF 换行）；姓名为空抛 "empty"，其余字段为空时省略。 */
export function buildVcard(fields: { name: string; org: string; tel: string; email: string; url: string }): string {
  const name = fields.name.trim();
  if (!name) throw new Error("empty");
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${escapeVcard(name)}`, `N:${escapeVcard(name)};;;;`];
  if (fields.org.trim()) lines.push(`ORG:${escapeVcard(fields.org.trim())}`);
  if (fields.tel.trim()) lines.push(`TEL:${escapeVcard(fields.tel.trim())}`);
  if (fields.email.trim()) lines.push(`EMAIL:${escapeVcard(fields.email.trim())}`);
  if (fields.url.trim()) lines.push(`URL:${escapeVcard(fields.url.trim())}`);
  lines.push("END:VCARD");
  return lines.join("\r\n");
}
