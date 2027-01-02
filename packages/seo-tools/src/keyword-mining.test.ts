import { describe, expect, it } from "vitest";
import {
  KEYWORD_MINING_DEFAULT_DEPTH,
  KEYWORD_MINING_DEFAULT_LIMIT,
  KEYWORD_MINING_DEFAULT_MAX_LENGTH,
  KEYWORD_MINING_MAX_CONCURRENCY,
  KEYWORD_MINING_MAX_DEPTH,
  KEYWORD_MINING_MAX_LENGTH,
  KEYWORD_MINING_MAX_LIMIT,
  KEYWORD_MINING_MAX_SOURCE_FAILURES,
  KEYWORD_SOURCE_IDS,
  acceptKeyword,
  applyKeywordTemplate,
  buildKeywordExportFiles,
  buildKeywordSourceUrl,
  charsetFromContentType,
  decodeSuggestBytes,
  expandKeywordsWithTemplates,
  isKeywordSourceAvailable,
  keywordSourceHeaders,
  keywordsToText,
  parseBaiduSuggest,
  parseBingSuggest,
  parseGoogleSuggest,
  parseKeywordSuggestions,
  parseKeywordTemplates,
  parseSogouSuggest,
  parseSo360Suggest,
  parseToutiaoSuggest,
  parseWordList,
  resolveKeywordFilePrefix,
  runKeywordMining,
  sanitizeKeywordFilePrefix,
  splitKeywordSeeds,
  templateHasPlaceholder,
  validateKeywordMiningSetup,
  validateLocalExpandSetup,
  type KeywordMiningOptions,
  type KeywordMiningSetup,
  type MiningRow,
  type SuggestFetcher,
} from "./keyword-mining";

const BAIDU_PC_SAMPLE = String.raw`cb_1({q:"古人",p:false,s:["古人新年祝福语","古人谈读书","古人跨年贺词","古人谈读书翻译"]});`;
const BAIDU_MOBILE_SAMPLE = String.raw`window.baidu.sug({"q":"古人","p":false,"s":["古人新年祝福语","古人谈读书"],"g":[{"q":"古人新年祝福语"}]});`;
const SOGOU_SAMPLE = String.raw`window.sogou.sug(["古人",["古人谈读书","古人画像","古人所说的五果指的是什么"],["0;15;0;0","1;27;0;0","2;3;0;0"],["","",""],["0"],"","suglabId_1",{"SessionId":"x"}],-1)`;
const SO360_PC_SAMPLE = String.raw`suggest_so({"errorcode":0,"ext":"nlpv=test_404","query":"古人","result":[{"face":"","isask":"0","word":"古人谈读书"},{"face":"","isask":"0","word":"古人云"}]})`;
const SO360_MOBILE_SAMPLE = String.raw`{"filter":"0","nlpv":"base_zzzc_2","query":"古人","result":[{"murl":"https://m.so.com/s?q=1","type":"sug","word":"古人图片"},{"murl":"https://m.so.com/s?q=2","type":"sug","word":"古人谈读书"}]}`;
const TOUTIAO_SAMPLE = String.raw`{"data":[{"info":{"wordid":"1"},"keyword":"古人谈读书"},{"info":{"wordid":"2"},"keyword":"古人智慧"}],"message":"success"}`;
const BING_SAMPLE = `<ul class="sa_drw" id="sa_ul"><li class="sa_sg" role="option" id="sa_5004" url="/search?q=x" query="古人云" stype="MT"><div class="sa_tm"><span class="sa_tm_text">古人<strong>云</strong></span></div></li><li class="sa_sg" query="古人 &amp; 历史"><span class="sa_tm_text">古人 &amp; 历史</span></li></ul>`;
const GOOGLE_SAMPLE = `<?xml version="1.0"?><toplevel><CompleteSuggestion><suggestion data="古人谈读书"/></CompleteSuggestion><CompleteSuggestion><suggestion data="古人 &amp; 诗词"/></CompleteSuggestion></toplevel>`;

