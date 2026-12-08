// 用和软件相同的方式执行 extension.js，确认它能加载，并且读写帧符合这条协议。
import { readFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

export async function verify(dir) {
  const source = await readFile(path.join(dir, "extension.js"), "utf8");
  const answers = JSON.parse(await readFile(path.join(dir, "answers.json"), "utf8"));
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox, { filename: path.join(dir, "extension.js") });
  const Ext = sandbox.Extension || sandbox.globalThis.Extension;
  if (typeof Ext !== "function") throw new Error("脚本没有 Extension 类");
  const ext = new Ext();
  if (typeof ext.getInfo !== "function" || typeof ext.plan !== "function" || typeof ext.encode !== "function") {
    throw new Error("扩展缺少 getInfo、plan 或 encode");
  }
  const info = ext.getInfo();
  checkInfo(info);
  const readSteps = ext.plan({ operation: "readParameters", args: { id: 1 } });
  if (!Array.isArray(readSteps) || !readSteps.length) throw new Error("readParameters 没有组出读取步骤");
  const encoded = ext.encode(readSteps[0].request);
  checkFrame(encoded.tx);
  if (answers.protocol === "memory") checkMemorySave(ext, answers);
  if (answers.protocol === "command") checkCommandSave(ext, answers);
  if (answers.golden) checkGolden(ext, answers.golden);
  return { id: info.id, name: info.name, readSteps: readSteps.length, tx: encoded.tx.length };
}

function checkInfo(info) {
  if (![1, 2].includes(info.apiVersion ?? 1)) throw new Error(`不支持的 apiVersion ${info.apiVersion}`);
  if (!info.id || !info.name) throw new Error("getInfo 缺少 id 或 name");
  const scan = info.scan || { from: 0, to: 0 };
  if (scan.from > scan.to || scan.to - scan.from > 65535) throw new Error("扫描范围无效");
  if (!info.baudrates?.includes(info.defaultBaud)) throw new Error("默认波特率不在列表里");
  const seen = new Set();
  for (const row of info.registers || []) {
    if (seen.has(row.address) || row.size < 1 || row.size > 8 || !Number.isFinite(row.scale) || row.scale === 0) {
      throw new Error(`寄存器 ${row.name} 的地址、宽度或比例无效`);
    }
    seen.add(row.address);
  }
  const ids = new Set();
  for (const row of info.rows || []) {
    if (!row.id || ids.has(row.id)) throw new Error(`参数行 ${row.id || "?"} 缺少 id 或重复`);
    ids.add(row.id);
  }
}

function checkFrame(tx) {
  if (!Array.isArray(tx) || !tx.length || tx.length > 16384 || tx.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255)) {
    throw new Error("组出的发送帧不是合法字节");
  }
}

function checkMemorySave(ext, answers) {
  const eeprom = answers.eeprom;
  const field = (answers.fields || []).find((item) => String(item.access || "").includes("w") && item.address < (answers.torque?.address ?? 40) && item.address !== eeprom?.address);
  if (!eeprom || !field) return;
  const steps = ext.plan({ operation: "writeParameter", args: { id: 1, row: field.id, value: 1 } });
  const writes = steps.filter((step) => step.kind === "request").map((step) => step.request.args.params);
  const unlock = writes.some((params) => params[0] === eeprom.address && params[1] === eeprom.unlock[0]);
  const lock = writes.some((params) => params[0] === eeprom.address && params[1] === eeprom.lock[0]);
  if (!unlock || !lock) throw new Error("写入可保存参数时没有先解锁再上锁");
}

function checkCommandSave(ext, answers) {
  const row = Object.entries(answers.writes || {}).find(([, field]) => field.save)?.[0];
  if (!row) throw new Error("命令号协议至少要有一个 save: true 的写入项");
  const steps = ext.plan({ operation: "writeParameter", args: { id: 1, row, value: 1 } });
  const saved = steps.some((step) => step.kind === "request" && step.request.args.command === (answers.commands?.save ?? 0x2E) && step.request.args.id === (answers.superId ?? 253));
  if (!saved) throw new Error("写入后没有向超级 ID 发送保存命令");
}

function checkGolden(ext, golden) {
  const steps = ext.plan({ operation: "readParameters", args: { id: 1 } });
  const step = steps.find((item) => item.request?.args?.field === golden.row) || steps[0];
  const tx = ext.encode(step.request).tx;
  const actual = tx.map((byte) => byte.toString(16).toUpperCase().padStart(2, "0")).join(" ");
  const expected = golden.tx.trim().toUpperCase().replace(/\s+/g, " ");
  if (actual !== expected) throw new Error(`发送帧不符。期望 ${expected}，实际 ${actual}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("用法: node scripts/verify.mjs <型号目录>");
    process.exit(1);
  }
  const result = await verify(path.resolve(dir));
  console.log(`可加载 ${result.name}（${result.id}），读参数 ${result.readSteps} 步，首帧 ${result.tx} 字节`);
}
