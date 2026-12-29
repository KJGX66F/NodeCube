// 把 src/ 四个主题文件打包成单文件（手动复制部署版），不改逻辑
import { readFileSync, writeFileSync } from "node:fs";

const strip = (f) => readFileSync(new URL(f, import.meta.url), "utf8")
  .replace(/^import[\s\S]*?;\n/gm, "")
  .replace(/^export default \{/m, "const worker = {")
  .replace(/^export (const|function|async function)/gm, "$1");

const body = [
  "// 节点魔方 NodeCube v0.1.27（单文件手动复制版）",
  "// 仅供学习交流，下载后24小时内删除，不得用于违法用途，后果自负。",
  strip("./src/sources.js"),
  strip("./src/parse.js"),
  strip("./src/warp.js"),
  strip("./src/residential.js"),
  strip("./src/render.js"),
  strip("./src/worker.js"),
  "export default worker;",
].join("\n");

writeFileSync(new URL("./dist/worker-single.js", import.meta.url), body);
console.log("dist/worker-single.js bytes:", body.length);