const wordsOf = (rows: MiningRow[]): string[] => rows.map((row) => row.keyword);

describe("联想响应解析", () => {
  it("解析百度 PC / 百度移动（未加引号键 + 标准 JSON）", () => {
    expect(parseBaiduSuggest(BAIDU_PC_SAMPLE)).toEqual(["古人新年祝福语", "古人谈读书", "古人跨年贺词", "古人谈读书翻译"]);
    expect(parseBaiduSuggest(BAIDU_MOBILE_SAMPLE)).toEqual(["古人新年祝福语", "古人谈读书"]);
    expect(parseKeywordSuggestions("baidu-pc", BAIDU_PC_SAMPLE)).toEqual(parseBaiduSuggest(BAIDU_PC_SAMPLE));
    expect(parseKeywordSuggestions("baidu-mobile", BAIDU_MOBILE_SAMPLE)).toEqual(["古人新年祝福语", "古人谈读书"]);
  });

  it("解析搜狗 PC 数组与 360 PC / 移动 JSON", () => {
    expect(parseSogouSuggest(SOGOU_SAMPLE)).toEqual(["古人谈读书", "古人画像", "古人所说的五果指的是什么"]);
    expect(parseSo360Suggest(SO360_PC_SAMPLE)).toEqual(["古人谈读书", "古人云"]);
    expect(parseSo360Suggest(SO360_MOBILE_SAMPLE)).toEqual(["古人图片", "古人谈读书"]);
    expect(parseKeywordSuggestions("sogou-pc", SOGOU_SAMPLE)).toHaveLength(3);
    expect(parseKeywordSuggestions("so360-pc", SO360_PC_SAMPLE)).toEqual(["古人谈读书", "古人云"]);
    expect(parseKeywordSuggestions("so360-mobile", SO360_MOBILE_SAMPLE)).toEqual(["古人图片", "古人谈读书"]);
  });

  it("解析头条 JSON、必应 HTML 与谷歌 XML", () => {
    expect(parseToutiaoSuggest(TOUTIAO_SAMPLE)).toEqual(["古人谈读书", "古人智慧"]);
    expect(parseBingSuggest(BING_SAMPLE)).toEqual(["古人云", "古人 & 历史"]);
    expect(parseGoogleSuggest(GOOGLE_SAMPLE)).toEqual(["古人谈读书", "古人 & 诗词"]);
    expect(parseKeywordSuggestions("toutiao", TOUTIAO_SAMPLE)).toEqual(["古人谈读书", "古人智慧"]);
    expect(parseKeywordSuggestions("bing", BING_SAMPLE)).toEqual(["古人云", "古人 & 历史"]);
    expect(parseKeywordSuggestions("google", GOOGLE_SAMPLE)).toEqual(["古人谈读书", "古人 & 诗词"]);
  });

  it("格式异常时容错：返回空数组或退化为字段提取", () => {
    for (const source of KEYWORD_SOURCE_IDS) {
      expect(parseKeywordSuggestions(source, "")).toEqual([]);
      expect(parseKeywordSuggestions(source, "not a valid response at all")).toEqual([]);
    }
    expect(parseBaiduSuggest(`cb({s:["甲","乙","甲"]});`)).toEqual(["甲", "乙"]);
    expect(parseSo360Suggest(`{"result":[{"word":"甲"},{"word":"乙"`)).toEqual(["甲", "乙"]);
    expect(parseToutiaoSuggest(`{"data":[{"keyword":"甲"},{"keyword":"乙"`)).toEqual(["甲", "乙"]);
    expect(parseBingSuggest(`<li class="sa_sg"><span class="sa_tm_text">古<strong>人</strong>云</span></li>`)).toEqual(["古人云"]);
    expect(parseSo360Suggest(`{"result":[]}`)).toEqual([]);
  });

  it("转义字符与大小写去重", () => {
    expect(parseBaiduSuggest(String.raw`cb({s:["a\"b","A\"B","  x  y "]})`)).toEqual([`a"b`, "x y"]);
  });
});

