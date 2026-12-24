/** User-Agent 生成（纯函数）：按操作系统、浏览器与版本拼装常见浏览器 UA，也支持随机组合。 */

export type UaOs = "win10x64" | "win10x32" | "win81x64" | "win7x64" | "win7x32" | "macos" | "android" | "ios";
export type UaBrowser = "chrome" | "edge" | "firefox" | "safari";

export const UA_OS_KEYS: UaOs[] = ["win10x64", "win10x32", "win81x64", "win7x64", "win7x32", "macos", "android", "ios"];
export const UA_BROWSER_KEYS: UaBrowser[] = ["chrome", "edge", "firefox", "safari"];

export const UA_VERSIONS: Record<UaBrowser, string[]> = {
  chrome: [
    "131.0.6778.86", "130.0.6723.92", "129.0.6668.90", "128.0.6613.120", "127.0.6533.120",
    "126.0.6478.127", "125.0.6422.142", "124.0.6367.119", "123.0.6312.123", "122.0.6261.129",
  ],
  edge: [
    "131.0.2903.70", "130.0.2849.68", "129.0.2792.65", "128.0.2739.67", "127.0.2651.105",
    "126.0.2592.87", "125.0.2535.67", "124.0.2478.80", "123.0.2420.81", "122.0.2365.92",
  ],
  firefox: ["133.0", "132.0", "131.0", "130.0", "129.0", "128.0", "127.0", "126.0", "125.0", "124.0"],
  safari: ["18.1", "18.0", "17.6", "17.5", "17.4", "17.3", "17.2", "17.1", "17.0", "16.6"],
};

const WIN_TOKENS: Partial<Record<UaOs, string>> = {
  win10x64: "Windows NT 10.0; Win64; x64",
  win10x32: "Windows NT 10.0; WOW64",
  win81x64: "Windows NT 6.3; Win64; x64",
  win7x64: "Windows NT 6.1; Win64; x64",
  win7x32: "Windows NT 6.1",
};

const SUPPORTED: Record<UaOs, UaBrowser[]> = {
  win10x64: ["chrome", "edge", "firefox"],
  win10x32: ["chrome", "edge", "firefox"],
  win81x64: ["chrome", "edge", "firefox"],
  win7x64: ["chrome", "edge", "firefox"],
  win7x32: ["chrome", "firefox"],
  macos: ["chrome", "edge", "firefox", "safari"],
  android: ["chrome", "edge", "firefox"],
  ios: ["chrome", "firefox", "safari"],
};

export interface UaBuildOptions {
  os: UaOs;
  browser: UaBrowser;
  /** 浏览器版本号；省略时取该浏览器版本列表第一项 */
  version?: string;
}

export interface UaRandomResult {
  os: UaOs;
  browser: UaBrowser;
  version: string;
  ua: string;
}

export function browsersForOs(os: UaOs): UaBrowser[] {
  return SUPPORTED[os] ?? [];
}

/** Chromium 系浏览器的 Chrome 令牌：Edge 的 Chrome 版本固定为主版本号 .0.0.0，真实版本号放在 Edg / EdgA 令牌里。 */
function chromeToken(version: string): string {
  const major = version.split(".")[0] ?? "";
  return /^\d+$/.test(major) ? `${major}.0.0.0` : version;
}

/** 拼装 User-Agent；不支持的平台 / 浏览器组合抛 "combo"，空版本抛 "version"。 */
export function buildUserAgent(options: UaBuildOptions): string {
  const { os, browser } = options;
  if (!SUPPORTED[os] || !SUPPORTED[os]!.includes(browser)) throw new Error("combo");
  const version = (options.version ?? UA_VERSIONS[browser]?.[0] ?? "").trim();
  if (!version || !/^[0-9][0-9A-Za-z._-]*$/.test(version)) throw new Error("version");

  if (os === "ios") {
    const ios = "CPU iPhone OS 17_5 like Mac OS X";
    if (browser === "safari") {
      return `Mozilla/5.0 (iPhone; ${ios}) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148 Safari/604.1`;
    }
    if (browser === "chrome") {
      return `Mozilla/5.0 (iPhone; ${ios}) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/${version} Mobile/15E148 Safari/604.1`;
    }
    return `Mozilla/5.0 (iPhone; ${ios}) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/${version} Mobile/15E148 Safari/605.1.15`;
  }
  if (os === "android") {
    if (browser === "firefox") {
      return `Mozilla/5.0 (Android 14; Mobile; rv:${version}) Gecko/${version} Firefox/${version}`;
    }
    const suffix = browser === "edge" ? ` EdgA/${version}` : "";
    const token = browser === "edge" ? chromeToken(version) : version;
    return `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${token} Mobile Safari/537.36${suffix}`;
  }
  if (os === "macos") {
    if (browser === "safari") {
      return `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Safari/605.1.15`;
    }
    if (browser === "firefox") {
      return `Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:${version}) Gecko/20100101 Firefox/${version}`;
    }
    const suffix = browser === "edge" ? ` Edg/${version}` : "";
    const chrome = browser === "edge" ? chromeToken(version) : version;
    return `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome} Safari/537.36${suffix}`;
  }

  const token = WIN_TOKENS[os];
  if (!token) throw new Error("combo");
  if (browser === "firefox") {
    return `Mozilla/5.0 (${token}; rv:${version}) Gecko/20100101 Firefox/${version}`;
  }
  const suffix = browser === "edge" ? ` Edg/${version}` : "";
  const chrome = browser === "edge" ? chromeToken(version) : version;
  return `Mozilla/5.0 (${token}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome} Safari/537.36${suffix}`;
}

/** 随机挑选一个受支持的平台 / 浏览器 / 版本组合生成 UA。 */
export function randomUserAgent(rand: () => number = Math.random): UaRandomResult {
  const pick = <T,>(list: T[]): T => list[Math.min(list.length - 1, Math.floor(rand() * list.length))] ?? list[0]!;
  const os = pick(UA_OS_KEYS);
  const browser = pick(browsersForOs(os));
  const version = pick(UA_VERSIONS[browser]);
  return { os, browser, version, ua: buildUserAgent({ os, browser, version }) };
}
