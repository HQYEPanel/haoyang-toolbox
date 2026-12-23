/** User-Agent 粗解析：识别常见浏览器、系统与设备类型（本地字符串规则，不联网）。 */

export interface UaInfo {
  browser: string;
  version: string;
  os: string;
  /** "Desktop" | "Mobile" | "Tablet" */
  device: string;
}

/** 解析 User-Agent；空串返回全空字段。无法识别的浏览器 / 系统标为 "Unknown"。 */
export function parseUserAgent(ua: string): UaInfo {
  const text = ua.trim();
  if (!text) return { browser: "", version: "", os: "", device: "" };

  let os = "Unknown";
  const win = text.match(/Windows NT ([\d.]+)/);
  if (win) {
    const map: Record<string, string> = {
      "10.0": "Windows 10 / 11",
      "6.3": "Windows 8.1",
      "6.2": "Windows 8",
      "6.1": "Windows 7",
      "6.0": "Windows Vista",
      "5.1": "Windows XP",
    };
    os = map[win[1]] ?? `Windows NT ${win[1]}`;
  } else {
    const android = text.match(/Android ([\d.]+)/);
    const ios = text.match(/iPhone OS ([\d_]+)/) || text.match(/CPU OS ([\d_]+)/);
    const mac = text.match(/Mac OS X ([\d_]+)/);
    if (android) os = `Android ${android[1]}`;
    else if (ios) os = `iOS ${ios[1].replace(/_/g, ".")}`;
    else if (mac) os = `macOS ${mac[1].replace(/_/g, ".")}`;
    else if (/CrOS /.test(text)) os = "Chrome OS";
    else if (/Linux/.test(text)) os = "Linux";
  }

  let browser = "Unknown";
  let version = "";
  const pick = (name: string, re: RegExp) => {
    const match = text.match(re);
    if (!match) return false;
    browser = name;
    version = match[1];
    return true;
  };
  pick("Edge", /Edg(?:e|A|iOS)?\/([\d.]+)/) ||
    pick("Opera", /(?:OPR|Opera)\/([\d.]+)/) ||
    pick("Samsung Internet", /SamsungBrowser\/([\d.]+)/) ||
    pick("Firefox", /(?:Firefox|FxiOS)\/([\d.]+)/) ||
    pick("Chrome", /(?:Chrome|CriOS)\/([\d.]+)/) ||
    pick("Safari", /Version\/([\d.]+).*Safari/) ||
    pick("Safari", /Safari\/([\d.]+)/);

  const tablet = /iPad|Tablet|PlayBook/.test(text) || (/Android/.test(text) && !/Mobi/.test(text));
  const mobile = /Mobi|iPhone|iPod|Android/.test(text);
  const device = tablet ? "Tablet" : mobile ? "Mobile" : "Desktop";
  return { browser, version, os, device };
}
