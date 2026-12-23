// WARP 链式出口（原版功能，用户 2026-12-23 明确要求全加；WireGuard 换 DNS 可用）
// 原理：提取节点作前置（dialer-proxy / detour），流量再套一层 WARP，
// 出口变成 Cloudflare WARP IP，可访问限制机房 IP 的站点（老司机分组走它）。
// 密钥是公开流传的共享 WARP 账号（多人共用，可能限速/失效）；
// 想稳定就用 wgcf 注册自己的账号，替换下面 privateKey / ipv6 / reserved 三项。
export const WARP = {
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
export const ADULTS_CLASH_URL =
  "https://raw.githubusercontent.com/fireinrain/porndude-clash-rules/master/adults.txt";
export const ADULTS_SINGBOX_URL =
  "https://raw.githubusercontent.com/shiteThings/extractNodes/refs/heads/main/adults-singbox.srs";

// WireGuard 换 DNS 可用（用户 2026-12-23）：常用 DNS 全部配上，
// 每组 DNS 一个 WARP 变体，用户按当地网络情况在客户端里自己选。
export const DNS_SERVERS = [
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
export const warpName = (dns) => `WARP·${dns}`;
