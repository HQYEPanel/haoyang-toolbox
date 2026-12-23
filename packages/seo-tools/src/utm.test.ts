import { describe, expect, it } from "vitest";
import { buildUtm } from "./index";

describe("buildUtm UTM 推广链接", () => {
  it("adds utm parameters and keeps existing non-tracking params", () => {
    expect(
      buildUtm("https://example.com/page?a=1", {
        source: "wechat",
        medium: "social",
        campaign: "spring",
        term: "",
        content: "",
      }),
    ).toBe("https://example.com/page?a=1&utm_source=wechat&utm_medium=social&utm_campaign=spring");
    expect(
      buildUtm("example.com/page", { source: "edm", medium: "email", campaign: "launch", term: "x", content: "head" }),
    ).toBe(
      "https://example.com/page?utm_source=edm&utm_medium=email&utm_campaign=launch&utm_term=x&utm_content=head",
    );
  });

  it("updates or removes existing utm keys and keeps the hash", () => {
    expect(
      buildUtm("https://example.com/?utm_source=old&utm_term=x&a=1", {
        source: "new",
        medium: "",
        campaign: "",
        term: "",
        content: "banner",
      }),
    ).toBe("https://example.com/?utm_source=new&a=1&utm_content=banner");
    expect(buildUtm("https://example.com/#top", { source: "s", medium: "", campaign: "", term: "", content: "" })).toBe(
      "https://example.com/?utm_source=s#top",
    );
    expect(
      buildUtm("https://example.com/", { source: "s", medium: "", campaign: "spring sale", term: "", content: "" }),
    ).toBe("https://example.com/?utm_source=s&utm_campaign=spring+sale");
  });

  it("rejects empty or malformed URLs", () => {
    expect(() => buildUtm("  ", { source: "s", medium: "", campaign: "", term: "", content: "" })).toThrow("empty");
    expect(() => buildUtm("http://[bad", { source: "s", medium: "", campaign: "", term: "", content: "" })).toThrow();
  });
});