describe("请求地址、请求头与响应解码", () => {
  it("按来源拼接地址并编码关键词", () => {
    expect(buildKeywordSourceUrl("baidu-pc", "古 人", { callback: "cb_1" })).toBe(
      "https://sp0.baidu.com/5a1Fazu8AA54nxGko9WTAnF6hhy/su?wd=%E5%8F%A4%20%E4%BA%BA&cb=cb_1"
    );
    expect(buildKeywordSourceUrl("baidu-mobile", "古人")).toBe("https://m.baidu.com/su?pre=1&p=3&ie=utf-8&json=1&wd=%E5%8F%A4%E4%BA%BA");
    expect(buildKeywordSourceUrl("sogou-pc", "古人")).toContain("key=%E5%8F%A4%E4%BA%BA&type=pc");
    expect(buildKeywordSourceUrl("so360-pc", "古人", { callback: "cb_2" })).toContain("callback=cb_2");
    expect(buildKeywordSourceUrl("so360-mobile", "古人", { now: 123 })).toContain("word=%E5%8F%A4%E4%BA%BA&t=123");
    expect(buildKeywordSourceUrl("toutiao", "古人")).toContain("keyword=%E5%8F%A4%E4%BA%BA");
    expect(buildKeywordSourceUrl("bing", "古人")).toContain("qry=%E5%8F%A4%E4%BA%BA");
    expect(buildKeywordSourceUrl("google", "古人")).toContain("q=%E5%8F%A4%E4%BA%BA");
  });

  it("移动来源使用移动 UA，360 与必应带 Referer", () => {
    expect(keywordSourceHeaders("toutiao")["User-Agent"]).toContain("Android");
    expect(keywordSourceHeaders("so360-mobile")["User-Agent"]).toContain("Android");
    expect(keywordSourceHeaders("baidu-pc")["User-Agent"]).toContain("Windows");
    expect(keywordSourceHeaders("so360-pc").Referer).toBe("https://www.so.com/");
    expect(keywordSourceHeaders("bing").Referer).toBe("https://cn.bing.com/");
    expect(keywordSourceHeaders("google").Referer).toBeUndefined();
  });

  it("网页端仅 4 个脚本回调来源可用", () => {
    expect(KEYWORD_SOURCE_IDS.filter((id) => isKeywordSourceAvailable(id, false))).toEqual(["baidu-pc", "baidu-mobile", "sogou-pc", "so360-pc"]);
    expect(KEYWORD_SOURCE_IDS.every((id) => isKeywordSourceAvailable(id, true))).toBe(true);
  });

  it("按 Content-Type 判断字符集并解码 GB18030 / UTF-8", () => {
    expect(charsetFromContentType("text/javascript; charset=gbk")).toBe("gb18030");
    expect(charsetFromContentType("application/javascript; charset=GB2312")).toBe("gb18030");
    expect(charsetFromContentType("application/json; charset=utf-8")).toBe("utf-8");
    expect(charsetFromContentType("")).toBe("utf-8");
    expect(decodeSuggestBytes(new Uint8Array([0xb9, 0xc5, 0xc8, 0xcb]), "text/javascript; charset=gbk")).toBe("古人");
    expect(decodeSuggestBytes(new TextEncoder().encode("古人"), "application/json")).toBe("古人");
    expect(decodeSuggestBytes(new TextEncoder().encode("古人"), "text/plain; charset=no-such-charset")).toBe("古人");
  });
});

