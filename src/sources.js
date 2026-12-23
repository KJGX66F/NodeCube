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
    id: "tssf",
    label: "大池子源 E（VMess 200 个，轮换抽样测活）",
    sample: 150, // 每轮抽 60 个进测活，3 小时换一批，活的留下
    urls: [
      "https://raw.githubusercontent.com/ts-sf/fly/main/v2",
      "https://cdn.jsdelivr.net/gh/ts-sf/fly@main/v2",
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
