// 分享链接解析：hysteria / hy2 / vless / tuic / naive+https / trojan / ss
// 只做标准 URI 解析，输出统一节点对象；认不出的行直接跳过并计数。

const SUPPORTED = new Set([
  "hysteria", "hysteria2", "hy2", "vless", "vmess", "tuic",
  "trojan", "ss", "naive+https",
]);

export function decodeMaybeBase64(text) {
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

export function parseLinks(text) {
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
