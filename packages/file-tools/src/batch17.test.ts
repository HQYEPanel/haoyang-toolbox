import { describe, expect, it } from "vitest";
import { derToPem, pemToDer, readCertificate } from "./cert";
import { docxPlainText, docxXmlToText } from "./docx";

const PEM = `-----BEGIN CERTIFICATE-----
MIIDmzCCAoOgAwIBAgIEEjSrzTANBgkqhkiG9w0BAQsFADBlMRUwEwYDVQQDDAxl
eGFtcGxlLnRlc3QxEDAOBgNVBAoMB0hhb3lhbmcxDDAKBgNVBAsMA0RldjELMAkG
A1UEBhMCQ04xHzAdBgkqhkiG9w0BCQEWEGRldkBleGFtcGxlLnRlc3QwHhcNMjYx
MjIzMTQzOTE5WhcNMjcxMjIzMTQzOTE5WjBlMRUwEwYDVQQDDAxleGFtcGxlLnRl
c3QxEDAOBgNVBAoMB0hhb3lhbmcxDDAKBgNVBAsMA0RldjELMAkGA1UEBhMCQ04x
HzAdBgkqhkiG9w0BCQEWEGRldkBleGFtcGxlLnRlc3QwggEiMA0GCSqGSIb3DQEB
AQUAA4IBDwAwggEKAoIBAQCgmvFLyldm8Vw6KkvMHye9w5MQhvp+93ruyNMlIZUF
9OelvYKRp/LGbSLX1L1Z9zQSgEhBJ/QPWo1ptUU4FfvgnZZkFW+VTVnWLXnlBUkd
+fKyqu3B3ZzpRvz/19osNAPopVvpmjaV+snNlsS/blyFC8gRRsWeVbQpxeO6XHXu
ge+1KoWPFyYqOaij9pzz56qx7y826mvnmfr4sHLIKGG+VBh7OAuXzEZOUF6FzdHq
u51SK65yC9sgrsIc4ekLYVywggyhiVV13tBzYfgwqToIpQsO2t9ecznYkB3oHpmU
tgNgrcip9rEn2peh8HVrqga/xk3KmvoKNAhcT/zGkS1zAgMBAAGjUzBRMB0GA1Ud
DgQWBBTGnuVFIy49Nxxq2Bb7++KlTor+5DAfBgNVHSMEGDAWgBTGnuVFIy49Nxxq
2Bb7++KlTor+5DAPBgNVHRMBAf8EBTADAQH/MA0GCSqGSIb3DQEBCwUAA4IBAQAl
PKE711IVLnnoz1qAdiSEmWwDcSbqymEmhbtZtr6mFng0qIXUs8QmyLyxBT5xeAm8
3TTGknMP8eFuxw+gJzOAFcmamfTyPoQu3H91rFn18WNE0jtRXOIXEa6XwQMEhdxT
DG+QPxVt4ui2zb2dOzbyb+poLmsRe/bLNkF/irk4+4xH0vrXYsEubMBNR/5fb7NR
UvGQo0L7qj2LfJC+IdxnvJaFyfIvS6t851P++nqyFMvlEXYH6emkKrEt1A+8cCjt
rnYwPwzcSOTFdruVQZM8xoI87M5Lv1PaZAuP4jPp+r0c2hMOGJObkMkB3JqaFPGe
qodLjHzSH28VFwKSRNHk
-----END CERTIFICATE-----`;