describe("关键词归一化与过滤", () => {
  it("parseWordList 支持多种分隔符并忽略大小写去重", () => {
    expect(parseWordList("词1|词2，词3、词4;词5；词6\n词7\r\nWord word")).toEqual(["词1", "词2", "词3", "词4", "词5", "词6", "词7", "Word word"]);
    expect(parseWordList("  , ,|  ")).toEqual([]);
    expect(splitKeywordSeeds(" 古人 \n\n古人\n茶叶，茶具")).toEqual(["古人", "茶叶", "茶具"]);
  });

  it("acceptKeyword：长度、屏蔽词、包含词", () => {
    expect(acceptKeyword("  ", {})).toBe(false);
    expect(acceptKeyword("一二三四五", { maxLength: 5 })).toBe(true);
    expect(acceptKeyword("一二三四五六", { maxLength: 5 })).toBe(false);
    expect(acceptKeyword("古人图片", { blockWords: ["图片"] })).toBe(false);
    expect(acceptKeyword("SEO 教程", { blockWords: ["seo"] })).toBe(false);
    expect(acceptKeyword("古人读书", { requireWords: ["书", "诗"] })).toBe(true);
    expect(acceptKeyword("古人画像", { requireWords: ["书", "诗"] })).toBe(false);
    expect(acceptKeyword("古人画像", { requireWords: [] })).toBe(true);
    expect(acceptKeyword("字".repeat(KEYWORD_MINING_DEFAULT_MAX_LENGTH), {})).toBe(true);
    expect(acceptKeyword("字".repeat(KEYWORD_MINING_DEFAULT_MAX_LENGTH + 1), {})).toBe(false);
  });
});

describe("本地模板扩展", () => {
  const rawTemplates = ["{词}是什么", "{kw}多少钱", "没有占位符的一行", "{词}图片", "{词}是什么", "  {词}  "];

  it("模板解析与占位符替换", () => {
    expect(parseKeywordTemplates("\n {词}是什么 \n\n{词}是什么\n{词}多少钱\n")).toEqual(["{词}是什么", "{词}多少钱"]);
    expect(templateHasPlaceholder("{KW} 大全")).toBe(true);
    expect(templateHasPlaceholder("没有占位符")).toBe(false);
    expect(applyKeywordTemplate("  {词}  和  {kw}  ", "古人")).toBe("古人 和 古人");
  });

  it("种子 × 模板展开、去重、过滤与跳过计数", () => {
    const templates = parseKeywordTemplates(rawTemplates.join("\n"));
    const result = expandKeywordsWithTemplates(["古人", " 古人 ", "茶叶"], templates, { blockWords: ["图片"], maxLength: 20, limit: 100 });
    expect(wordsOf(result.rows)).toEqual(["古人", "茶叶", "古人是什么", "古人多少钱", "茶叶是什么", "茶叶多少钱"]);
    expect(result.rows.map((row) => row.origin)).toEqual(["seed", "seed", "template", "template", "template", "template"]);
    expect(result.rows.slice(2).every((row) => row.depth === 1)).toBe(true);
    expect(result.skippedTemplates).toBe(1);
    expect(result.truncated).toBe(false);
  });

  it("达到数量上限后截断并标记 truncated", () => {
    const templates = ["{词}是什么", "{词}多少钱", "{词}图片"];
    const result = expandKeywordsWithTemplates(["古人", "茶叶"], templates, { limit: 4 });
    expect(wordsOf(result.rows)).toEqual(["古人", "茶叶", "古人是什么", "古人多少钱"]);
    expect(result.truncated).toBe(true);
    const full = expandKeywordsWithTemplates(["古人", "茶叶"], templates, { limit: 8 });
    expect(full.rows).toHaveLength(8);
    expect(full.truncated).toBe(false);
  });

  it("包含词、最大长度与大小写去重", () => {
    const result = expandKeywordsWithTemplates(["SEO", "seo"], ["{词}教程", "{词}教程大全"], { requireWords: ["教程"], maxLength: 6 });
    expect(wordsOf(result.rows)).toEqual(["SEO", "SEO教程"]);
  });
});

