// 三种订阅输出：Clash(Mihomo) YAML / sing-box JSON / Base64 明文链接
// 全功能版（用户要求按原版全加）：节点选择 + 自动选择 + 老司机 + WARP 链式出口。
import { WARP, DNS_SERVERS, warpName, ADULTS_CLASH_URL, ADULTS_SINGBOX_URL } from "./warp.js";

const q = (v) => JSON.stringify(String(v ?? ""));

function clashProxy(n) {
  const lines = [
    `  - name: ${q(n.name)}`,
    `    type: ${n.type === "naive" ? "http" : n.type}`,
    `    server: ${q(n.server)}`,
    `    port: ${n.port}`,
  ];
  const add = (k, v) => { if (v !== undefined && v !== "") lines.push(`    ${k}: ${typeof v === "boolean" || typeof v === "number" ? v : q(v)}`); };
  if (n.type === "hysteria") {
    add("auth-str", n.auth); add("sni", n.sni);
    add("skip-cert-verify", n.insecure || undefined);
    if (n.up) add("up", `${n.up} Mbps`);
    if (n.down) add("down", `${n.down} Mbps`);
    add("protocol", n.protocol); add("obfs", n.obfs);
  } else if (n.type === "hysteria2") {
    add("password", n.auth); add("sni", n.sni);
    add("skip-cert-verify", n.insecure || undefined);
    add("obfs", n.obfs); add("obfs-password", n.obfsPassword);
  } else if (n.type === "vless" || n.type === "vmess") {
    add("uuid", n.uuid);
    if (n.type === "vmess") { add("alterId", n.alterId); add("cipher", n.cipher); }
    add("network", n.network); add("flow", n.flow);
    add("tls", n.security === "tls" || n.security === "reality" || n.tls || undefined);
    add("servername", n.sni); add("client-fingerprint", n.fingerprint);
    add("skip-cert-verify", n.insecure || undefined);
    if (n.publicKey) {
      lines.push("    reality-opts:", `      public-key: ${q(n.publicKey)}`);
      if (n.shortId) lines.push(`      short-id: ${q(n.shortId)}`);
    }
    if (n.network === "ws" && n.path) {
      lines.push("    ws-opts:", `      path: ${q(n.path)}`);
      if (n.host) lines.push("      headers:", `        Host: ${q(n.host)}`);
    }
    if (n.network === "grpc" && n.serviceName) {
      lines.push("    grpc-opts:", `      grpc-service-name: ${q(n.serviceName)}`);
    }
  } else if (n.type === "tuic") {
    add("uuid", n.uuid); add("password", n.password); add("sni", n.sni);
    add("congestion-controller", n.congestion);
    add("skip-cert-verify", n.insecure || undefined);
    if (n.alpn) lines.push(`    alpn: [${n.alpn.map(q).join(", ")}]`);
  } else if (n.type === "trojan") {
    add("password", n.password); add("sni", n.sni);
    add("skip-cert-verify", n.insecure || undefined);
  } else if (n.type === "ss") {
    add("cipher", n.cipher); add("password", n.password);
  } else if (n.type === "naive") {
    add("username", n.username); add("password", n.password);
    add("tls", true); add("sni", n.sni);
  }
  add("udp", true);
  return lines.join("\n");
}

function clashWarp(dns) {
  return [
    `  - name: ${q(warpName(dns))}`,
    "    type: wireguard",
    `    server: ${q(WARP.server)}`,
    `    port: ${WARP.port}`,
    `    ip: ${q(WARP.ip)}`,
    `    ipv6: ${q(WARP.ipv6)}`,
    `    private-key: ${q(WARP.privateKey)}`,
    `    public-key: ${q(WARP.publicKey)}`,
    `    reserved: [${WARP.reserved.join(", ")}]`,
    `    mtu: ${WARP.mtu}`,
    "    udp: true",
    "    remote-dns-resolve: true",
    `    dns: [${dns}]`,
    "    dialer-proxy: WARP前置", // 前置走 UDP 节点，出口套 WARP
  ].join("\n");
}

