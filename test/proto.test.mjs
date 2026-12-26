// 本地原型测试：假节点验证三种输出 + 回退逻辑（不含真实凭据）
import assert from "node:assert";
import { parseLinks, decodeMaybeBase64 } from "../src/parse.js";
import { renderClash, renderSingbox, renderBase64 } from "../src/render.js";
import worker, { loadNodes } from "../src/worker.js";

const FIXTURE = [
  "hysteria://example.com:443?auth=demoauth&sni=example.com&insecure=1&upmbps=50&downmbps=100#HY-demo",
  "hy2://demopass@example.net:8443?sni=example.net&insecure=1#HY2-demo",
  "vless://11111111-2222-3333-4444-555555555555@example.org:443?security=reality&sni=www.example.com&pbk=DEMOPBK&sid=ab12&fp=chrome&type=tcp&flow=xtls-rprx-vision#VLESS-demo",
  "tuic://11111111-2222-3333-4444-555555555555:demopass@tuic.example.com:443?sni=tuic.example.com&congestion_control=bbr&alpn=h3#TUIC-demo",
  "wireguard://should-be-dropped",
  "not-a-link",
].join("\n");

const { nodes, skipped } = parseLinks(FIXTURE);
assert.equal(nodes.length, 4, "4 个支持协议");
assert.equal(skipped, 2, "WireGuard 与垃圾行被丢弃");

const clash = renderClash(nodes);
assert.ok(clash.includes("节点选择") && clash.includes("自动选择"));
assert.ok(clash.includes("老司机") && clash.includes("type: wireguard"), "老司机+WARP 已加");
assert.ok(clash.includes("dialer-proxy: WARP前置"), "WARP 链式前置");
for (const d of ["1.1.1.1","1.0.0.1","8.8.8.8","8.8.4.4","9.9.9.9","149.112.112.112","208.67.222.222","94.140.14.14","185.228.168.9","77.88.8.8","223.5.5.5","223.6.6.6","119.29.29.29","180.76.76.76","114.114.114.114","114.114.115.115","1.2.4.8","117.50.10.10"])
  assert.ok(clash.includes(`WARP·${d}`), `Clash DNS 变体 ${d}`);
assert.ok(clash.includes("RULE-SET,adults,老司机"), "adults 规则指向老司机");
assert.ok(clash.includes("24小时内删除"), "带使用条款");
assert.ok(clash.includes("reality-opts"), "Reality 字段保留");

const sb = JSON.parse(renderSingbox(nodes));
const types = sb.outbounds.map((o) => o.type);
assert.deepEqual(types.slice(0, 2), ["selector", "urltest"]);
assert.ok(types.includes("hysteria2") && types.includes("vless"));
assert.equal(sb.endpoints[0].type, "wireguard", "sing-box WARP endpoint");
assert.equal(sb.endpoints[0].detour, "WARP前置", "sing-box WARP detour 前置");
assert.equal(sb.endpoints.length, 18, "sing-box 18 组 DNS 变体");
assert.equal(sb.dns.servers.length, 18, "sing-box DNS 全部配上");
assert.ok(sb.outbounds.some((o) => o.tag === "老司机"), "sing-box 老司机分组");
assert.ok(sb.route.rules.some((r) => r.outbound === "老司机"), "sing-box adults 路由");

const b64 = renderBase64(nodes);
assert.equal(decodeMaybeBase64(b64).split("\n").length, 36); // 32 WARP直连 + 4 节点

// 回退：第一源空、第二源有节点 → 用第二源；全空 → 503 语义（nodes 空）
const fakeFetch = async (url) => ({
  ok: true,
  text: async () => (url.includes("sub_raw") ? "" : FIXTURE),
});
const loaded = await loadNodes(fakeFetch, Date.now() + 10_000_000);
assert.equal(loaded.nodes.length, 3, "空源自动回退到下一源（hysteria一代已过滤）");
assert.equal(loaded.report[0].count, 0);

// 访问密钥：无密钥/错密钥 403，带对密钥才放行（首页不抓上游也先验密钥）
const setupRes = await worker.fetch(new Request("https://x.example/"));
assert.ok((await setupRes.text()).includes("请先设置访问密钥"), "没加密钥提示去加");
const decoyRes = await worker.fetch(new Request("https://x.example/"), { ACCESS_KEY: "testkey123" });
assert.equal(decoyRes.status, 200, "无密钥给伪装页");
assert.ok((await decoyRes.text()).includes("云间小站"), "伪装页内容");
assert.ok(!(await (await worker.fetch(new Request("https://x.example/clash?key=wrong"), { ACCESS_KEY: "testkey123" })).text()).includes("proxies"), "错密钥不给订阅");
assert.equal((await worker.fetch(new Request("https://x.example/?key=testkey123"), { ACCESS_KEY: "testkey123" })).status, 200, "旧 ?key= 兼容");
assert.equal((await worker.fetch(new Request("https://x.example/testkey123/"), { ACCESS_KEY: "testkey123" })).status, 200, "路径式密钥放行");
assert.ok(!(await (await worker.fetch(new Request("https://x.example/wrong/clash"), { ACCESS_KEY: "testkey123" })).text()).includes("proxies"), "路径错密钥不给订阅");

console.log("ALL TESTS PASS: parse/render/fallback/access-key");
