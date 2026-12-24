import { describe, expect, it } from "vitest";
import {
  classifyIp,
  DNS_TYPES,
  dohEndpoints,
  formatDnsRecords,
  IP_SOURCES,
  IP_TOOLBOX_SLUGS,
  ipv4InCidr,
  ipv4ToInt,
  isPrivateIpLiteral,
  matchDnsBase,
  matchIpv4Base,
  parseDohJson,
  parseRdap,
  PUB_DNS,
  weatherIcon,
  weatherLabelKey,
  weatherTheme,
  windArrow,
} from "./index";

const RDAP_SAMPLE: unknown = {
  "objectClassName": "domain",
  "handle": "2336799_DOMAIN_COM-VRSN",
  "ldhName": "EXAMPLE.COM",
  "links": [
    {
      "value": "https://rdap.verisign.com/com/v1/domain/example.com",
      "rel": "self",
      "href": "https://rdap.verisign.com/com/v1/domain/example.com",
      "type": "application/rdap+json"
    }
  ],
  "status": [
    "client delete prohibited",
    "client transfer prohibited",
    "client update prohibited"
  ],
  "entities": [
    {
      "objectClassName": "entity",
      "handle": "376",
      "roles": [
        "registrar"
      ],
      "publicIds": [
        {
          "type": "IANA Registrar ID",
          "identifier": "376"
        }
      ],
      "vcardArray": [
        "vcard",
        [
          [
            "version",
            {},
            "text",
            "4.0"
          ],
          [
            "fn",
            {},
            "text",
            "RESERVED-Internet Assigned Numbers Authority"
          ]
        ]
      ],
      "entities": [
        {
          "objectClassName": "entity",
          "roles": [
            "abuse"
          ],
          "vcardArray": [
            "vcard",
            [
              [
                "version",
                {},
                "text",
                "4.0"
              ],
              [
                "fn",
                {},
                "text",
                ""
              ],
              [
                "tel",
                {
                  "type": "voice"
                },
                "uri",
                ""
              ],
              [
                "email",
                {},
                "text",
                ""
              ]
            ]
          ]
        }
      ]
    }
  ],
  "events": [
    {
      "eventAction": "registration",
      "eventDate": "1995-08-14T04:00:00Z"
    },
    {
      "eventAction": "expiration",
      "eventDate": "2027-08-13T04:00:00Z"
    },
    {
      "eventAction": "last changed",
      "eventDate": "2026-08-14T08:01:43Z"
    },
    {
      "eventAction": "last update of RDAP database",
      "eventDate": "2026-12-23T15:43:39Z"
    }
  ],
  "secureDNS": {
    "delegationSigned": true,
    "dsData": [
      {
        "keyTag": 2371,
        "algorithm": 13,
        "digestType": 2,
        "digest": "C988EC423E3880EB8DD8A46FE06CA230EE23F35B578D64E78B29C3E1C83D245A"
      }
    ]
  },
  "nameservers": [
    {
      "objectClassName": "nameserver",
      "ldhName": "ELLIOTT.NS.CLOUDFLARE.COM"
    },
    {
      "objectClassName": "nameserver",
      "ldhName": "HERA.NS.CLOUDFLARE.COM"
    }
  ],
  "rdapConformance": [
    "rdap_level_0",
    "icann_rdap_technical_implementation_guide_1",
    "icann_rdap_response_profile_1"
  ],
  "notices": [
    {
      "title": "Terms of Service",
      "description": [
        "Service subject to Terms of Use."
      ],
      "links": [
        {
          "href": "https://www.verisign.com/domain-names/registration-data-access-protocol/terms-service/index.xhtml",
          "type": "text/html",
          "value": "https://rdap.verisign.com/com/v1/domain/example.com",
          "rel": "terms-of-service"
        }
      ]
    },
    {
      "title": "Status Codes",
      "description": [
        "For more information on domain status codes, please visit https://icann.org/epp"
      ],
      "links": [
        {
          "href": "https://icann.org/epp",
          "type": "text/html",
          "value": "https://rdap.verisign.com/com/v1/domain/example.com",
          "rel": "glossary"
        }
      ]
    },
    {
      "title": "RDDS Inaccuracy Complaint Form",
      "description": [
        "URL of the ICANN RDDS Inaccuracy Complaint Form: https://icann.org/wicf"
      ],
      "links": [
        {
          "href": "https://icann.org/wicf",
          "type": "text/html",
          "value": "https://rdap.verisign.com/com/v1/domain/example.com",
          "rel": "help"
        }
      ]
    }
  ]
};

