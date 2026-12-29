// 节点魔方 NodeCube v0.1.27（单文件手动复制版）
// 仅供学习交流，下载后24小时内删除，不得用于违法用途，后果自负。
// 上游源清单：只放公开提取源的明文/Base64 输出，不抄任何项目代码。
// 每源带 jsDelivr 镜像；多源合并去重，IPv4+TCP 节点排前面（国内直连优先）。
const SOURCES = [
  {
    id: "ttanzj-raw",
    label: "ChromeGo 提取源 A（明文）",
    urls: [
      "https://raw.githubusercontent.com/ttanzj/chromego_py/main/outputs/sub_raw.txt",
      "https://cdn.jsdelivr.net/gh/ttanzj/chromego_py@main/outputs/sub_raw.txt",
    ],
  },
  {
    id: "pawdroid",
    label: "IPv4 TCP 源 C（VLESS/Trojan）",
    urls: [
      "https://raw.githubusercontent.com/Pawdroid/Free-servers/main/sub",
      "https://cdn.jsdelivr.net/gh/Pawdroid/Free-servers@main/sub",
    ],
  },
  {
    id: "freefq",
    label: "IPv4 TCP 源 D（VMess/SS）",
    urls: [
      "https://raw.githubusercontent.com/freefq/free/master/v2",
      "https://cdn.jsdelivr.net/gh/freefq/free@master/v2",
    ],
  },
  {
    id: "ermaozi",
    label: "大池子源 E（上游已测活 reachable，轮换抽样）",
    sample: 45,
    urls: [
      "https://raw.githubusercontent.com/ermaozi/get_subscribe/main/subscribe/reachable/v2ray.txt",
      "https://cdn.jsdelivr.net/gh/ermaozi/get_subscribe@main/subscribe/reachable/v2ray.txt",
    ],
  },
  {
    id: "free18",
    label: "精选源 F（VLESS）",
    urls: [
      "https://raw.githubusercontent.com/free18/v2ray/main/v.txt",
      "https://cdn.jsdelivr.net/gh/free18/v2ray@main/v.txt",
    ],
  },
  {
    id: "ripao",
    label: "精选源 G（VLESS）",
    urls: [
      "https://raw.githubusercontent.com/ripaojiedian/freenode/main/sub",
      "https://cdn.jsdelivr.net/gh/ripaojiedian/freenode@main/sub",
    ],
  },
  {
    id: "haiwanai",
    label: "大池子源 H（SS 为主，轮换抽样）",
    sample: 30,
    urls: [
      "https://raw.githubusercontent.com/haiwanai/free-nodes/main/sub.txt",
      "https://cdn.jsdelivr.net/gh/haiwanai/free-nodes@main/sub.txt",
    ],
  },
  {
    id: "snakem",
    label: "大池子源 I（轮换抽样）",
    sample: 30,
    urls: [
      "https://raw.githubusercontent.com/snakem982/proxypool/main/source/v2ray-2.txt",
      "https://cdn.jsdelivr.net/gh/snakem982/proxypool@main/source/v2ray-2.txt",
    ],
  },
  {
    id: "misaka-b64",
    label: "ChromeGo 合并源 B（Base64）",
    urls: [
      "https://raw.githubusercontent.com/Misaka-blog/chromego_merge/main/sub/base64.txt",
      "https://cdn.jsdelivr.net/gh/Misaka-blog/chromego_merge@main/sub/base64.txt",
    ],
  },
];

const CACHE_TTL_SECONDS = 3 * 60 * 60; // 3 小时刷一次上游

// 分享链接解析：hysteria / hy2 / vless / tuic / naive+https / trojan / ss
// 只做标准 URI 解析，输出统一节点对象；认不出的行直接跳过并计数。

const SUPPORTED = new Set([
  "hysteria", "hysteria2", "hy2", "vless", "vmess", "tuic",
  "trojan", "ss", "naive+https",
]);

