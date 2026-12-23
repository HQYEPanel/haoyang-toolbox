/** 常用公共 DNS 静态列表（本地展示，不联网探测）。 */

export interface PubDnsEntry {
  name: string;
  ipv4: string[];
  ipv6?: string[];
  note?: string;
}

/** 16 家常见公共 DNS 的 IPv4 / IPv6 地址。 */
export const PUB_DNS: PubDnsEntry[] = [
  { name: "Google", ipv4: ["8.8.8.8", "8.8.4.4"], ipv6: ["2001:4860:4860::8888", "2001:4860:4860::8844"] },
  { name: "Cloudflare", ipv4: ["1.1.1.1", "1.0.0.1"], ipv6: ["2606:4700:4700::1111", "2606:4700:4700::1001"], note: "1.1.1.1" },
  { name: "Quad9", ipv4: ["9.9.9.9", "149.112.112.112"], ipv6: ["2620:fe::fe", "2620:fe::9"], note: "安全过滤" },
  { name: "OpenDNS", ipv4: ["208.67.222.222", "208.67.220.220"] },
  { name: "AliDNS 阿里", ipv4: ["223.5.5.5", "223.6.6.6"], ipv6: ["2400:3200::1", "2400:3200:baba::1"] },
  { name: "DNSPod 腾讯", ipv4: ["119.29.29.29", "182.254.116.116"] },
  { name: "114DNS", ipv4: ["114.114.114.114", "114.114.115.115"] },
  { name: "百度 BaiduDNS", ipv4: ["180.76.76.76"] },
  { name: "CNNIC SDNS", ipv4: ["1.2.4.8", "210.2.4.8"] },
  { name: "OneDNS", ipv4: ["117.50.11.11", "52.80.66.66"] },
  { name: "AdGuard", ipv4: ["94.140.14.14", "94.140.15.15"], ipv6: ["2a10:50c0::ad1:ff", "2a10:50c0::ad2:ff"], note: "可拦广告" },
  { name: "NextDNS", ipv4: ["45.90.28.0", "45.90.30.0"], note: "需账号配置配置文件 ID" },
  { name: "CleanBrowsing", ipv4: ["185.228.168.9", "185.228.169.9"], note: "家庭过滤" },
  { name: "Comodo Secure", ipv4: ["8.26.56.26", "8.20.247.20"] },
  { name: "Verisign Public", ipv4: ["64.6.64.6", "64.6.65.6"] },
  { name: "Yandex", ipv4: ["77.88.8.8", "77.88.8.1"] },
];