function clashResidential(n) {
  const block = (k, v) => [`    ${k}: |`, ...v.split("\n").map((l) => "      " + l)];
  return [
    `  - name: ${q(n.name)}`,
    "    type: openvpn",
    `    server: ${q(n.server)}`,
    `    port: ${n.port}`,
    `    proto: ${n.proto}`,
    "    username: vpn",
    "    password: vpn",
    `    cipher: ${n.cipher}`,
    `    auth: ${n.auth}`,
    ...block("ca", n.ca),
    ...block("cert", n.cert),
    ...block("key", n.key),
    "    mtu: 1280",
    "    dialer-proxy: 住宅前置", // 链式：TCP前置 -> 住宅落地 -> 家宽出口
  ].join("\n");
}

export function renderClash(nodes, residential = []) {
  nodes = nodes.filter((n) => n.type !== "naive"); // Mihomo 不支持 naive，只进 sing-box/Base64
  nodes = uniqueNames(nodes);
  const names = nodes.map((n) => n.name);
  return [
    "# 仅供学习交流，下载后24小时内删除，不得用于违法用途，后果自负",
    "mixed-port: 7890",
    "allow-lan: false",
    "mode: rule",
    "log-level: info",
    "ipv6: true",
    "dns:",
    "  enable: true",
    "  ipv6: true",
    "  enhanced-mode: fake-ip",
    "  fake-ip-range: 198.18.0.1/16",
    `  nameserver: [${DNS_SERVERS.join(", ")}]`,
    "  fallback: [1.1.1.1, 8.8.8.8]",
    "proxies:",
    ...nodes.map(clashProxy),
    ...DNS_SERVERS.map(clashWarp),
    ...residential.map(clashResidential),
    "proxy-groups:",
    "  - name: 节点选择",
    "    type: select",
    "    proxies:",
    "      - 自动选择",
    ...(residential.length ? ["      - 🏠住宅落地"] : []),
    "      - 老司机",
    ...DNS_SERVERS.map((d) => `      - ${q(warpName(d))}`),
    ...names.map((n) => `      - ${q(n)}`),
    "  - name: 自动选择",
    "    type: url-test",
    "    url: http://www.gstatic.com/generate_204",
    "    interval: 300",
    "    tolerance: 50",
    "    lazy: false",
    "    proxies:",
    ...names.map((n) => `      - ${q(n)}`),
    "  - name: WARP前置",
    "    type: url-test",
    "    url: http://www.gstatic.com/generate_204",
    "    interval: 300",
    "    tolerance: 50",
    "    lazy: false",
    "    proxies:",
    ...nodes.filter((n) => ["hysteria", "hysteria2", "tuic"].includes(n.type) || n.udp)
      .map((n) => `      - ${q(n.name)}`),
    "  - name: 老司机自动",
    "    type: url-test",
    "    url: http://www.gstatic.com/generate_204",
    "    interval: 300",
    "    tolerance: 50",
    "    lazy: false",
    "    proxies:",
    ...DNS_SERVERS.map((d) => `      - ${q(warpName(d))}`),
    "  - name: 老司机",
    "    type: select",
    "    proxies:",
    "      - 老司机自动",
    ...DNS_SERVERS.map((d) => `      - ${q(warpName(d))}`),
    "      - 自动选择",
    ...(residential.length ? [
      "  - name: 🏠住宅落地",
      "    type: select",
      "    proxies:",
      "      - 住宅自动",
      ...residential.map((n) => `      - ${q(n.name)}`),
      "  - name: 住宅前置",
      "    type: url-test",
      "    url: http://www.gstatic.com/generate_204",
      "    interval: 300",
      "    tolerance: 50",
      "    lazy: false",
      "    proxies:",
      ...nodes.filter((n) => ["vless", "trojan", "ss", "vmess"].includes(n.type)).map((n) => `      - ${q(n.name)}`),
      "  - name: 住宅自动",
      "    type: url-test",
      "    url: http://www.gstatic.com/generate_204",
      "    interval: 600",
      "    tolerance: 100",
      "    timeout: 15000",
      "    lazy: true",
      "    proxies:",
      ...residential.map((n) => `      - ${q(n.name)}`),
    ] : []),
    "rules:",
    "  - RULE-SET,adults,老司机",
    "  - RULE-SET,cn_domain,DIRECT",
    "  - RULE-SET,cn_ip,DIRECT,no-resolve",
    "  - MATCH,节点选择",
    "rule-providers:",
    "  adults:",
    "    type: http",
    "    behavior: domain",
    "    format: text",
    `    url: ${q(ADULTS_CLASH_URL)}`,
    "    interval: 86400",
    "  cn_domain:",
    "    type: http",
    "    behavior: domain",
    "    format: mrs",
    '    url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/cn.mrs"',
    "    interval: 86400",
    "  cn_ip:",
    "    type: http",
    "    behavior: ipcidr",
    "    format: mrs",
    '    url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/cn.mrs"',
    "    interval: 86400",
    "",
  ].join("\n");
}

