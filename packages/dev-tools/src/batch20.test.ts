import { describe, expect, it } from "vitest";
import { jsonToModel } from "./json-model";
import { regexSnippets } from "./regex-code";

const DATA = JSON.stringify({
  user_name: "Ada",
  age: 36,
  score: 9.5,
  active: true,
  tags: ["a"],
  items: [
    { id: 1, title: "x" },
    { id: 2, extra: null },
  ],
  note: null,
});

describe("jsonToModel", () => {
  it("generates C# classes with merged array item fields", () => {
    const cs = jsonToModel(DATA, { language: "csharp", rootName: "Root" });
    expect(cs).toContain("using System.Collections.Generic;");
    expect(cs).toContain("public class Root");
    expect(cs).toContain("public string UserName { get; set; }");
    expect(cs).toContain("public int Age { get; set; }");
    expect(cs).toContain("public double Score { get; set; }");
    expect(cs).toContain("public List<ItemsItem> Items { get; set; }");
    expect(cs).toContain("public class ItemsItem");
    expect(cs).toContain("public object Extra { get; set; }");
    expect(cs).toContain("public object Note { get; set; }");
  });

  it("generates Java classes with accessors and optional wrappers", () => {
    const java = jsonToModel(DATA, { language: "java" });
    expect(java).toContain("import java.util.List;");
    expect(java).toContain("public class Root {");
    expect(java).toContain("private String userName;");
    expect(java).toContain("public String getUserName() {");
    expect(java).toContain("return this.userName;");
    expect(java).toContain("private List<ItemsItem> items;");
    expect(java).toContain("private int age;");
    expect(java).toContain("private int id;");
  });

  it("generates Go structs with json tags and omitempty for optional fields", () => {
    const go = jsonToModel(DATA, { language: "go" });
    expect(go).toContain("type Root struct {");
    expect(go).toContain('UserName string `json:"user_name"`');
    expect(go).toContain('Age int `json:"age"`');
    expect(go).toContain('Score float64 `json:"score"`');
    expect(go).toContain('Items []ItemsItem `json:"items"`');
    expect(go).toContain('Title string `json:"title,omitempty"`');
    expect(go).toContain("type ItemsItem struct {");
  });

  it("handles array roots and reports invalid JSON", () => {
    const go = jsonToModel('[{"a":1}]', { language: "go" });
    expect(go).toContain("type RootItem struct {");
    expect(go).toContain("// Top-level type: []RootItem");
    const cs = jsonToModel('[{"a":1}]', { language: "csharp" });
    expect(cs).toContain("// Top-level type: List<RootItem>");
    const java = jsonToModel("[]", { language: "java" });
    expect(java).toContain("// Top-level type: List<Object>");
    expect(() => jsonToModel("{bad", { language: "go" })).toThrow("invalid");
    expect(jsonToModel("{}", { language: "go" })).toContain("type Root struct {\n}");
  });

  it("handles optional scalars, root-name collisions and Go tag escaping", () => {
    const optJava = jsonToModel('[{"a":1},{"b":2}]', { language: "java" });
    expect(optJava).toContain("private Integer a;");
    expect(optJava).toContain("private Integer b;");
    const optCs = jsonToModel('[{"a":1,"ok":true},{"b":2}]', { language: "csharp" });
    expect(optCs).toContain("public int? A { get; set; }");
    expect(optCs).toContain("public bool? Ok { get; set; }");
    const csRoot = jsonToModel('{"Root":1}', { language: "csharp", rootName: "Root" });
    expect(csRoot).toContain("public int RootValue { get; set; }");
    const goTag = jsonToModel('{"a\\"b":1,"c\\\\d":2,"e`f":3}', { language: "go" });
    expect(goTag).toContain('json:"a\\"b"');
    expect(goTag).toContain('json:"c\\\\d"');
    expect(goTag).toContain('"json:\\"e`f\\""');
  });
});

describe("regexSnippets", () => {
  const base = { pattern: "\\d+", flags: "gi", sample: "order 12 and 345" };

  it("generates snippets for each language", () => {
    expect(regexSnippets({ ...base, lang: "javascript" })).toContain("const re = /\\d+/gi;");
    const py = regexSnippets({ ...base, lang: "python" });
    expect(py).toContain('pattern = re.compile(r"\\d+", re.IGNORECASE)');
    expect(py).toContain("matches = pattern.findall(text)");
    const php = regexSnippets({ ...base, lang: "php" });
    expect(php).toContain("$pattern = '/\\\\d+/i';");
    expect(php).toContain("preg_match_all($pattern, $text, $matches)");
    const java = regexSnippets({ ...base, lang: "java" });
    expect(java).toContain('Pattern.compile("\\\\d+", Pattern.CASE_INSENSITIVE)');
    expect(java).toContain("while (matcher.find())");
    const go = regexSnippets({ ...base, lang: "go" });
    expect(go).toContain("regexp.MustCompile(`(?i)\\d+`)");
    expect(go).toContain("FindAllString(text, -1)");
  });

  it("escapes delimiters and quotes and validates inputs", () => {
    expect(regexSnippets({ pattern: "a/b", lang: "javascript" })).toContain("const re = /a\\/b/g;");
    expect(regexSnippets({ pattern: 'a"b', lang: "python" })).toContain("re.compile(r'a\"b')");
    expect(() => regexSnippets({ pattern: "", lang: "go" })).toThrow("empty");
    expect(() => regexSnippets({ pattern: "a", flags: "z", lang: "go" })).toThrow("flags");
    expect(() => regexSnippets({ pattern: "(", lang: "java" })).toThrow("invalid");
  });

  it("escapes line breaks for JS literals and chooses safe Python/Go literals", () => {
    const js = regexSnippets({ pattern: "a\nb", lang: "javascript" });
    expect(js).toContain("const re = /a\\nb/g;");
    expect(js).not.toContain("const re = /a\nb/g;");
    const py = regexSnippets({ pattern: "a\nb", lang: "python" });
    expect(py).toContain('re.compile("a\\nb")');
    const pyQuote = regexSnippets({ pattern: "a'b\"c", lang: "python" });
    expect(pyQuote).toContain('re.compile("a\'b\\"c")');
    const go = regexSnippets({ pattern: "a\rb", lang: "go" });
    expect(go).toContain('regexp.MustCompile("a\\rb")');
    const goTick = regexSnippets({ pattern: "a`b", lang: "go" });
    expect(goTick).toContain('regexp.MustCompile("a`b")');
  });
});