describe("weather mapping", () => {
  it("maps WMO codes to icons, themes and label keys", () => {
    expect(weatherIcon(0, true)).toBe("☀️");
    expect(weatherIcon(0, false)).toBe("🌙");
    expect(weatherIcon(2)).toBe("⛅");
    expect(weatherIcon(63)).toBe("🌧️");
    expect(weatherIcon(95)).toBe("⛈️");
    expect(weatherIcon(999)).toBe("⛈️");
    expect(weatherIcon(10)).toBe("🌡️");
    expect(weatherTheme(0, true)).toBe("clear");
    expect(weatherTheme(0, false)).toBe("night");
    expect(weatherTheme(2)).toBe("cloudy");
    expect(weatherTheme(3)).toBe("overcast");
    expect(weatherTheme(45)).toBe("fog");
    expect(weatherTheme(51)).toBe("rain");
    expect(weatherTheme(80)).toBe("rain");
    expect(weatherTheme(95)).toBe("storm");
    expect(weatherLabelKey(0)).toBe("clear");
    expect(weatherLabelKey(51)).toBe("lightDrizzle");
    expect(weatherLabelKey(55)).toBe("drizzle");
    expect(weatherLabelKey(82)).toBe("showers");
    expect(weatherLabelKey(85)).toBe("snowShowers");
    expect(weatherLabelKey(999)).toBe("thunder");
    expect(weatherLabelKey(10)).toBe("");
  });

  it("turns wind degrees into 8-point compass with wraparound", () => {
    expect(windArrow(0)).toBe("N");
    expect(windArrow(45)).toBe("NE");
    expect(windArrow(90)).toBe("E");
    expect(windArrow(359)).toBe("N");
    expect(windArrow(-45)).toBe("NW");
    expect(windArrow(Number.NaN)).toBe("N");
  });
});

describe("dns helpers", () => {
  it("builds three DoH endpoints with the query encoded", () => {
    const list = dohEndpoints("example.com", "MX");
    expect(list).toHaveLength(3);
    expect(list[0]!.url).toBe("https://dns.alidns.com/resolve?name=example.com&type=MX");
    expect(list[1]!.url).toContain("cloudflare-dns.com/dns-query");
    expect(list[2]!.url).toContain("dns.google/resolve");
    expect(list[0]!.headers.Accept).toBe("application/dns-json");
    expect(DNS_TYPES).toContain("CAA");
  });

  it("extracts answer and authority records", () => {
    const parsed = parseDohJson({
      Status: 0,
      Answer: [{ name: "example.com.", TTL: 121, type: 1, data: "104.20.23.154" }, { name: "bad" }],
      Authority: [{ name: "example.com.", TTL: 300, type: 6, data: "ns.icann.org. hostmaster.icann.org. 1 2 3 4 5" }],
    });
    expect(parsed.status).toBe(0);
    expect(parsed.records).toHaveLength(2);
    expect(parsed.records[0]).toEqual({ name: "example.com.", ttl: 121, type: 1, data: "104.20.23.154" });
    expect(formatDnsRecords(parsed.records)).toBe(
      "example.com.  121  104.20.23.154\nexample.com.  300  ns.icann.org. hostmaster.icann.org. 1 2 3 4 5",
    );
    expect(parseDohJson(null)).toEqual({ status: 0, records: [] });
  });
});