function singboxOutbound(n) {
  const tls = {
    enabled: true, server_name: n.sni,
    insecure: !!n.insecure,
    ...(n.alpn ? { alpn: n.alpn } : {}),
    ...(n.fingerprint ? { utls: { enabled: true, fingerprint: n.fingerprint } } : {}),
    ...(n.publicKey ? { reality: { enabled: true, public_key: n.publicKey, short_id: n.shortId || "" } } : {}),
  };
  const base = { tag: n.name, server: n.server, server_port: n.port };
  switch (n.type) {
    case "hysteria":
      return { ...base, type: "hysteria", auth_str: n.auth, tls,
        ...(n.up ? { up_mbps: Number(n.up) } : {}),
        ...(n.down ? { down_mbps: Number(n.down) } : {}) };
    case "hysteria2":
      return { ...base, type: "hysteria2", password: n.auth, tls,
        ...(n.obfs ? { obfs: { type: n.obfs, password: n.obfsPassword || "" } } : {}) };
    case "vless":
      return { ...base, type: "vless", uuid: n.uuid,
        ...(n.flow ? { flow: n.flow } : {}),
        ...(n.security ? { tls } : {}),
        ...(n.network === "ws" ? { transport: { type: "ws", path: n.path || "/", headers: n.host ? { Host: n.host } : {} } } : {}),
        ...(n.network === "grpc" ? { transport: { type: "grpc", service_name: n.serviceName || "" } } : {}) };
    case "vmess":
      return { ...base, type: "vmess", uuid: n.uuid, security: n.cipher || "auto",
        alter_id: n.alterId || 0, ...(n.tls ? { tls } : {}) };
    case "tuic":
      return { ...base, type: "tuic", uuid: n.uuid, password: n.password, tls,
        ...(n.congestion ? { congestion_control: n.congestion } : {}) };
    case "trojan":
      return { ...base, type: "trojan", password: n.password, tls };
    case "ss":
      return { ...base, type: "shadowsocks", method: n.cipher, password: n.password };
    case "naive":
      return { ...base, type: "naive", username: n.username, password: n.password, tls };
    default:
      return null;
  }
}

