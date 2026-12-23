import { describe, expect, it } from "vitest";
import {
  classifyProbe,
  formatProbeMs,
  normalizeUrlList,
  probeRowsToCsv,
  statusLabelKey,
  summarizeProbes,
  type ProbeRow,
  type StatusClass,
} from "./url-status";

function row(patch: Partial<ProbeRow>): ProbeRow {
  return { url: "https://example.test/", kind: "cors", status: 200, statusText: "OK", finalUrl: "", type: "", ms: 100, error: "", ...patch };
}

describe("normalizeUrlList", () => {
  it("adds https, dedupes normalized URLs and counts invalid lines", () => {
    const out = normalizeUrlList(
      [
        "# 注释",
        "",
        "example.com",
        "https://example.com",
        "example.com:8080/path",
        "http://a.test/x?y=1",
        "ftp://files.test/a",
        "javascript:alert(1)",
        "not a url",
      ].join("\n")
    );
    expect(out.urls).toEqual([
      "https://example.com/",
      "https://example.com:8080/path",
      "http://a.test/x?y=1",
    ]);
    expect(out.invalid).toBe(3);
    expect(out.duplicate).toBe(1);
  });

  it("handles empty input and crlf / BOM", () => {
    expect(normalizeUrlList("")).toEqual({ urls: [], invalid: 0, duplicate: 0 });
    expect(normalizeUrlList("\uFEFF  \r\n\r\n")).toEqual({ urls: [], invalid: 0, duplicate: 0 });
    expect(normalizeUrlList("HTTP://A.TEST:80/x").urls).toEqual(["http://a.test/x"]);
  });
});

describe("classifyProbe", () => {
  it("maps every status family and probe kind", () => {
    expect(classifyProbe({ kind: "cors", status: 200 })).toBe("ok");
    expect(classifyProbe({ kind: "cors", status: 204 })).toBe("ok");
    expect(classifyProbe({ kind: "cors", status: 301 })).toBe("redirect");
    expect(classifyProbe({ kind: "cors", status: 404 })).toBe("client");
    expect(classifyProbe({ kind: "cors", status: 503 })).toBe("server");
    expect(classifyProbe({ kind: "cors", status: 0 })).toBe("failed");
    expect(classifyProbe({ kind: "opaque", status: 0 })).toBe("blocked");
    expect(classifyProbe({ kind: "failed", status: 0 })).toBe("failed");
    expect(classifyProbe({ kind: "timeout", status: 0 })).toBe("timeout");
    expect(classifyProbe({ kind: "aborted", status: 0 })).toBe("aborted");
    expect(classifyProbe({ kind: "pending", status: 0 })).toBe("pending");
  });

  it("maps each class to a distinct i18n key", () => {
    const classes: StatusClass[] = ["pending", "ok", "redirect", "client", "server", "blocked", "failed", "timeout", "aborted"];
    const keys = classes.map(statusLabelKey);
    expect(new Set(keys).size).toBe(classes.length);
    expect(statusLabelKey("blocked")).toBe("clsBlocked");
  });
});

describe("summaries and csv", () => {
  const rows: ProbeRow[] = [
    row({ url: "https://a.test/", status: 200, ms: 120 }),
    row({ url: "https://a.test/404", status: 404, statusText: "Not Found", ms: 80 }),
    row({ url: "https://b.test/", kind: "opaque", status: 0, ms: 240 }),
    row({ url: "https://c.test/", kind: "failed", status: 0, ms: 5000, error: "无法访问" }),
    row({ url: "https://d.test/", kind: "timeout", status: 0, ms: 10000 }),
    row({ url: "https://e.test/", kind: "pending", status: 0, ms: 0 }),
  ];

  it("summarizes by class", () => {
    expect(summarizeProbes(rows)).toEqual({
      total: 6,
      ok: 1,
      redirect: 0,
      client: 1,
      server: 0,
      blocked: 1,
      failed: 1,
      timeout: 1,
      aborted: 0,
      pending: 1,
    });
    expect(summarizeProbes([]).total).toBe(0);
  });

  it("formats durations", () => {
    expect(formatProbeMs(0)).toBe("0 ms");
    expect(formatProbeMs(999)).toBe("999 ms");
    expect(formatProbeMs(1000)).toBe("1.00 s");
    expect(formatProbeMs(1240)).toBe("1.24 s");
    expect(formatProbeMs(-5)).toBe("0 ms");
  });

  it("exports csv with headers and escaped cells", () => {
    const classes = Object.fromEntries(
      (["pending", "ok", "redirect", "client", "server", "blocked", "failed", "timeout", "aborted"] as StatusClass[]).map((c) => [c, c])
    ) as Record<StatusClass, string>;
    const csv = probeRowsToCsv(
      [
        row({ url: 'https://a.test/?q="x",y', status: 200, ms: 120, finalUrl: "https://a.test/", type: "text/html" }),
        row({ url: "https://e.test/", kind: "pending", status: 0, ms: 0 }),
      ],
      { header: ["index", "url", "class", "status", "ms", "final", "type", "note"], classes }
    );
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe("index,url,class,status,ms,final,type,note");
    expect(lines[1]).toBe('1,"https://a.test/?q=""x"",y",ok,200,120,https://a.test/,text/html,');
    expect(lines[2]).toBe("2,https://e.test/,pending,,,,,");
  });
});
