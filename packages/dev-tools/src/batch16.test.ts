import { describe, expect, it } from "vitest";
import { formatCode, minifyCode } from "./code-format";

describe("code formatters", () => {
  it("formats and minifies JavaScript while keeping strings", () => {
    expect(formatCode("const a={b:1};function f(){return a;}", "js")).toBe(
      "const a= {\n  b:1\n};\nfunction f() {\n  return a;\n}\n",
    );
    expect(minifyCode("const a = 1; // hi\nconst b = 2; /* x */", "js")).toBe("const a=1;const b=2;");
    expect(minifyCode('const s = "a b";', "js")).toBe('const s="a b";');
  });

  it("formats and minifies CSS", () => {
    expect(formatCode("body{color:red;margin:0} /* c */ .a,.b{padding:1px}", "css")).toBe(
      "body {\n  color:red;\n  margin:0\n}\n .a, .b {\n  padding:1px\n}\n",
    );
    expect(minifyCode("body { color: red; margin: 0; }\n/* c */ .a { padding: 1px; }", "css")).toBe(
      "body{color:red;margin:0}.a{padding:1px}",
    );
  });

  it("formats HTML with void tags and minifies comments", () => {
    expect(formatCode("<ul><li>a</li><li>b</li></ul>", "html")).toBe(
      "<ul>\n  <li>\n    a\n  </li>\n  <li>\n    b\n  </li>\n</ul>\n",
    );
    expect(formatCode("<div><img src=x><br><p>hi</p></div>", "html")).toBe(
      "<div>\n  <img src=x>\n  <br>\n  <p>\n    hi\n  </p>\n</div>\n",
    );
    expect(minifyCode("<div>  <!-- x --> <p> hi </p> </div>", "html")).toBe("<div><p> hi </p></div>");
  });
});
