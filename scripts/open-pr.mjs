// 验证通过后，把 spec.js 和词表送到用户自己的 servo_sdk fork，再向官方仓库开 Pull Request。
// 不修改本地拉下来的 servo_sdk。那个目录只是官方 main 的组帧副本。
import { cp, mkdir, readFile, rm, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verify } from "./verify.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UPSTREAM = "ceoifung/servo_sdk";
const locales = ["en", "es", "ru", "ja"];

export async function openPullRequest(dir, { dryRun = false } = {}) {
  const answers = JSON.parse(await readFile(path.join(dir, "answers.json"), "utf8"));
  const result = await verify(dir);
  if (answers.protocol === "custom") {
    throw new Error("自定义帧不进入 servo_sdk。把 extension.js 用软件的「导入扩展包」打开。");
  }
  await translationsReady(dir, answers);
  const files = await payload(dir, answers);
  if (dryRun) {
    return { dryRun: true, id: result.id, files: files.map((item) => item.to) };
  }
  const login = gh(["api", "user", "--jq", ".login"]);
  fork(login);
  const branch = `add-${answers.id}`;
  const clone = path.join(root, "work", branch);
  await rm(clone, { recursive: true, force: true });
  await mkdir(path.dirname(clone), { recursive: true });
  git(["clone", "--origin", "upstream", `https://github.com/${UPSTREAM}.git`, clone]);
  git(["remote", "add", "origin", `https://github.com/${login}/servo_sdk.git`], clone);
  git(["checkout", "-b", branch], clone);
  if (await exists(path.join(clone, "extensions", answers.id, "spec.js"))) {
    throw new Error(`官方仓库已经有 ${answers.id}。这是更新已有型号，先和用户确认再单独开分支，不要覆盖。`);
  }
  for (const file of files) {
    const target = path.join(clone, file.to);
    await mkdir(path.dirname(target), { recursive: true });
    await cp(file.from, target);
  }
  git(["add", "--", ...files.map((file) => file.to)], clone);
  git(["commit", "-m", `feat: 添加 ${answers.name} 扩展`, "-m", "由 servo-dev-skill 生成，本地已通过加载验证。"], clone);
  git(["push", "-u", "origin", branch], clone);
  const url = gh([
    "pr", "create",
    "--repo", UPSTREAM,
    "--base", "main",
    "--head", `${login}:${branch}`,
    "--title", `feat: 添加 ${answers.name} 扩展`,
    "--body", body(answers, result),
  ], clone);
  return { url, id: result.id };
}

async function translationsReady(dir, answers) {
  const model = answers.id.replace(/^xr-/, "");
  const localeDir = path.join(dir, "i18n", model);
  const zh = await readFile(path.join(localeDir, "zh.json"), "utf8");
  const same = [];
  for (const locale of locales) {
    const text = await readFile(path.join(localeDir, `${locale}.json`), "utf8");
    if (text === zh) same.push(locale);
  }
  if (same.length) throw new Error(`${same.join("、")} 仍与中文相同。先译成对应语言，再提起 Pull Request。`);
}

async function payload(dir, answers) {
  const model = answers.id.replace(/^xr-/, "");
  const files = [{ from: path.join(dir, "spec.js"), to: `extensions/${answers.id}/spec.js` }];
  for (const locale of ["zh", ...locales]) {
    files.push({
      from: path.join(dir, "i18n", model, `${locale}.json`),
      to: `extensions/i18n/${model}/${locale}.json`,
    });
  }
  for (const file of files) await stat(file.from);
  return files;
}

function body(answers, result) {
  return [
    "## Summary",
    "",
    `- 新增型号 ${answers.name}（${answers.id}，${answers.protocol}）`,
    `- 本地加载验证已通过：读参数 ${result.readSteps} 步，首帧 ${result.tx} 字节`,
    "",
    "## Test plan",
    "",
    "- [ ] 在 servo_sdk 运行 `node extensions/build-catalog.mjs`",
    "- [ ] 用调试软件连上该型号，看参数页能否读到数据",
    "",
  ].join("\n");
}

function fork(login) {
  const viewed = spawnSync("gh", ["repo", "view", `${login}/servo_sdk`], { encoding: "utf8" });
  if (viewed.status === 0) return;
  gh(["repo", "fork", UPSTREAM, "--clone=false"]);
}

function gh(args, cwd = root) {
  return run("gh", args, cwd);
}

function git(args, cwd = root) {
  return run("git", args, cwd);
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  if (result.status !== 0) {
    const detail = `${result.stderr || ""}${result.stdout || ""}`.trim();
    throw new Error(`${command} ${args.join(" ")} 失败${detail ? `\n${detail}` : ""}`);
  }
  return (result.stdout || "").trim();
}

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const dir = args.find((item) => item !== "--dry-run");
  if (!dir) {
    console.error("用法: node scripts/open-pr.mjs <型号目录> [--dry-run]");
    process.exit(1);
  }
  try {
    const opened = await openPullRequest(path.resolve(dir), { dryRun });
    if (opened.dryRun) {
      console.log(`将向 ${UPSTREAM} 提交 ${opened.id}：`);
      for (const file of opened.files) console.log(`  ${file}`);
    } else {
      console.log(opened.url);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
