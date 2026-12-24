import { describe, expect, it } from "vitest";
import { decodeOidValue, derToPem, pemToDer, readCertificate } from "./cert";
import { docxXmlToText } from "./docx";
import { domainToAscii, punycodeDecode, punycodeEncode } from "./punycode";
import { buildVcard } from "./vcard";

describe("punycode supplementary planes", () => {
  it("round-trips non-BMP code points instead of truncating them", () => {
    const encoded = punycodeEncode("😀");
    expect(encoded).toMatch(/^[a-z0-9]+$/);
    expect(punycodeDecode(encoded)).toBe("😀");
    expect(punycodeDecode(punycodeEncode("a😀b"))).toBe("a😀b");
    expect(domainToAscii("😀.example")).toBe(`xn--${encoded}.example`);
  });
});

describe("cert OID and DER guards", () => {
  it("decodes multi-byte first OID subidentifiers", () => {
    expect(decodeOidValue(new Uint8Array([0x2a, 0x03]))).toBe("1.2.3");
    expect(decodeOidValue(new Uint8Array([0x55, 0x04, 0x03]))).toBe("2.5.4.3");
    expect(decodeOidValue(new Uint8Array([0x88, 0x37, 0x03]))).toBe("2.999.3");
    expect(decodeOidValue(new Uint8Array([]))).toBe("");
  });

  it("maps malformed base64 and truncated DER to the cert error code", () => {
    expect(() => pemToDer("!!!not-base64!!!")).toThrow("cert");
    expect(() => pemToDer("AAAAA")).toThrow("cert");
    expect(() => readCertificate(derToPem(new Uint8Array([0x30, 0x02, 0x05, 0x00])))).toThrow("cert");
  });

  it("rejects deeply nested DER without overflowing the stack", () => {
    const tlv = (tag: number, content: Uint8Array): Uint8Array => {
      const len = content.length;
      const header = len < 0x80 ? [tag, len] : len < 0x100 ? [tag, 0x81, len] : [tag, 0x82, len >> 8, len & 0xff];
      const out = new Uint8Array(header.length + len);
      out.set(header, 0);
      out.set(content, header.length);
      return out;
    };
    let payload: Uint8Array = new Uint8Array([0x05, 0x00]);
    for (let i = 0; i < 120; i += 1) payload = tlv(0x30, payload);
    expect(() => readCertificate(derToPem(payload))).toThrow("cert");
  });
});

describe("docx entity safety", () => {
  it("keeps out-of-range numeric entities and still decodes valid ones", () => {
    const xml =
      "<w:document><w:body><w:p><w:r><w:t>A &amp; B &#20013; &#99999999;</w:t></w:r></w:p></w:body></w:document>";
    expect(docxXmlToText(xml)).toBe("A & B 中 &#99999999;");
  });
});

describe("vcard line injection safety", () => {
  it("normalizes CR/LF inside values before escaping", () => {
    const out = buildVcard({ name: "Doe\r\nX-EVIL:1", org: "A\rB", tel: "", email: "", url: "" });
    expect(out).toContain("FN:Doe\\nX-EVIL:1");
    expect(out).toContain("ORG:A\\nB");
    expect(out.split("\r\n").filter((line) => line.startsWith("X-EVIL"))).toEqual([]);
  });
});
