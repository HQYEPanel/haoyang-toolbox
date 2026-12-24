import { describe, expect, it } from "vitest";
import {
  buildRobotsTxt,
  normalizeRobotsPath,
  normalizeUserAgent,
  parsePathList,
  parseSitemapList,
  robotsPreset,
} from "./index";

describe("robots.txt generator", () => {
  it("normalizes paths, user agents and lists", () => {
    expect(normalizeRobotsPath("admin/")).toBe("/admin/");
    expect(normalizeRobotsPath(" /a/b ")).toBe("/a/b");
    expect(normalizeRobotsPath("   ")).toBe("");
    expect(parsePathList("# 注释\nadmin\n/private/\n\nadmin\n*?s=$\n# x")).toEqual(["/admin", "/private/", "/*?s=$"]);
    expect(parseSitemapList("https://example.com/sitemap.xml\n\n# c\nhttps://example.com/sitemap.xml\nhttps://example.com/news.xml")).toEqual([
      "https://example.com/sitemap.xml",
      "https://example.com/news.xml",
    ]);
    expect(normalizeUserAgent("  Google bot ")).toBe("Googlebot");
    expect(normalizeUserAgent("  ")).toBe("*");
  });

  it("builds presets and custom groups", () => {
    expect(buildRobotsTxt(robotsPreset("allow-all"))).toBe("User-agent: *\nAllow: /\n");
    expect(buildRobotsTxt(robotsPreset("block-all"))).toBe("User-agent: *\nDisallow: /\n");
    const wp = buildRobotsTxt(robotsPreset("wordpress"));
    expect(wp).toContain("User-agent: *");
    expect(wp).toContain("Allow: /wp-admin/admin-ajax.php");
    expect(wp).toContain("Disallow: /wp-admin/");
    expect(wp).toContain("Disallow: /wp-login.php");
    expect(wp).toContain("Disallow: /xmlrpc.php");

    const custom = buildRobotsTxt({
      groups: [
        { userAgent: " Googlebot ", allow: ["/public"], disallow: ["private", "/tmp/"], crawlDelay: 5.8 },
        { userAgent: "", allow: [], disallow: ["/"], crawlDelay: 0 },
      ],
      sitemaps: ["https://example.com/sitemap.xml", " ", "https://example.com/news.xml"],
    });
    expect(custom).toBe(
      [
        "User-agent: Googlebot",
        "Allow: /public",
        "Disallow: /private",
        "Disallow: /tmp/",
        "Crawl-delay: 5",
        "",
        "User-agent: *",
        "Disallow: /",
        "",
        "Sitemap: https://example.com/sitemap.xml",
        "Sitemap: https://example.com/news.xml",
        "",
      ].join("\n"),
    );
    // 空配置回退为允许全部
    expect(buildRobotsTxt({ groups: [], sitemaps: [] })).toBe("User-agent: *\nAllow: /\n");
    expect(buildRobotsTxt({ groups: [], sitemaps: ["https://example.com/sitemap.xml"] })).toBe(
      "Sitemap: https://example.com/sitemap.xml\n",
    );
  });
});