const DOCX_B64 = "UEsDBBQAAAAIAOq0l13muHRrXAAAAGIAAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbBXMTQqAIBBA4auE+xxr0SJKL9EFRKYfylGcIer22fLxwZvcE6/mxsJHoll12ihnp+XNyE0V4lntInkE4LBj9KxTRqqyphK91CwbZB9OvyH0xgwQEgmStPI/FNgPUEsDBBQAAAAIAOq0l13vMmKNHwEAANcBAAARAAAAd29yZC9kb2N1bWVudC54bWyFUb1OwzAQ3nkKy0M26sCAUNKkG2JgLA/gJEcbYfuM7TZ0i5BYWJiQGGBkRWLqwtNUSvsa2KGVACF1+XTn8/fj83B0KwWZg7E1qoweDWJKQJVY1WqS0cvx2eEpJdZxVXGBCjK6AEtH+cGwSSosZxKUI15B2aTJ6NQ5nTBmyylIbgeoQfnZFRrJnW/NhDVoKm2wBGu9gRTsOI5PmOS1ormXLLBa9No6dCaAy9fPD5u7tlu+dffLzfvHkIXDgKZH/ZcQ8iRW89Kn1QYsmDnQ/ByEQBJxqVPSgChRwi+lHZsX7Nt2zIsCqki4FK+jiUv3+uYXtQLil7S96Z9j2I+Ja3C/xqp96T6fusflqn2Nbmbo0gA+R1//x2fbtYVi9yX5F1BLAQIUABQAAAAIAOq0l13muHRrXAAAAGIAAAATAAAAAAAAAAAAAACAAQAAAABbQ29udGVudF9UeXBlc10ueG1sUEsBAhQAFAAAAAgA6rSXXe8yYo0fAQAA1wEAABEAAAAAAAAAAAAAAIABjQAAAHdvcmQvZG9jdW1lbnQueG1sUEsFBgAAAAACAAIAgAAAANsBAAAAAA==";
const DOCX_STORED_B64 = "UEsDBBQAAAAAAOq0l13vMmKN1wEAANcBAAARAAAAd29yZC9kb2N1bWVudC54bWw8P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJVVEYtOCIgc3RhbmRhbG9uZT0ieWVzIj8+Cjx3OmRvY3VtZW50IHhtbG5zOnc9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy93b3JkcHJvY2Vzc2luZ21sLzIwMDYvbWFpbiI+PHc6Ym9keT4KPHc6cD48dzpyPjx3OnQ+5piK54KA5bel5YW3566xPC93OnQ+PC93OnI+PC93OnA+Cjx3OnA+PHc6cj48dzp0IHhtbDpzcGFjZT0icHJlc2VydmUiPkhlbGxvICZhbXA7IHdlbGNvbWU8L3c6dD48L3c6cj48dzpyPjx3OnRhYi8+PHc6dD5UYWJiZWQmbHQ7b2smZ3Q7PC93OnQ+PC93OnI+PC93OnA+Cjx3OnA+PHc6cj48dzp0PkxpbmUgb25lPC93OnQ+PHc6YnIvPjx3OnQ+TGluZSB0d288L3c6dD48L3c6cj48L3c6cD4KPHc6cD48dzpyPjx3OnQ+4oCc5byV5Y+34oCdJnF1b3Q7cXVvdGVkJnF1b3Q7PC93OnQ+PC93OnI+PC93OnA+Cjwvdzpib2R5Pjwvdzpkb2N1bWVudD5QSwECFAAUAAAAAADqtJdd7zJijdcBAADXAQAAEQAAAAAAAAAAAAAAgAEAAAAAd29yZC9kb2N1bWVudC54bWxQSwUGAAAAAAEAAQA/AAAABgIAAAAA";

function fromB64(value: string): ArrayBuffer {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

describe("cert", () => {
  it("parses a self-signed certificate", () => {
    const info = readCertificate(PEM);
    expect(info.subject).toBe("CN=example.test, O=Haoyang, OU=Dev, C=CN, email=dev@example.test");
    expect(info.issuer).toBe(info.subject);
    expect(info.serial).toBe("1234abcd");
    expect(info.notBefore).toBe("2026-12-23 14:39:19 UTC");
    expect(info.notAfter).toBe("2027-12-23 14:39:19 UTC");
    expect(info.der).toHaveLength(927);
    expect(info.pem).toBe(derToPem(info.der));
  });

  it("tolerates surrounding text and line wraps, and rejects garbage", () => {
    const wrapped = PEM.replace(/\n/g, "\r\n") + "\n\n";
    expect(readCertificate(wrapped).serial).toBe("1234abcd");
    expect(pemToDer("-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----")).toHaveLength(3);
    expect(() => readCertificate("-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----")).toThrow("cert");
    expect(() => pemToDer("!!!!")).toThrow("cert");
    expect(() => readCertificate("not a cert")).toThrow("cert");
    expect(() => readCertificate("-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----")).toThrow("cert");
  });

  it("round-trips DER and PEM", () => {
    const der = pemToDer(PEM);
    expect(derToPem(der).trim().split("\n")).toHaveLength(22);
    expect(pemToDer(derToPem(der))).toEqual(der);
  });
});

describe("docx", () => {
  const expected = "昊炀工具箱\n\nHello & welcome\tTabbed\n\nLine one\nLine two\n\n“引号”\"quoted\"";

  it("extracts plain text from a deflated docx", async () => {
    await expect(docxPlainText(fromB64(DOCX_B64))).resolves.toBe(expected);
  });

  it("extracts plain text from a stored docx", async () => {
    await expect(docxPlainText(fromB64(DOCX_STORED_B64))).resolves.toBe(expected);
  });

  it("rejects non-zip data and empty documents", async () => {
    await expect(docxPlainText(new Uint8Array([1, 2, 3]).buffer)).rejects.toThrow("docx");
    expect(() => docxXmlToText("<w:document><w:body></w:body></w:document>")).toThrow("docx");
    expect(docxXmlToText("<w:p><w:r><w:t>A &amp; B</w:t></w:r></w:p>")).toBe("A & B");
  });
});