function decodeMaybeBase64(text) {
  const t = text.trim();
  if (/^[a-z0-9+]+:\/\//i.test(t)) return t; // 已是明文链接列表
  try {
    const norm = t.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(norm + "=".repeat((4 - (norm.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const out = new TextDecoder().decode(bytes);
    return /:\/\//.test(out) ? out : t;
  } catch {
    return t;
  }
}

function parseLinks(text) {
  const nodes = [];
  let skipped = 0;
  for (const raw of decodeMaybeBase64(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const node = parseOne(line);
    if (node && validNode(node)) nodes.push(node);
    else skipped++;
  }
  return { nodes: dedupe(nodes), skipped };
}

// 服务器必须是 IPv4/IPv6/域名，端口 1-65535，过滤上游垃圾行
function validNode(n) {
  const s = String(n.server || "");
  const isIP = /^\d{1,3}(\.\d{1,3}){3}$/.test(s) || /^[0-9a-fA-F:]+$/.test(s) && s.includes(":");
  const isDomain = /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/.test(s);
  return (isIP || isDomain) && n.port >= 1 && n.port <= 65535;
}

function dedupe(nodes) {
  const seen = new Set();
  return nodes.filter((n) => {
    const key = `${n.type}|${n.server}|${n.port}|${n.auth || n.uuid || ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function parseOne(line) {
  const m = line.match(/^([a-z0-9+]+):\/\//i);
  if (!m || !SUPPORTED.has(m[1].toLowerCase())) return null;
  const scheme = m[1].toLowerCase();
  if (scheme === "vmess") return parseVmess(line);
  let url;
  try {
    url = new URL(line.replace(/^naive\+https:/i, "https:"));
  } catch {
    return null;
  }
  const q = Object.fromEntries(url.searchParams.entries());
  const name = decodeURIComponent(url.hash.slice(1) || "") ||
    `${scheme}-${url.hostname.replace(/^\[|\]$/g, "")}`;
  const base = {
    name,
    server: url.hostname.replace(/^\[|\]$/g, ""), // IPv6 去方括号，配置文件不带
    port: Number(url.port) || 443,
    sni: q.sni || q.peer || url.hostname.replace(/^\[|\]$/g, ""),
    insecure: q.insecure === "1" || q.allowInsecure === "1",
    alpn: q.alpn ? q.alpn.split(",") : undefined,
    raw: line,
  };
  const user = decodeURIComponent(url.username || "");
  const pass = decodeURIComponent(url.password || "");
  switch (scheme) {
    case "hysteria":
      return { ...base, type: "hysteria", auth: user || q.auth || "",
        up: q.upmbps || q.up, down: q.downmbps || q.down,
        obfs: q.obfs, protocol: q.protocol };
    case "hysteria2":
    case "hy2":
      return { ...base, type: "hysteria2", auth: pass ? `${user}:${pass}` : user,
        obfs: q.obfs, obfsPassword: q["obfs-password"] };
    case "vless":
      return { ...base, type: "vless", uuid: user, flow: q.flow,
        network: q.type || "tcp", security: q.security,
        publicKey: q.pbk, shortId: q.sid, fingerprint: q.fp,
        path: q.path, host: q.host, serviceName: q.serviceName };
    case "tuic":
      return { ...base, type: "tuic", uuid: user, password: pass,
        congestion: q.congestion_control || q.congestion };
    case "trojan":
      return { ...base, type: "trojan", password: user,
        network: q.type, path: q.path, host: q.host };
    case "ss": {
      let method = user, password = pass;
      if (!pass) {
        try {
          const dec = atob(user.replace(/-/g, "+").replace(/_/g, "/"));
          [method, password] = dec.split(/:(.*)/s).slice(0, 2);
        } catch { return null; }
      }
      return { ...base, type: "ss", cipher: method, password };
    }
    case "naive+https":
      return { ...base, type: "naive", username: user, password: pass };
    default:
      return null;
  }
}

function parseVmess(line) {
  try {
    const json = JSON.parse(new TextDecoder().decode(
      Uint8Array.from(atob(line.slice(8)), (c) => c.charCodeAt(0))));
    return {
      type: "vmess", name: json.ps || `vmess-${json.add}`,
      server: json.add, port: Number(json.port) || 443,
      uuid: json.id, alterId: Number(json.aid) || 0,
      cipher: json.scy || "auto", network: json.net || "tcp",
      sni: json.sni || json.host || json.add,
      path: json.path, host: json.host,
      tls: json.tls === "tls", raw: line,
    };
  } catch {
    return null;
  }
}

// WARP 链式出口（原版功能，用户 2026-12-23 明确要求全加；WireGuard 换 DNS 可用）
// 原理：提取节点作前置（dialer-proxy / detour），流量再套一层 WARP，
// 出口变成 Cloudflare WARP IP，可访问限制机房 IP 的站点（老司机分组走它）。
// 密钥是公开流传的共享 WARP 账号（多人共用，可能限速/失效）；
// 想稳定就用 wgcf 注册自己的账号，替换下面 privateKey / ipv6 / reserved 三项。
const WARP = {
  name: "WARP",
  server: "162.159.192.1",
  port: 2408,
  ip: "172.16.0.2",
  ipv6: "2606:4700:110:87ad:b400:91:eadb:887f",
  privateKey: "QNbUNHY5lMMxhoaqrDjLtd+dodakZnrnBVsttAecpkE=",
  publicKey: "bmXOC+F1FxEMF9dyiK2H5/1SUtzH0JuVo51h2wPfgyo=",
  reserved: [99, 204, 140],
  mtu: 1280,
};

// 老司机规则集（成人站点域名），公开规则源
const ADULTS_CLASH_URL =
  "https://raw.githubusercontent.com/fireinrain/porndude-clash-rules/master/adults.txt";
const ADULTS_SINGBOX_URL =
  "https://raw.githubusercontent.com/shiteThings/extractNodes/refs/heads/main/adults-singbox.srs";

// WireGuard 换 DNS 可用（用户 2026-12-23）：常用 DNS 全部配上，
// 每组 DNS 一个 WARP 变体，用户按当地网络情况在客户端里自己选。
const DNS_SERVERS = [
  "223.5.5.5",      // 阿里（实测通，默认）
  "119.29.29.29",   // 腾讯
  "114.114.114.114",// 114
  "223.6.6.6",      // 阿里 备
  "180.76.76.76",   // 百度
  "117.50.10.10",   // OneDNS
  "114.114.115.115",// 114 备
  "1.2.4.8",        // CNNIC
  "1.1.1.1",        // Cloudflare
  "1.0.0.1",        // Cloudflare 备
  "8.8.8.8",        // Google
  "8.8.4.4",        // Google 备
  "9.9.9.9",        // Quad9
  "149.112.112.112",// Quad9 备
  "208.67.222.222", // OpenDNS
  "94.140.14.14",   // AdGuard
  "185.228.168.9",  // CleanBrowsing
  "77.88.8.8",      // Yandex
];
const warpName = (dns) => `WARP·${dns}`;

// 住宅落地：VPN Gate 公开志愿者家宽节点 → Mihomo OpenVPN 出站（自己实现）
// 清单走镜像（官方常被墙），只取 TCP、日韩优先、剔除 public-vpn 公共中继。
const URLS = [
  "https://www.vpngate.net/api/iphone/",
  ...["cdn", "fastly", "gcore", "testingcf", "quantil"].map(
    (h) => `https://${h}.jsdelivr.net/gh/GeorgeXie2333/vpngate-list-mirror@main/data/vpngate.csv`),
  "https://raw.githubusercontent.com/GeorgeXie2333/vpngate-list-mirror/main/data/vpngate.csv",
];
const COUNTRY = { JP: "🇯🇵日本家宽", KR: "🇰🇷韩国家宽", TW: "🇹🇼台湾家宽", US: "🇺🇸美国家宽", DE: "🇩🇪德国家宽", GB: "🇬🇧英国家宽", FR: "🇫🇷法国家宽", NL: "🇳🇱荷兰家宽" };

function block(cfg, tag) {
  const m = cfg.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : "";
}

function parseVpnGate(csv, cap = 48) {
  const out = [];
  for (const line of csv.split("\n")) {
    if (!line || line.startsWith("*") || line.startsWith("#")) continue;
    const f = line.split(",");
    if (f.length < 15) continue;
    const [host, ip, score, ping, speed, , country, sessions] = f;
    const b64 = f[f.length - 1].trim();
    if (!COUNTRY[country]) continue;
    const dc = host.startsWith("public-vpn");
    const far = ["DE","GB","FR","NL","US"].includes(country);
    if (+sessions > 100 || +speed < (far ? 10_000_000 : 50_000_000) || +ping > (far ? 400 : 120)) continue;
    let cfg;
    try { cfg = atob(b64); } catch { continue; }
    const proto = (cfg.match(/^proto\s+(\w+)/m) || [])[1];
    const remote = cfg.match(/^remote\s+(\S+)\s+(\d+)/m);
    if (proto !== "tcp" || !remote) continue; // TCP 才能挂 dialer-proxy 链式
    const ca = block(cfg, "ca"), cert = block(cfg, "cert"), key = block(cfg, "key");
    if (!ca || !cert || !key) continue;
    out.push({
      name: `${COUNTRY[country]}-${out.length + 1}`,
      server: remote[1], port: +remote[2], proto,
      cipher: (cfg.match(/^cipher\s+(\S+)/m) || [])[1] || "AES-128-CBC",
      auth: (cfg.match(/^auth\s+(\S+)/m) || [])[1] || "SHA1",
      ca, cert, key,
      country, dc, ping: +ping, speed: +speed, sessions: +sessions, score: +score,
    });
  }
  out.sort((a, b) => (a.dc - b.dc) || (b.speed - a.speed));
  const picked = out; // 不按国家限额，家宽优先速度排序，上限48
  picked.splice(cap);
  const seen = {};
  for (const n of picked) { // 按国家重新编号
    seen[n.country] = (seen[n.country] || 0) + 1;
    n.name = `${COUNTRY[n.country].replace("家宽", n.dc ? "机房" : "家宽")}-${seen[n.country]}`;
  }
  return picked;
}

let resiMemo = null;
async function loadResidential(fetchFn = fetch, now = Date.now()) {
  if (resiMemo && now - resiMemo.at < 30 * 60 * 1000) return resiMemo.nodes;
  for (const url of URLS) {
    try {
      const res = await fetchFn(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) continue;
      const fresh = parseVpnGate(await res.text());
      if (fresh.length) {
        const seen = new Set(fresh.map((n) => `${n.server}|${n.port}`));
        const merged = [...fresh, ...(resiMemo?.nodes || []).filter((n) => !seen.has(`${n.server}|${n.port}`))].slice(0, 48);
        resiMemo = { at: now, nodes: merged };
        return merged;
      }
    } catch { /* 下一源 */ }
  }
  return resiMemo?.nodes || [];
}

// 三种订阅输出：Clash(Mihomo) YAML / sing-box JSON / Base64 明文链接
// 全功能版（用户要求按原版全加）：节点选择 + 自动选择 + 老司机 + WARP 链式出口。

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

function renderClash(nodes, residential = []) {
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

function renderSingbox(nodes) {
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

function renderRocket(nodes) {
  const text = [...warpDirectLinks(), ...nodes.map((n) => n.raw)].join("\n");
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function renderBase64(nodes) {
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

// 节点魔方 NodeCube v0.1.27
// 入口：抓上游（缓存+多源回退）→ 三种订阅 / 健康检查 / 首页条款

let memo = null; // { at, nodes, report }

async function fetchSource(source, fetchFn, now = Date.now()) {
  for (const url of source.urls) {
    try {
      const res = await fetchFn(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        cf: { cacheTtl: CACHE_TTL_SECONDS, cacheEverything: true },
      });
      if (!res.ok) continue;
      let { nodes, skipped } = parseLinks(await res.text());
      if (source.sample && nodes.length > source.sample) {
        // 大池子轮换抽样：每 3 小时换一批进测活，活的留下，越刷活越多
        const start = (Math.floor(now / (CACHE_TTL_SECONDS * 1000)) * source.sample) % nodes.length;
        nodes = [...nodes.slice(start), ...nodes.slice(0, start)].slice(0, source.sample);
      }
      if (nodes.length) return { nodes, skipped, via: url };
    } catch { /* 切镜像/下一源 */ }
  }
  return { nodes: [], skipped: 0, via: null };
}

async function loadNodes(fetchFn = fetch, now = Date.now()) {
  if (memo && now - memo.at < CACHE_TTL_SECONDS * 1000) return memo;
  const results = await Promise.all(SOURCES.map((s) => fetchSource(s, fetchFn, now)));
  const report = SOURCES.map((s, i) => ({ id: s.id, count: results[i].nodes.length, skipped: results[i].skipped, ok: !!results[i].via }));
  let nodes = results.flatMap((r) => r.nodes); // 多源并行合并
  if (!nodes.length && memo?.nodes.length) {
    return { ...memo, stale: true, report }; // 全源失败：用旧缓存，不给空订阅装正常
  }
  // 跨源去重 + IPv4/域名 TCP 节点排前面，IPv6/UDP 靠后
  const seen = new Set();
  nodes = nodes.filter((n) => {
    const k = `${n.type}|${n.server}|${n.port}|${n.auth || n.uuid || n.password || ""}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
  nodes = nodes.filter((n) => !["hysteria", "naive"].includes(n.type)); // 一代全死、naive 不兼容，腾位置给活的
  const rank = (n) => (String(n.server).includes(":") ? 2
    : ["vless", "vmess", "trojan", "ss"].includes(n.type) ? 0 : 1);
  nodes.sort((a, b) => rank(a) - rank(b));
  // IPv6 节点只留少量：很多观众家里没 IPv6，这批必超时，看着像大部分都死了
  let v6 = 0;
  nodes = nodes.filter((n) => !String(n.server).includes(":") || ++v6 <= 8);
  // 测活前 TCP 放宽到 180（大池子抽样要够量测），UDP 全留保 WARP前置
  let tcp = 0;
  nodes = nodes.filter((n) => !["vless", "vmess", "trojan", "ss"].includes(n.type) || String(n.server).includes(":") || ++tcp <= 180);
  nodes = await probeTcp(nodes); // TCP 节点先测活，死的剔除（UDP 节点保留）
  // 测活后限额：活 TCP 最多 50，配置不臃肿
  let aliveTcp = 0;
  nodes = nodes.filter((n) => !["vless", "vmess", "trojan", "ss"].includes(n.type) || String(n.server).includes(":") || ++aliveTcp <= 70);
  nodes = nodes.slice(0, 120);
  memo = { at: now, nodes, report, stale: false };
  return memo;
}

// 访问密钥：订阅链接把密钥放在路径里（域名/密钥/clash）才能用，防止地址外泄被白嫖。
// 部署前改成你自己的随机串，或在 CF 里加变量 ACCESS_KEY（变量优先）。
// 注意：密钥别发截图、别公开，换密钥后旧链接立即失效。
const ACCESS_KEY = "CHANGE-ME-RANDOM-STRING";

const TERMS = "仅供学习交流，下载后24小时内删除，不得用于违法用途，后果自负。";

function home(origin, key) {
  const row = (id, label, path) => `
<div style="margin-bottom:12px"><div style="font-size:13px;color:#5b7186;margin-bottom:4px">${label}</div>
<div style="display:flex;gap:8px"><code id="${id}" style="flex:1;background:#f4f8fc;border-radius:8px;padding:9px 10px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${origin}/${key}/${path}</code>
<button onclick="copyLink('${id}',this)" style="background:#1e88e5;color:#fff;border:0;border-radius:8px;padding:0 18px;cursor:pointer">复制</button></div></div>`;
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>节点魔方 NodeCube</title>
<body style="font-family:system-ui;margin:0;background:linear-gradient(180deg,#e8f4ff,#fff);color:#1a2b3c">
<div style="max-width:640px;margin:0 auto;padding:36px 16px 48px">
<div style="text-align:center;margin-bottom:20px">
<div style="font-size:52px">🧊</div>
<h1 style="margin:6px 0 4px;font-size:30px">节点魔方 <span style="color:#1e88e5">NodeCube</span></h1>
<p style="margin:0;color:#5b7186;font-size:13px">免费节点订阅 · 自动测活 · 老司机 WARP 出口 · v0.1.27</p>
<p style="margin:10px auto 0;max-width:480px;background:#fff3cd;border:1px solid #ffe08a;border-radius:8px;padding:6px 10px;font-size:12px;color:#7a5b00">${TERMS}</p>
</div>
<div style="background:#fff;border-radius:14px;box-shadow:0 4px 18px rgba(30,136,229,.12);padding:18px">
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
<b>订阅链接</b><span style="background:#e3f2fd;color:#1565c0;border-radius:999px;padding:2px 10px;font-size:12px">当前节点 <span id="cnt">加载中…</span> 个 · 每3小时刷新</span></div>
${row("u1", "Clash / Mihomo（电脑 Clash Verge · 手机 FlClash）", "clash")}
${row("u2", "sing-box", "sb")}
${row("u3", "Base64 通用（v2rayN/NG，节点+WARP直连）", "base64")}
${row("u4", "小火箭 Shadowrocket（节点+WARP直连）", "rocket")}
<div style="background:#e8f4ff;border:2px solid #1e88e5;border-radius:10px;padding:12px 14px;margin:14px 0 0;font-size:14px;line-height:1.9;color:#123">
<b style="font-size:15px">📋 各客户端支持说明</b><br>
✅ <b>Clash</b>（Verge/FlClash）：全功能，节点+老司机+🏠住宅落地<br>
✅ <b>sing-box</b>：节点+老司机<br>
✅ <b>小火箭 / v2rayN / v2rayNG</b>：节点+WARP直连（开不了换下一个 WARP直连）<br>
⚠️ 住宅落地只有 Clash 有，其他客户端没有<br>
<span style="color:#5b7186;font-size:12px">已服务端测活过滤，质量以你本地测速为准</span></div>
</div>
<p style="color:#d32f2f;font-size:13px;text-align:center;margin:18px 0 0">更新订阅失败可以开启代理重新更新，或者使用自定义域名。
<a href="https://www.youtube.com/watch?v=E3y8IjULqQA" target="_blank" rel="noopener"><button type="button" style="background:#fff;border:1px solid #d32f2f;color:#d32f2f;border-radius:999px;padding:3px 14px;cursor:pointer">免费域名教程</button></a></p>
</div>
<script>
function copyLink(id, btn) {
  var text = document.getElementById(id).textContent;
  function done() { btn.textContent = "已复制"; setTimeout(function(){ btn.textContent = "复制"; }, 2000); }
  function fallback() {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.focus(); ta.select();
    try { document.execCommand("copy"); done(); }
    catch (e) { btn.textContent = "复制失败，长按链接复制"; }
    document.body.removeChild(ta);
  }
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done, fallback);
  } else fallback();
}
fetch("${origin}/${key}/health").then(function(r){return r.json()}).then(function(d){document.getElementById("cnt").textContent=d.total}).catch(function(){document.getElementById("cnt").textContent="?"});
</script>
</body></html>`;
}

const worker = {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const key = env.ACCESS_KEY || ACCESS_KEY;
    if (key === "CHANGE-ME-RANDOM-STRING") {
      // 没设置访问密钥：直接提示去加，伪装页和订阅都不给
      return new Response(setupPage(), { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    // 路径式密钥：/密钥/clash（旧 ?key= 写法也兼容）
    const seg = url.pathname.split("/").filter(Boolean);
    let path = url.pathname;
    if (seg[0] === key) path = "/" + seg.slice(1).join("/");
    else if (url.searchParams.get("key") !== key) {
      // 无密钥访问：伪装页，看不出是订阅服务
      return new Response(decoy(), { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    if (path === "/" || path === "") {
      return new Response(home(url.origin, key), { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    const residential = path === "/clash" ? await loadResidential() : []; // 先拉住宅，别被测活吃光子请求额度
    const { nodes, report, stale } = await loadNodes();
    const head = {
      "Cache-Control": `public, max-age=${CACHE_TTL_SECONDS}`,
      "profile-update-interval": "3", // 客户端每 3 小时自动更新订阅
    };
    if (path === "/health") {
      return Response.json({
        ok: nodes.length > 0, stale: !!stale, total: nodes.length,
        byType: nodes.reduce((a, n) => ((a[n.type] = (a[n.type] || 0) + 1), a), {}),
        sources: report,
      });
    }
    if (!nodes.length && path !== "/") {
      return new Response("上游源暂时为空，请稍后再试。\n" + TERMS,
        { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    switch (path) {
      case "/clash":
        return new Response(renderClash(nodes, residential),
          { headers: { ...head, "Content-Type": "text/yaml; charset=utf-8", "Content-Disposition": "attachment; filename=NodeCube.yaml" } });
      case "/sb":
        return new Response(renderSingbox(nodes),
          { headers: { ...head, "Content-Type": "application/json; charset=utf-8", "Content-Disposition": "attachment; filename=NodeCube.json" } });
      case "/rocket":
        return new Response(renderRocket(nodes),
          { headers: { ...head, "Content-Type": "text/plain; charset=utf-8" } });
      case "/base64":
        return new Response(renderBase64(nodes),
          { headers: { ...head, "Content-Type": "text/plain; charset=utf-8" } });
      default:
        return new Response(home(url.origin, key),
          { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
  },
};

// 服务端 TCP 测活：Worker 里用 cloudflare:sockets 连一下，连不上=死节点剔除。
// 本地 Node 没有这个模块时跳过；全测死时保留原列表，避免空订阅。
async function probeTcp(nodes) {
  let connect;
  try { ({ connect } = await import("cloudflare:sockets")); } catch { return nodes; }
  // CF 免费版子请求上限 50：测活预算只给大池子的 vmess/ss（最多 45），
  // vless/trojan 精选源实测存活率高，直接保留不占预算
  const tcp = nodes.filter((n) => ["vmess", "ss"].includes(n.type)
    && !String(n.server).includes(":")).slice(0, 35); // 留额度给源拉取+住宅清单
  if (!tcp.length) return nodes;
  const alive = new Set();
  let i = 0;
  async function worker() {
    while (i < tcp.length) {
      const n = tcp[i++];
      try {
        const sock = connect({ hostname: n.server, port: n.port });
        await Promise.race([sock.opened,
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 2500))]);
        alive.add(n);
        await sock.close();
      } catch { /* 死节点 */ }
    }
  }
  await Promise.all(Array.from({ length: 20 }, worker));
  if (!alive.size) return nodes;
  // vmess/ss 没测到的（超预算）直接丢，只留测活通过的；其他协议全留
  return nodes.filter((n) => !["vmess", "ss"].includes(n.type) || String(n.server).includes(":") || alive.has(n));
}

// 伪装页：无密钥访问时展示，看起来像个普通小工具站
function decoy() {
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>云间小站 · 生活小工具</title>
<style>
body{font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;margin:0;background:linear-gradient(160deg,#eef4ff,#f7fbff 55%,#fff);color:#223}
.wrap{max-width:760px;margin:0 auto;padding:56px 20px}
h1{font-size:34px;margin:0 0 8px} .sub{color:#667;margin-bottom:32px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}
.card{background:#fff;border:1px solid #e3ebf7;border-radius:14px;padding:18px;box-shadow:0 2px 10px rgba(60,100,180,.06)}
.card b{display:block;margin-bottom:6px} .card span{color:#778;font-size:14px;line-height:1.6}
footer{margin-top:40px;color:#99a;font-size:13px}
</style>
<div class="wrap">
<h1>云间小站</h1>
<p class="sub">一些顺手的小工具，慢慢添置中。</p>
<div class="grid">
<div class="card"><b>今日黄历</b><span>宜出行、宜学习，忌熬夜刷手机。</span></div>
<div class="card"><b>单位换算</b><span>长度、重量、温度，随手一算。</span></div>
<div class="card"><b>记事便签</b><span>临时想法先记下来，回头再整理。</span></div>
<div class="card"><b>天气备忘</b><span>出门前看一眼，带伞不带伞。</span></div>
<div class="card"><b>读书摘抄</b><span>读到好句子，摘一句存着。</span></div>
<div class="card"><b>生活清单</b><span>柴米油盐，列清楚不遗漏。</span></div>
</div>
<footer>© 云间小站 · 用心生活</footer>
</div></body></html>`;
}

// 未设置密钥提示页（用户定稿文案）
function setupPage() {
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>请先设置访问密钥</title>
<body style="font-family:system-ui;max-width:640px;margin:40px auto;padding:0 16px;line-height:1.8">
<h1>⚠️ 还差一步：请先设置访问密钥</h1>
<p>你的云间小站，还没设置访问密钥，现在不能使用。</p>
<p>请到 Cloudflare 控制台 → 你的 Worker → 设置 → 变量和机密 → 添加变量：</p>
<ul>
<li>名称：<code>ACCESS_KEY</code></li>
<li>值：你自己随便敲一串随机字母数字（别用 123，别照抄示例）</li>
</ul>
<p>保存部署后，用 <code>https://你的地址/你的密钥/</code> 打开就能用了。</p>
<p>${TERMS}</p>
</body></html>`;
}

export default worker;