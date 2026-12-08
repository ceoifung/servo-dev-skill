// 组帧始终取 ceoifung/servo_sdk 的 main，不钉在技能仓库里的某一次提交。
import { access, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dest = path.join(root, "servo_sdk");
const url = "https://github.com/ceoifung/servo_sdk.git";
let pending;

export function syncSdk() {
  pending ??= pull();
  return pending;
}

async function pull() {
  try {
    if (await exists(path.join(dest, ".git"))) {
      git(["fetch", "--depth", "1", "origin", "main"]);
      git(["checkout", "--detach", "--force", "FETCH_HEAD"]);
    } else {
      await rm(dest, { recursive: true, force: true });
      git(["clone", "--depth", "1", "--branch", "main", url, dest], root);
    }
  } catch (error) {
    if (await exists(path.join(dest, "extensions", "codecs", "memory.js"))) {
      console.warn(`拉不到 servo_sdk 的最新 main，继续用本地组帧。\n${error.message}`);
    } else {
      throw new Error(`拉不到 ${url} 的 main，本地也没有组帧。`);
    }
  }
  const rev = git(["rev-parse", "--short", "HEAD"]);
  console.log(`组帧来自 servo_sdk main ${rev}`);
  return rev;
}

function git(args, cwd = dest) {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  if (result.status !== 0) {
    throw new Error(`${result.stderr || result.stdout || "git 失败"}`.trim());
  }
  return (result.stdout || "").trim();
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await syncSdk();
}
