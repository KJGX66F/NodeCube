// 上游源清单：只放公开提取源的明文/Base64 输出，不抄任何项目代码。
// 每源带 jsDelivr 镜像；多源合并去重，IPv4+TCP 节点排前面（国内直连优先）。
export const SOURCES = [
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

export const CACHE_TTL_SECONDS = 3 * 60 * 60; // 3 小时刷一次上游
