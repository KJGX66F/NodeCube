# 节点魔方 NodeCube

免费节点订阅转换器：部署到你自己的 Cloudflare Worker，自动抓取公开免费节点、服务端测活过滤，转成 Clash / sing-box / Base64 / 小火箭四种订阅。含老司机分组与 WARP 链式出口（18 组 DNS 自选）、🏠日韩家宽住宅落地（Clash 专属）、访问密钥、伪装页。

> 使用条款：仅供学习交流，下载后24小时内删除，不得用于违法用途，后果自负。

## 功能

- 多源聚合免费节点（ChromeGo 提取源 + IPv4 TCP 源），每 3 小时自动刷新
- 服务端 TCP 测活，死节点直接剔除，订阅里基本都是活的
- 四种订阅：`/密钥/clash`（Clash/Mihomo 全功能）、`/密钥/sb`（sing-box 节点+老司机）、`/密钥/base64`（v2rayN/NG 节点+WARP直连）、`/密钥/rocket`（小火箭 节点+WARP直连）
- 🏠住宅落地（Clash 专属）：日本/韩国家宽各 12 个，链式前置+住宅自动测速，默认关闭；活率有波动，速度常态 10-30Mbps，图纯不图快；客户端内核要新（Clash Verge/FlClash 最新版）
- WARP直连（小火箭/v2rayN/NG）：32 个端点带 AmneziaWG 混淆，开不了就换下一个
- 老司机分组 + WARP 链式出口，18 组常用 DNS 全部配上，按当地网络自选，还有「老司机自动」自动挑最快的
- 访问密钥保护：没带密钥打开是伪装页，看不出是订阅服务
- 不用服务器、不用绑卡，Cloudflare 免费额度足够

## 部署方法一：手动部署（推荐）

1. 打开 [单文件代码](https://raw.githubusercontent.com/KJGX66F/NodeCube/main/dist/worker-single.js)，全选复制
2. Cloudflare 控制台 → Workers 和 Pages → 创建 → 创建 Worker
3. 名字自己随便敲一串无意义的字母数字，**别照抄任何示例，别带 node/clash/free/vpn 这些词**
4. 部署后点「编辑代码」，删掉默认代码，粘贴刚才复制的，再点部署
5. Worker 设置 → 变量和机密 → 添加变量：名称 `ACCESS_KEY`，值填你自己的随机串（这就是你的访问密钥，别用 123 这种）
6. 打开 `https://你的地址/你的密钥/`，看到节点魔方首页就是成功，点复制按钮把订阅链接导入 Clash Verge / FlClash

## 部署方法二：一键部署

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/KJGX66F/NodeCube)

点按钮按提示连接 GitHub 和 Cloudflare，项目名同样改成自己的随机串。部署完别忘了加变量 `ACCESS_KEY`（见上面第 5 步），不加的话密钥是代码里的占位符，等于没保护。

## 使用

- 电脑推荐 Clash Verge，手机推荐 FlClash，导入 `/密钥/clash` 链接
- 节点选择默认「自动选择」，老司机默认「老司机自动」
- workers.dev 域名在部分网络拉不到订阅时，绑一个自己的自定义域名（子域名也用随机串），或先开代理再导入
- 换密钥：改变量 `ACCESS_KEY` 的值，旧链接立即失效

## 说明

- 节点来自公开上游源，质量与可用性以你本地客户端测速为准
- WARP 使用公开共享账号，可能限速；想稳定可用 wgcf 注册自己的账号，替换 `src/warp.js` 里的 privateKey / ipv6 / reserved 三项
- 本项目为独立实现，未复制任何同类项目代码

## 使用条款

仅供学习交流，下载后24小时内删除，不得用于违法用途，后果自负。

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=KJGX66F/NodeCube&type=Date)](https://star-history.com/#KJGX66F/NodeCube&Date)
