// 节点魔方 NodeCube v0.1.27
// 入口：抓上游（缓存+多源回退）→ 三种订阅 / 健康检查 / 首页条款
import { SOURCES, CACHE_TTL_SECONDS } from "./sources.js";
import { parseLinks } from "./parse.js";
import { renderClash, renderSingbox, renderBase64, renderRocket } from "./render.js";
import { loadResidential } from "./residential.js";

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

export async function loadNodes(fetchFn = fetch, now = Date.now()) {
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

export default {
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
