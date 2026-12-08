// 把回答 JSON 写成一个型号目录：spec.js、拼好的 extension.js、五种语言的词表草稿。
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { syncSdk } from "./sync-sdk.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const codecs = path.join(root, "servo_sdk", "extensions", "codecs");

export async function generate(answersPath, outDir) {
  const answers = JSON.parse(await readFile(answersPath, "utf8"));
  if (answers.protocol !== "custom") await syncSdk();
  const dir = outDir || path.join(root, "out", answers.id || "model");
  validateCommon(answers);
  await mkdir(dir, { recursive: true });
  const spec = renderSpec(answers);
  const codec = await codecSource(answers.protocol);
  const banner = `// 由 servo-dev-skill 生成。内存表和命令号只改 spec.js，然后重新运行 node scripts/generate.mjs。\n`;
  await writeFile(path.join(dir, "spec.js"), spec, "utf8");
  await writeFile(path.join(dir, "extension.js"), `${banner}${spec.trimEnd()}\n\n${codec.trimStart()}`, "utf8");
  await writeFile(path.join(dir, "answers.json"), `${JSON.stringify(answers, null, 2)}\n`, "utf8");
  await writeLocales(dir, answers);
  return dir;
}

function validateCommon(answers) {
  if (!["memory", "command", "custom"].includes(answers.protocol)) {
    throw new Error("protocol 只能是 memory、command 或 custom");
  }
  if (!/^[a-zA-Z0-9][\w.-]{0,63}$/.test(answers.id || "")) throw new Error("缺少合法的 id");
  if (!answers.name || !answers.description || !answers.version) throw new Error("缺少 name、description 或 version");
  if (!Array.isArray(answers.baudrates) || !answers.baudrates.length) throw new Error("缺少 baudrates");
  if (!answers.baudrates.includes(answers.defaultBaud)) throw new Error("defaultBaud 不在 baudrates 里");
  answers.scan = answers.scan || { from: 0, to: 253 };
  if (answers.scan.from > answers.scan.to) throw new Error("扫描范围 from 大于 to");
  if (answers.broadcastId == null) answers.broadcastId = 254;
  answers.motion = answers.motion || { min: 0, max: 4095, center: 2048, speed: 1000, accel: 0 };
}

function renderSpec(answers) {
  if (answers.protocol === "memory") return memorySpec(answers);
  if (answers.protocol === "command") return commandSpec(answers);
  return customSpec(answers);
}

function memorySpec(answers) {
  const fields = answers.fields || [];
  if (!fields.length) throw new Error("内存表至少要一个参数");
  for (const field of fields) {
    if (!field.id || field.address == null || !field.name || !field.size) throw new Error(`参数 ${field.id || "?"} 缺少 id、address、name 或 size`);
    if (field.size < 1 || field.size > 8) throw new Error(`${field.id} 的字节数要在 1 到 8`);
  }
  const torque = answers.torque || { address: 40, on: [1], off: [0] };
  const eeprom = answers.eeprom || null;
  const spec = {
    id: answers.id,
    name: answers.name,
    description: answers.description,
    version: answers.version,
    cover: "cover.png",
    baudrates: answers.baudrates,
    defaultBaud: answers.defaultBaud,
    scan: answers.scan,
    broadcastId: answers.broadcastId,
    protocol: {
      family: answers.family || "v1",
      txHeader: answers.txHeader || [255, 255],
      rxHeader: answers.rxHeader || [255, 255],
      endian: answers.endian || "little"
    },
    motion: answers.motion,
    operations: {
      move: answers.move || { address: 42, fields: [{ field: "position", size: 2 }] },
      torqueOn: { address: torque.address, data: torque.on || [1] },
      torqueOff: { address: torque.address, data: torque.off || [0] }
    },
    buttons: buttons(answers, Boolean(answers.setCenter)),
    extraActions: [],
    resources: [],
    rows: fields.map((field) => ({
      id: field.id,
      name: field.name,
      access: field.access || "r",
      unit: field.unit || "",
      ...(field.role ? { role: field.role } : {}),
      ...(field.chart ? { chart: true } : {})
    })),
    fields: fields.map((field) => ({
      id: field.id,
      address: field.address,
      size: field.size,
      signed: !!field.signed,
      signBit: field.signBit ?? null,
      scale: field.scale || 1,
      access: field.access || "r",
      role: field.role || "",
      chart: !!field.chart,
      gauge: !!field.gauge
    }))
  };
  if (eeprom) {
    spec.operations.unlockEprom = { address: eeprom.address, data: eeprom.unlock };
    spec.operations.lockEprom = { address: eeprom.address, data: eeprom.lock };
  }
  if (answers.setId) {
    spec.operations.setId = { address: answers.setId.address, size: answers.setId.size || 1, unlock: !!eeprom, relock: "new" };
  }
  if (answers.setBaud) {
    spec.operations.setBaud = {
      address: answers.setBaud.address,
      size: answers.setBaud.size || 1,
      encode: answers.setBaud.encode || "index",
      indexBase: answers.setBaud.indexBase || 0,
      unlock: !!eeprom,
      apply: answers.setBaud.encode === "index" ? "switch" : undefined
    };
  }
  if (answers.setCenter) spec.operations.setCenter = answers.setCenter;
  return `const SPEC = ${JSON.stringify(spec, null, 2)};\n`;
}