describe("rdap helpers", () => {
  it("parses a verisign domain RDAP response", () => {
    const info = parseRdap(RDAP_SAMPLE, "example.com");
    expect(info.name).toBe("EXAMPLE.COM");
    expect(info.handle).toBe("2336799_DOMAIN_COM-VRSN");
    expect(info.status).toEqual(["client delete prohibited", "client transfer prohibited", "client update prohibited"]);
    expect(info.nameservers).toEqual(["ELLIOTT.NS.CLOUDFLARE.COM", "HERA.NS.CLOUDFLARE.COM"]);
    expect(info.registered).toBe("1995-08-14T04:00:00Z");
    expect(info.expires).toBe("2027-08-13T04:00:00Z");
    expect(info.changed).toBe("2026-08-14T08:01:43Z");
    expect(info.registrar).toBe("RESERVED-Internet Assigned Numbers Authority");
    expect(info.dnssec).toBe("yes");
    expect(parseRdap({}, "fallback.test")).toMatchObject({ name: "fallback.test", status: [], dnssec: "no", registrar: "" });
  });

  it("matches bootstrap bases for domains and IPv4 ranges", () => {
    const dnsBoot = {
      services: [
        [["com", "net"], ["https://rdap.verisign.com/com/v1/"]],
        [["org"], ["http://old.example/", "https://rdap.publicinterestregistry.org"]],
      ] as [string[], string[]][],
    };
    expect(matchDnsBase(dnsBoot, "Example.COM")).toBe("https://rdap.verisign.com/com/v1/");
    expect(matchDnsBase(dnsBoot, "example.org")).toBe("https://rdap.publicinterestregistry.org/");
    expect(matchDnsBase(dnsBoot, "example.xyz")).toBe("");
    const ipBoot = {
      services: [
        [["8.8.0.0/16"], ["https://rdap.example/a/"]],
        [["8.8.8.0/24"], ["https://rdap.example/b/"]],
        [["1.1.1.0/24"], ["https://rdap.example/c/"]],
      ] as [string[], string[]][],
    };
    expect(matchIpv4Base(ipBoot, "8.8.8.8")).toBe("https://rdap.example/b/");
    expect(matchIpv4Base(ipBoot, "8.8.4.4")).toBe("https://rdap.example/a/");
    expect(matchIpv4Base(ipBoot, "9.9.9.9")).toBe("");
    expect(ipv4ToInt("1.2.3.4")).toBe(16909060);
    expect(ipv4InCidr("8.8.8.8", "8.8.0.0/16")).toBe(true);
    expect(ipv4InCidr("8.8.8.8", "bad")).toBe(false);
  });

  it("detects private / loopback IP literals", () => {
    for (const ip of ["10.0.0.1", "172.16.0.1", "192.168.1.1", "127.0.0.1", "169.254.1.1", "::1", "fc00::1", "fe80::1", "::ffff:192.168.1.1", "100.64.0.1"]) {
      expect(isPrivateIpLiteral(ip)).toBe(true);
    }
    for (const ip of ["8.8.8.8", "1.1.1.1", "2001:4860::8888", "example.com", ""]) {
      expect(isPrivateIpLiteral(ip)).toBe(false);
    }
  });
});

describe("ip & pubdns data", () => {
  it("exposes four IP sources, toolbox links and classifiers", () => {
    expect(IP_SOURCES.map((item) => item.id)).toEqual(["geojs", "ipify", "ipify6", "seeip"]);
    expect(IP_SOURCES[0]!.parse('{"ip":"1.2.3.4"}')).toBe("1.2.3.4");
    expect(IP_SOURCES[0]!.parse("{}")).toBe("");
    expect(classifyIp("1.2.3.4")).toBe("IPv4");
    expect(classifyIp("2400:3200::1")).toBe("IPv6");
    expect(classifyIp("abc")).toBe("");
    expect([...IP_TOOLBOX_SLUGS]).toEqual(["ip", "ipnum", "subnet", "iprange", "ipv6ula"]);
  });

  it("lists 16 public DNS resolvers with IPv4 and optional IPv6", () => {
    expect(PUB_DNS).toHaveLength(16);
    expect(PUB_DNS[0]).toMatchObject({ name: "Google", ipv4: ["8.8.8.8", "8.8.4.4"] });
    expect(PUB_DNS.find((item) => item.name === "Cloudflare")?.ipv6?.[0]).toBe("2606:4700:4700::1111");
    expect(PUB_DNS.every((item) => item.ipv4.length > 0)).toBe(true);
  });
});
