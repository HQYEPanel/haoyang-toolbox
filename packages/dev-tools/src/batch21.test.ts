import { describe, expect, it } from "vitest";
import { convertHtaccess } from "./htaccess";
import { normalizeWsUrl } from "./ws-url";
import { ANDROID_KEYCODES, lookupKeycode, searchKeycodes } from "./android-keycode";
import { formatPhp } from "./php-format";
import { HTTP_HEADERS, HTTP_METHODS, HTTP_PORTS, HTTP_STATUS } from "./http-ref";

describe("convertHtaccess", () => {
  it("converts rewrite rules, flags and basic directives", () => {
    const input = [
      "RewriteEngine On",
      "RewriteBase /",
      "RewriteRule ^old/(.*)$ /new/$1 [R=301,L]",
      "RewriteRule ^api/(.*)$ /index.php?q=$1 [L,QSA]",
      "RewriteRule ^private/ - [F]",
      "RewriteRule ^temp$ /x [R=302,NC]",
      "Redirect 301 /legacy /modern",
      "ErrorDocument 404 /404.html",
      "DirectoryIndex index.php index.html",
      "Options -Indexes",
      "AddDefaultCharset UTF-8",
    ].join("\n");
    const result = convertHtaccess(input);
    expect(result.output).toBe(
      [
        "rewrite ^/old/(.*)$ /new/$1 permanent;",
        "rewrite ^/api/(.*)$ /index.php?q=$1 last;",
        "return 403;",
        "rewrite (?i)^/temp$ /x redirect;",
        "rewrite ^/legacy$ /modern permanent;",
        "error_page 404 /404.html;",
        "index index.php index.html;",
        "autoindex off;",
        "charset utf-8;",
        "",
      ].join("\n"),
    );
    expect(result.converted).toBe(9);
    expect(result.warnings.map((item) => item.reason)).toContain("flag");
  });

  it("skips rules conditioned on RewriteCond and warns on unsupported directives", () => {
    const result = convertHtaccess(
      ["RewriteCond %{HTTPS} off", "RewriteRule ^(.*)$ https://example.com/$1 [R=301,L]", "Header set X-Test 1", "php_flag display_errors off"].join("\n"),
    );
    expect(result.output).toBe("");
    expect(result.warnings.map((item) => item.reason)).toEqual(["cond", "cond", "unsupported", "unsupported"]);
    expect(convertHtaccess("   \n# comment").output).toBe("");
  });
});

describe("normalizeWsUrl", () => {
  it("adds ws scheme and validates protocol", () => {
    expect(normalizeWsUrl("echo.example.com/chat")).toBe("ws://echo.example.com/chat");
    expect(normalizeWsUrl("wss://echo.example.com")).toBe("wss://echo.example.com/");
    expect(() => normalizeWsUrl("")).toThrow("empty");
    expect(() => normalizeWsUrl("https://example.com")).toThrow("protocol");
    expect(() => normalizeWsUrl("ws://")).toThrow("invalid");
  });
});

describe("android keycodes", () => {
  it("looks up and searches keycodes", () => {
    expect(ANDROID_KEYCODES.length).toBeGreaterThan(100);
    expect(lookupKeycode("home")).toMatchObject({ code: 3, name: "KEYCODE_HOME" });
    expect(lookupKeycode("KEYCODE_A")).toMatchObject({ code: 29 });
    expect(lookupKeycode("KEYCODE_Z")).toMatchObject({ code: 54 });
    expect(lookupKeycode("66")).toMatchObject({ name: "KEYCODE_ENTER" });
    expect(lookupKeycode("nope")).toBeNull();
    expect(searchKeycodes("volume").map((item) => item.name)).toEqual(["KEYCODE_VOLUME_UP", "KEYCODE_VOLUME_DOWN"]);
    expect(searchKeycodes("").length).toBe(ANDROID_KEYCODES.length);
  });
});

describe("formatPhp", () => {
  it("formats braces, indentation, spacing and keeps strings/comments", () => {
    const input =
      '<?php\nfunction add($a,$b){if($a>0){return $a+$b;}else{return 0;}}\n$s="a{b};c"; // note\nfor($i=0;$i<3;$i++){echo $s;}\n';
    const out = formatPhp(input);
    expect(out).toContain("<?php\nfunction add($a, $b) {\n  if ($a > 0) {\n    return $a + $b;\n  } else {\n    return 0;\n  }\n}");
    expect(out).toContain('$s = "a{b};c"; // note');
    expect(out).toContain("for ($i = 0; $i < 3; $i++) {\n  echo $s;\n}");
    expect(formatPhp("   ")).toBe("");
  });

  it("handles class methods, return types and block comments", () => {
    const input = "<?php class A{public function f():int{/* x */return 1;}}";
    const out = formatPhp(input);
    expect(out).toContain("class A {\n  public function f(): int {\n    /* x */\n    return 1;\n  }\n}");
  });
});

describe("http reference data", () => {
  it("contains common status codes, methods, headers and ports", () => {
    expect(HTTP_STATUS.length).toBeGreaterThan(40);
    expect(HTTP_STATUS.find((row) => row.code === 404)?.name).toBe("Not Found");
    expect(HTTP_METHODS.map((row) => row.method)).toContain("PATCH");
    expect(HTTP_HEADERS.find((row) => row.name === "Content-Type")?.example).toContain("application/json");
    expect(HTTP_PORTS.find((row) => row.port === 443)?.name).toBe("HTTPS");
    expect(HTTP_STATUS.every((row) => row.code >= 100 && row.code < 600 && row.zh && row.en)).toBe(true);
  });
});
