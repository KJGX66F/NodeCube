// 住宅落地：VPN Gate 公开志愿者家宽节点 → Mihomo OpenVPN 出站（自己实现）
// 清单走镜像（官方常被墙），只取 TCP、日韩优先、剔除 public-vpn 公共中继。
const URLS = [
  ...["cdn", "fastly", "gcore", "testingcf", "quantil"].map(
    (h) => `https://${h}.jsdelivr.net/gh/GeorgeXie2333/vpngate-list-mirror@main/data/vpngate.csv`),
  "https://raw.githubusercontent.com/GeorgeXie2333/vpngate-list-mirror/main/data/vpngate.csv",
  "https://www.vpngate.net/api/iphone/",
];
const COUNTRY = { JP: "🇯🇵日本家宽", KR: "🇰🇷韩国家宽", TW: "🇹🇼台湾家宽", US: "🇺🇸美国家宽", DE: "🇩🇪德国家宽", GB: "🇬🇧英国家宽", FR: "🇫🇷法国家宽", NL: "🇳🇱荷兰家宽" };

function block(cfg, tag) {
  const m = cfg.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : "";
}

export function parseVpnGate(csv, cap = 40) {
  const out = [];
  for (const line of csv.split("\n")) {
    if (!line || line.startsWith("*") || line.startsWith("#")) continue;
    const f = line.split(",");
    if (f.length < 15) continue;
    const [host, ip, score, ping, speed, , country, sessions] = f;
    const b64 = f[f.length - 1].trim();
    if (!COUNTRY[country] || host.startsWith("public-vpn")) continue;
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
      country, ping: +ping, speed: +speed, sessions: +sessions, score: +score,
    });
  }
  out.sort((a, b) => b.speed - a.speed);
  const quota = { JP: 10, KR: 10, TW: 3, US: 3, DE: 4, GB: 4, FR: 3, NL: 3 }; // 日韩各半，别让日本占满
  const picked = [];
  for (const c of ["JP", "KR", "DE", "GB", "FR", "NL", "TW", "US"]) picked.push(...out.filter((n) => n.country === c).slice(0, quota[c]));
  picked.splice(cap);
  const seen = {};
  for (const n of picked) { // 按国家重新编号
    seen[n.country] = (seen[n.country] || 0) + 1;
    n.name = `${COUNTRY[n.country]}-${seen[n.country]}`;
  }
  return picked;
}

let resiMemo = null;
export async function loadResidential(fetchFn = fetch, now = Date.now()) {
  if (resiMemo && now - memo.at < 3 * 60 * 60 * 1000) return resiMemo.nodes;
  for (const url of URLS) {
    try {
      const res = await fetchFn(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) continue;
      const nodes = parseVpnGate(await res.text());
      if (nodes.length) { resiMemo = { at: now, nodes }; return nodes; }
    } catch { /* 下一源 */ }
  }
  return resiMemo?.nodes || [];
}
