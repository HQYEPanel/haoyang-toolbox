import { describe, expect, it } from "vitest";
import { parseOnThisDayFeed, pickEvenItems, plainEventText } from "./onthisday";

describe("onthisday", () => {
  it("cleans HTML tags and entities", () => {
    expect(plainEventText("<b>Hello</b> &amp; &lt;world&gt; &#39;x&#39; &#x4e2d;  a\n b")).toBe("Hello & <world> 'x' 中 a b");
    expect(plainEventText("&nbsp;A&nbsp; B")).toBe("A B");
  });

  it("picks an even spread of items", () => {
    expect(pickEvenItems([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5)).toEqual([1, 3, 6, 8, 10]);
    expect(pickEvenItems([1, 2], 5)).toEqual([1, 2]);
    expect(pickEvenItems([1, 2, 3], 1)).toEqual([1]);
    expect(pickEvenItems([1, 2, 3], 0)).toEqual([]);
  });

  it("maps wiki feed events sorted by year with page links", () => {
    const feed = {
      events: [
        { year: 2020, text: "C <i>event</i> &amp; more", pages: [{ titles: { normalized: "C page" }, content_urls: { desktop: { page: "https://zh.wikipedia.org/wiki/C" } } }] },
        { year: 1969, text: "A event", pages: [] },
        { text: "no year" },
        { year: 2000, text: "   " },
      ],
    };
    expect(parseOnThisDayFeed(feed)).toEqual([
      { year: 1969, text: "A event", title: "", url: "" },
      { year: 2020, text: "C event & more", title: "C page", url: "https://zh.wikipedia.org/wiki/C" },
    ]);
  });

  it("returns empty list for malformed payloads and truncates long text", () => {
    expect(parseOnThisDayFeed(null)).toEqual([]);
    expect(parseOnThisDayFeed({ events: "x" })).toEqual([]);
    const rows = parseOnThisDayFeed({ events: [{ year: 1, text: "a".repeat(400) }] });
    expect(rows[0]!.text).toHaveLength(280);
  });
});