export function renderSingbox(nodes) {
  nodes = uniqueNames(nodes);
  const outs = nodes.map(singboxOutbound).filter(Boolean);
  const tags = outs.map((o) => o.tag);
  return JSON.stringify({
    log: { level: "info" },
    inbounds: [{ type: "mixed", tag: "mixed-in", listen: "127.0.0.1", listen_port: 2080 }],
    endpoints: DNS_SERVERS.map((dns) => ({
      type: "wireguard", tag: warpName(dns),
      address: [`${WARP.ip}/32`, `${WARP.ipv6}/128`],
      private_key: WARP.privateKey, mtu: WARP.mtu,
      peers: [{
        address: WARP.server, port: WARP.port, public_key: WARP.publicKey,
        allowed_ips: ["0.0.0.0/0", "::/0"], reserved: WARP.reserved,
      }],
      detour: "WARP前置", // 前置走 UDP 节点，出口套 WARP
    })),
    dns: {
      // 常用 DNS 全部配上，按当地情况改 final 选用（默认 1.1.1.1）
      servers: DNS_SERVERS.map((dns) => ({
        tag: `dns-${dns}`, type: "udp", server: dns, detour: "节点选择",
      })),
      final: `dns-${DNS_SERVERS[0]}`,
    },
    outbounds: [
      { type: "selector", tag: "节点选择", outbounds: ["自动选择", "老司机", ...DNS_SERVERS.map(warpName), ...tags, "direct"], default: "自动选择" },
      { type: "urltest", tag: "自动选择", outbounds: tags, url: "http://www.gstatic.com/generate_204", interval: "5m", tolerance: 50 },
      { type: "urltest", tag: "WARP前置", outbounds: (nodes.filter((n) => ["hysteria", "hysteria2", "tuic"].includes(n.type) || n.udp).map((n) => n.name).length ? nodes.filter((n) => ["hysteria", "hysteria2", "tuic"].includes(n.type) || n.udp).map((n) => n.name) : nodes.map((n) => n.name)), url: "http://www.gstatic.com/generate_204", interval: "5m", tolerance: 50 },
      { type: "urltest", tag: "老司机自动", outbounds: DNS_SERVERS.map(warpName), url: "http://www.gstatic.com/generate_204", interval: "5m", tolerance: 50 },
      { type: "selector", tag: "老司机", outbounds: ["老司机自动", ...DNS_SERVERS.map(warpName), "自动选择"], default: "老司机自动" },
      ...outs,
      { type: "direct", tag: "direct" },
    ],
    route: {
      final: "节点选择", auto_detect_interface: true,
      rules: [
        { rule_set: ["adults"], outbound: "老司机" },
        { rule_set: ["geosite-cn", "geoip-cn"], outbound: "direct" },
      ],
      rule_set: [
        { tag: "adults", type: "remote", format: "binary", url: ADULTS_SINGBOX_URL, download_detour: "节点选择" },
        { tag: "geosite-cn", type: "remote", format: "binary",
          url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/sing/geo/geosite/cn.srs", download_detour: "direct" },
        { tag: "geoip-cn", type: "remote", format: "binary",
          url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/sing/geo/geoip/cn.srs", download_detour: "direct" },
      ],
    },
  }, null, 2);
}

// 小火箭：节点链接 + WARP WireGuard 变体（18 DNS），Base64 订阅
function warpDirectLinks() {
  const hosts = ["162.159.192.1","162.159.193.1","162.159.195.1","188.114.96.1","188.114.97.1","188.114.98.1","188.114.99.1","162.159.194.1"];
  const ports = [2408, 500, 1701, 4500];
  const endpoints = hosts.flatMap((h) => ports.map((pt) => [h, pt]));
  const obfsParam = JSON.stringify({ jc: "4", jmin: "40", jmax: "70", s1: "0", s2: "0", h1: "1", h2: "2", h3: "3", h4: "4" });
  const warpLinks = endpoints.map(([server, port], i) => {
    const qs = new URLSearchParams({
      publicKey: WARP.publicKey, privateKey: WARP.privateKey,
      ip: WARP.ip, ipv6: WARP.ipv6, dns: "223.5.5.5",
      reserved: WARP.reserved.join(","), mtu: String(WARP.mtu),
      obfs: "amneziawg", obfsParam,
    });
    return `wg://${server}:${port}?${qs}#${encodeURIComponent("WARP直连-" + (i + 1))}`;
  });
  return warpLinks;
}

export function renderRocket(nodes) {
  const text = [...warpDirectLinks(), ...nodes.map((n) => n.raw)].join("\n");
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function renderBase64(nodes) {
  const text = [...warpDirectLinks(), ...nodes.map((n) => n.raw)].join("\n");
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

// 重名节点加序号，避免客户端导入时互相覆盖
function uniqueNames(nodes) {
  const seen = new Map();
  return nodes.map((n) => {
    const c = (seen.get(n.name) || 0) + 1;
    seen.set(n.name, c);
    return c > 1 ? { ...n, name: `${n.name}-${c}` } : n;
  });
}
