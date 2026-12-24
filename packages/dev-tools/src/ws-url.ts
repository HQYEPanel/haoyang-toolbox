/** WebSocket 调试地址规范化（纯函数）：自动补 ws://，只接受 ws / wss。 */

/** 规范化用户输入的 WebSocket 地址；空输入抛 "empty"，语法错误抛 "invalid"，非 ws/wss 协议抛 "protocol"。 */
export function normalizeWsUrl(raw: string): string {
  const value = raw.trim();
  if (!value) throw new Error("empty");
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `ws://${value}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new Error("invalid");
  }
  if (url.protocol !== "ws:" && url.protocol !== "wss:") throw new Error("protocol");
  if (!url.hostname) throw new Error("invalid");
  return url.toString();
}