function commandSpec(answers) {
  const rows = answers.rows || [];
  const reads = answers.reads || [];
  const writes = answers.writes || {};
  if (!rows.length || !reads.length) throw new Error("命令号协议要有 rows 和 reads");
  const spec = {
    id: answers.id,
    name: answers.name,
    description: answers.description,
    version: answers.version,
    cover: "cover.png",
    setCenter: !!answers.setCenter,
    baudrates: answers.baudrates,
    defaultBaud: answers.defaultBaud,
    scan: answers.scan,
    broadcastId: answers.broadcastId,
    superId: answers.superId ?? 253,
    protocol: { family: "rc", endian: "little" },
    motion: answers.motion,
    commands: {
      ping: 0x02,
      poll: 0x0F,
      torque: 0x40,
      torqueOn: [3],
      torqueOff: [0],
      move: 0x41,
      center: 0x13,
      centerData: [0xA5, 0xA5],
      setId: 0x10,
      setBaud: 0x11,
      save: 0x2E,
      factory: 0x2F,
      marker: [0xF1, 0xF2, 0xF3, 0xF4],
      ...(answers.commands || {})
    },
    operations: {
      move: { address: 65, fields: [{ field: "position", size: 2, signed: true }, { field: "time", size: 2 }] },
      torqueOn: { address: 64, data: [3] },
      torqueOff: { address: 64, data: [0] },
      setId: { address: 16, size: 2 },
      setBaud: { address: 17, size: 2, encode: "div100" },
      factoryReset: { address: 47, data: [241, 242, 243, 244], id: "253" }
    },
    buttons: buttons(answers, !!answers.setCenter),
    resources: [],
    extraActions: [],
    rows,
    reads,
    writes
  };
  return `const SPEC = ${JSON.stringify(spec, null, 2)};\n`;
}

function customSpec(answers) {
  const fields = answers.fields || [];
  if (!fields.length) throw new Error("自定义帧至少要一个参数");
  if (!answers.header || answers.header.length < 1) throw new Error("自定义帧缺少 header");
  if (!["xor", "sum", "none"].includes(answers.checksum)) throw new Error("checksum 只能是 xor、sum 或 none");
  const spec = {
    id: answers.id,
    name: answers.name,
    description: answers.description,
    version: answers.version,
    cover: "",
    baudrates: answers.baudrates,
    defaultBaud: answers.defaultBaud,
    scan: answers.scan,
    broadcastId: answers.broadcastId,
    header: answers.header,
    rxHeader: answers.rxHeader || answers.header,
    checksum: answers.checksum,
    motion: answers.motion,
    fields
  };
  return `const SPEC = ${JSON.stringify(spec, null, 2)};\n`;
}

function buttons(answers, center) {
  const list = [
    { id: "move", group: "motion", label: "转到", key: "btn.move" },
    { id: "torqueOn", group: "motion", label: "使能扭矩", key: "btn.torqueOn" },
    { id: "torqueOff", group: "motion", label: "释放扭矩", key: "btn.torqueOff" }
  ];
  if (center) list.push({ id: "setCenter", group: "config", label: "设置中值", key: "btn.setCenter" });
  if (answers.protocol === "memory" ? answers.setId : true) list.push({ id: "setId", group: "config", label: "修改 ID", key: "btn.setId", input: "id" });
  if (answers.protocol === "memory" ? answers.setBaud : true) list.push({ id: "setBaud", group: "config", label: "修改波特率", key: "btn.setBaud", input: "baud" });
  return list;
}

async function codecSource(protocol) {
  if (protocol === "custom") return readFile(path.join(root, "runtime", "custom.js"), "utf8");
  const name = protocol === "command" ? "command.js" : "memory.js";
  try {
    return await readFile(path.join(codecs, name), "utf8");
  } catch {
    throw new Error(`读不到 ${name}。确认能访问 https://github.com/ceoifung/servo_sdk.git 的 main`);
  }
}

async function writeLocales(dir, answers) {
  const model = answers.id.replace(/^xr-/, "");
  const strings = { [`model.${answers.id}`]: answers.description };
  for (const field of answers.fields || answers.rows || []) {
    if (field.id && field.name) strings[`reg.${field.id}`] = field.name;
  }
  const localeDir = path.join(dir, "i18n", model);
  await mkdir(localeDir, { recursive: true });
  for (const locale of ["zh", "en", "es", "ru", "ja"]) {
    await writeFile(path.join(localeDir, `${locale}.json`), `${JSON.stringify(strings, null, 2)}\n`, "utf8");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const answersPath = process.argv[2];
  if (!answersPath) {
    console.error("用法: node scripts/generate.mjs <answers.json> [输出目录]");
    process.exit(1);
  }
  const dir = await generate(path.resolve(answersPath), process.argv[3] ? path.resolve(process.argv[3]) : "");
  console.log(dir);
}