describe("参数校验", () => {
  const valid: KeywordMiningSetup = {
    seeds: ["古人"],
    sources: ["baidu-pc"],
    limit: KEYWORD_MINING_DEFAULT_LIMIT,
    maxLength: KEYWORD_MINING_DEFAULT_MAX_LENGTH,
    depth: KEYWORD_MINING_DEFAULT_DEPTH,
    concurrency: 2,
    intervalMs: 200,
  };

  it("合法配置返回 null，各项越界返回对应字段", () => {
    expect(validateKeywordMiningSetup(valid)).toBeNull();
    expect(validateKeywordMiningSetup({ ...valid, seeds: [] })).toBe("seeds");
    expect(validateKeywordMiningSetup({ ...valid, sources: [] })).toBe("sources");
    expect(validateKeywordMiningSetup({ ...valid, limit: 0 })).toBe("limit");
    expect(validateKeywordMiningSetup({ ...valid, limit: KEYWORD_MINING_MAX_LIMIT + 1 })).toBe("limit");
    expect(validateKeywordMiningSetup({ ...valid, limit: Number.NaN })).toBe("limit");
    expect(validateKeywordMiningSetup({ ...valid, maxLength: 0 })).toBe("maxLength");
    expect(validateKeywordMiningSetup({ ...valid, maxLength: KEYWORD_MINING_MAX_LENGTH + 1 })).toBe("maxLength");
    expect(validateKeywordMiningSetup({ ...valid, depth: 0 })).toBe("depth");
    expect(validateKeywordMiningSetup({ ...valid, depth: KEYWORD_MINING_MAX_DEPTH + 1 })).toBe("depth");
    expect(validateKeywordMiningSetup({ ...valid, concurrency: 0 })).toBe("concurrency");
    expect(validateKeywordMiningSetup({ ...valid, concurrency: KEYWORD_MINING_MAX_CONCURRENCY + 1 })).toBe("concurrency");
    expect(validateKeywordMiningSetup({ ...valid, intervalMs: -1 })).toBe("intervalMs");
    expect(validateKeywordMiningSetup({ ...valid, intervalMs: 1.5 })).toBe("intervalMs");
  });

  it("本地扩展配置校验", () => {
    const base = { seeds: ["古人"], templates: ["{词}是什么"], limit: 100, maxLength: 20 };
    expect(validateLocalExpandSetup(base)).toBeNull();
    expect(validateLocalExpandSetup({ ...base, seeds: [] })).toBe("seeds");
    expect(validateLocalExpandSetup({ ...base, templates: ["无占位符", "  "] })).toBe("templates");
    expect(validateLocalExpandSetup({ ...base, templates: [] })).toBe("templates");
    expect(validateLocalExpandSetup({ ...base, limit: 0 })).toBe("limit");
    expect(validateLocalExpandSetup({ ...base, maxLength: 0 })).toBe("maxLength");
  });
});

