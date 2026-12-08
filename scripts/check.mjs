import path from "node:path";
import { fileURLToPath } from "node:url";
import { generate } from "./generate.mjs";
import { verify } from "./verify.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const samples = ["memory", "command", "custom"];

for (const name of samples) {
  const dir = await generate(path.join(root, "examples", `${name}.json`), path.join(root, "out", name));
  const result = await verify(dir);
  console.log(`${name}: 可加载 ${result.id}，读参数 ${result.readSteps} 步，首帧 ${result.tx} 字节`);
}
