/**
 * .htaccess 常用指令 → Nginx 配置片段（纯函数，不做完整 Apache 语法解析）。
 * 支持 RewriteRule（基础 flags）、Redirect、ErrorDocument、DirectoryIndex、Options -Indexes、AddDefaultCharset；
 * RewriteCond、Header、AddType 等复杂或需要人工判断的指令会被跳过并给出警告。
 */

export type HtaccessReason = "cond" | "flag" | "manual" | "unsupported";

export interface HtaccessWarning {
  line: number;
  text: string;
  reason: HtaccessReason;
  /** 具体标记名或指令名，例如 R=301 之外的 flag、指令名 */
  detail: string;
}

export interface HtaccessResult {
  output: string;
  converted: number;
  warnings: HtaccessWarning[];
}

function toNginxPattern(pattern: string): string {
  let p = pattern.trim();
  if (p.startsWith("^")) {
    if (!p.startsWith("^/")) p = `^/${p.slice(1)}`;
  } else if (!p.startsWith("/")) {
    p = `^/${p}`;
  }
  return p;
}

function flagName(flag: string): string {
  return flag.split("=")[0]?.toUpperCase() ?? "";
}

export function convertHtaccess(input: string): HtaccessResult {
  const source = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const out: string[] = [];
  const warnings: HtaccessWarning[] = [];
  let converted = 0;
  let pendingCond = false;

  const warn = (line: number, text: string, reason: HtaccessReason, detail = ""): void => {
    warnings.push({ line, text: text.trim(), reason, detail });
  };

  source.split("\n").forEach((raw, index) => {
    const lineNo = index + 1;
    const text = raw.trim();
    if (!text || text.startsWith("#")) return;
    const space = text.search(/\s/);
    const directiveRaw = (space < 0 ? text : text.slice(0, space)).toLowerCase();
    const rest = space < 0 ? "" : text.slice(space).trim();

    if (directiveRaw === "rewriteengine" || directiveRaw === "rewritebase") return;
    if (directiveRaw === "rewritecond") {
      pendingCond = true;
      warn(lineNo, text, "cond");
      return;
    }
    const hadCond = pendingCond;
    pendingCond = false;

    if (directiveRaw === "rewriterule") {
      if (hadCond) {
        warn(lineNo, text, "cond");
        return;
      }
      const match = /^(\S+)\s+(\S+)(?:\s+\[([^\]]*)\])?/.exec(rest);
      if (!match) {
        warn(lineNo, text, "unsupported", directiveRaw);
        return;
      }
      const pattern = match[1] ?? "";
      const target = match[2] ?? "";
      const flags = (match[3] ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      let nc = false;
      let last = false;
      let redirect = "";
      let denyCode = 0;
      for (const flag of flags) {
        const name = flagName(flag);
        if (name === "L" || name === "END") last = true;
        else if (name === "NC") nc = true;
        else if (name === "F") denyCode = 403;
        else if (name === "G") denyCode = 410;
        else if (name === "R") {
          const codeText = flag.includes("=") ? flag.slice(flag.indexOf("=") + 1) : "";
          const code = codeText ? Number(codeText) : 302;
          redirect = code === 301 || code === 308 ? "permanent" : "redirect";
        } else {
          warn(lineNo, text, "flag", name);
        }
      }

      if (denyCode > 0) {
        out.push(`return ${denyCode};`);
        converted += 1;
        return;
      }
      if (target === "-") {
        warn(lineNo, text, "manual", directiveRaw);
        return;
      }
      const nginxFlags: string[] = [];
      if (redirect) nginxFlags.push(redirect);
      else if (last) nginxFlags.push("last");
      const nginxPattern = `${nc ? "(?i)" : ""}${toNginxPattern(pattern)}`;
      out.push(`rewrite ${nginxPattern} ${target}${nginxFlags.length ? ` ${nginxFlags.join(" ")}` : ""};`);
      converted += 1;
      return;
    }

    if (directiveRaw === "redirect") {
      const parts = rest.split(/\s+/).filter(Boolean);
      let status = 302;
      let cursor = 0;
      if (parts[0] && /^\d{3}$/.test(parts[0])) {
        status = Number(parts[0]);
        cursor = 1;
      }
      const from = parts[cursor];
      const to = parts[cursor + 1];
      if (!from || !to) {
        warn(lineNo, text, "unsupported", directiveRaw);
        return;
      }
      if (status === 410 || status === 404) {
        out.push(`return ${status};`);
        converted += 1;
        return;
      }
      if (status === 301 || status === 302 || status === 303 || status === 307 || status === 308) {
        const flag = status === 301 || status === 308 ? "permanent" : "redirect";
        out.push(`rewrite ^${from}$ ${to} ${flag};`);
        converted += 1;
        return;
      }
      warn(lineNo, text, "manual", directiveRaw);
      return;
    }

    if (directiveRaw === "errordocument") {
      const match = /^(\d{3})\s+(.+)$/.exec(rest);
      if (!match) {
        warn(lineNo, text, "unsupported", directiveRaw);
        return;
      }
      const target = (match[2] ?? "").trim();
      out.push(`error_page ${match[1]} ${target.startsWith("/") ? target : `"${target.replace(/"/g, "")}"`};`);
      converted += 1;
      return;
    }

    if (directiveRaw === "directoryindex") {
      const parts = rest.split(/\s+/).filter(Boolean);
      if (parts.length === 0) {
        warn(lineNo, text, "unsupported", directiveRaw);
        return;
      }
      out.push(`index ${parts.join(" ")};`);
      converted += 1;
      return;
    }

    if (directiveRaw === "adddefaultcharset") {
      const value = rest.trim();
      if (!value) {
        warn(lineNo, text, "unsupported", directiveRaw);
        return;
      }
      out.push(value.toLowerCase() === "off" ? "charset off;" : `charset ${value.toLowerCase()};`);
      converted += 1;
      return;
    }

    if (directiveRaw === "options") {
      const parts = rest.split(/\s+/).map((item) => item.trim());
      let handled = false;
      if (parts.includes("-Indexes")) {
        out.push("autoindex off;");
        handled = true;
      } else if (parts.includes("+Indexes")) {
        out.push("autoindex on;");
        handled = true;
      }
      if (handled) converted += 1;
      return;
    }

    warn(lineNo, text, "unsupported", directiveRaw);
  });

  return {
    output: out.length > 0 ? `${out.join("\n")}\n` : "",
    converted,
    warnings,
  };
}