describe("在线挖掘调度 runKeywordMining", () => {
  const makeOptions = (over: Partial<KeywordMiningOptions> = {}): KeywordMiningOptions => ({
    seeds: ["a"],
    sources: ["baidu-pc"],
    limit: 100,
    depth: 2,
    concurrency: 1,
    intervalMs: 0,
    ...over,
  });
  const suffixFetcher = (log?: string[]): SuggestFetcher => async (source, keyword) => {
    log?.push(`${source}:${keyword}`);
    return [`${keyword}1`, `${keyword}2`];
  };

  it("广度优先扩展两层：深度、来源与统计正确", async () => {
    const log: string[] = [];
    const result = await runKeywordMining(makeOptions(), suffixFetcher(log));
    expect(wordsOf(result.rows)).toEqual(["a", "a1", "a2", "a11", "a12", "a21", "a22"]);
    expect(result.rows.map((row) => row.depth)).toEqual([0, 1, 1, 2, 2, 2, 2]);
    expect(result.rows[0]).toEqual({ keyword: "a", origin: "seed", depth: 0 });
    expect(result.rows[1]).toEqual({ keyword: "a1", origin: "baidu-pc", depth: 1 });
    expect(log).toEqual(["baidu-pc:a", "baidu-pc:a1", "baidu-pc:a2"]);
    expect(result.stats).toMatchObject({ requests: 3, failed: 0, candidates: 6, accepted: 7, skipped: 0, stopped: false, found: 7 });
    expect(result.stats.suspendedSources).toEqual([]);
  });

  it("多来源共享全局去重，来源记为首次发现的来源", async () => {
    const fetcher: SuggestFetcher = async (source, keyword) => (source === "baidu-pc" ? [`${keyword}1`, `${keyword}2`] : [`${keyword}2`, `${keyword}3`]);
    const result = await runKeywordMining(makeOptions({ sources: ["baidu-pc", "sogou-pc"], depth: 1 }), fetcher);
    expect(wordsOf(result.rows)).toEqual(["a", "a1", "a2", "a3"]);
    expect(result.rows.find((row) => row.keyword === "a3")?.origin).toBe("sogou-pc");
    expect(result.stats).toMatchObject({ requests: 2, candidates: 4, accepted: 4, skipped: 1 });
  });

  it("达到数量上限立即停止，不再发起多余请求", async () => {
    const log: string[] = [];
    const result = await runKeywordMining(makeOptions({ limit: 4, depth: 3 }), suffixFetcher(log));
    expect(wordsOf(result.rows)).toEqual(["a", "a1", "a2", "a11"]);
    expect(log).toEqual(["baidu-pc:a", "baidu-pc:a1"]);
    expect(result.stats).toMatchObject({ requests: 2, found: 4, stopped: false });
  });

  it("种子词计入数量上限与去重", async () => {
    const log: string[] = [];
    const result = await runKeywordMining(makeOptions({ seeds: ["a", " b ", "A", "c", ""], limit: 2 }), suffixFetcher(log));
    expect(wordsOf(result.rows)).toEqual(["a", "b"]);
    expect(log).toEqual([]);
    expect(result.stats).toMatchObject({ requests: 0, found: 2 });
  });

  it("屏蔽词、包含词与最大长度只作用于联想结果", async () => {
    const fetcher: SuggestFetcher = async () => ["abcx", "abcy", "abcd", "x"];
    const result = await runKeywordMining(
      makeOptions({ seeds: ["abc"], depth: 1, filter: { blockWords: ["y"], requireWords: ["bc"], maxLength: 3 } }),
      fetcher
    );
    expect(wordsOf(result.rows)).toEqual(["abc"]);
    expect(result.stats).toMatchObject({ requests: 1, candidates: 4, accepted: 1, skipped: 4 });
  });

  it("同一来源连续失败 3 次后暂停，其余来源继续", async () => {
    const fetcher: SuggestFetcher = async (source, keyword) => {
      if (source === "baidu-mobile") throw new Error("boom");
      return [`${keyword}1`, `${keyword}2`];
    };
    const result = await runKeywordMining(makeOptions({ sources: ["baidu-pc", "baidu-mobile"], depth: 3, concurrency: 1 }), fetcher);
    expect(result.stats.failed).toBe(KEYWORD_MINING_MAX_SOURCE_FAILURES);
    expect(result.stats.suspendedSources).toEqual(["baidu-mobile"]);
    expect(result.rows.every((row) => row.origin !== "baidu-mobile")).toBe(true);
    expect(result.rows).toHaveLength(15);
    expect(result.stats.requests).toBe(10);
    expect(result.stats.stopped).toBe(false);
  });

  it("中止信号：保留已得结果、不计失败、标记 stopped", async () => {
    const controller = new AbortController();
    const fetcher: SuggestFetcher = async (source, keyword, signal) => {
      if (keyword === "a") return ["a1", "a2"];
      return await new Promise<string[]>((_, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    };
    const result = await runKeywordMining(makeOptions({ depth: 3 }), fetcher, {
      signal: controller.signal,
      onRow: (row) => {
        if (row.keyword === "a1") controller.abort();
      },
    });
    expect(wordsOf(result.rows)).toEqual(["a", "a1"]);
    expect(result.stats).toMatchObject({ requests: 1, failed: 0, stopped: true, found: 2 });
  });

  it("并发数不超过设定值", async () => {
    let active = 0;
    let maxActive = 0;
    const fetcher: SuggestFetcher = async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return [];
    };
    const result = await runKeywordMining(
      makeOptions({ sources: ["baidu-pc", "baidu-mobile", "sogou-pc", "so360-pc"], depth: 1, concurrency: 2 }),
      fetcher
    );
    expect(maxActive).toBe(2);
    expect(result.stats.requests).toBe(4);
    expect(wordsOf(result.rows)).toEqual(["a"]);
  });

  it("通知回调与无来源 / 无种子边界", async () => {
    const seenRows: string[] = [];
    const progress: number[] = [];
    const withHooks = await runKeywordMining(makeOptions({ depth: 1 }), suffixFetcher(), {
      onRow: (row) => seenRows.push(row.keyword),
      onProgress: (stats) => progress.push(stats.found),
    });
    expect(seenRows).toEqual(wordsOf(withHooks.rows));
    expect(progress.at(-1)).toBe(3);

    const noSource = await runKeywordMining(makeOptions({ sources: [] }), suffixFetcher());
    expect(wordsOf(noSource.rows)).toEqual(["a"]);
    expect(noSource.stats.requests).toBe(0);

    const noSeed = await runKeywordMining(makeOptions({ seeds: [] }), suffixFetcher());
    expect(noSeed.rows).toEqual([]);
    expect(noSeed.stats.found).toBe(0);
  });

  it("建议词大小写与原词重复时跳过", async () => {
    const fetcher: SuggestFetcher = async () => ["A", "a1", "A1", "a2"];
    const result = await runKeywordMining(makeOptions({ depth: 1 }), fetcher);
    expect(wordsOf(result.rows)).toEqual(["a", "a1", "a2"]);
    expect(result.stats).toMatchObject({ candidates: 4, accepted: 3, skipped: 2 });
  });
});

describe("导出文件名与分卷", () => {
  it("清理与解析文件名前缀", () => {
    expect(sanitizeKeywordFilePrefix("  a/b:c?  ")).toBe("a_b_c_");
    expect(sanitizeKeywordFilePrefix("...")).toBe("");
    expect(sanitizeKeywordFilePrefix(`${"x".repeat(50)}`)).toHaveLength(40);
    expect(resolveKeywordFilePrefix("", ["古人 诗词"])).toBe("古人 诗词");
    expect(resolveKeywordFilePrefix("   ", ["  ..  "])).toBe("keywords");
    expect(resolveKeywordFilePrefix("A/B", ["x"])).toBe("A_B");
    expect(resolveKeywordFilePrefix("", [])).toBe("keywords");
  });

  it("按每卷行数分卷并保持顺序与换行", () => {
    const files = buildKeywordExportFiles(["k1", "k2", "k3", "k4", "k5"], 2, "古人");
    expect(files).toEqual([
      { name: "古人0.txt", content: "k1\nk2\n" },
      { name: "古人1.txt", content: "k3\nk4\n" },
      { name: "古人2.txt", content: "k5\n" },
    ]);
    expect(buildKeywordExportFiles(["k1"], 1, "a/b")).toEqual([{ name: "a_b0.txt", content: "k1\n" }]);
    expect(buildKeywordExportFiles([], 10, "x")).toEqual([]);
    expect(buildKeywordExportFiles(["k1", "k2"], 0, "x").map((file) => file.name)).toEqual(["x0.txt", "x1.txt"]);
  });

  it("合并文本末尾带换行", () => {
    expect(keywordsToText([])).toBe("");
    expect(keywordsToText(["a", "b"])).toBe("a\nb\n");
  });
});
