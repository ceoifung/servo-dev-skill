# servo-dev-skill

给各个 agent 用的舵机扩展技能。克隆一次，用安装脚本链到各个 agent 的技能目录。在这个目录里 `git pull` 之后，所有链接都是新版本。

对 AI 说「帮我加一个舵机型号」。它会询问协议、波特率和参数表，生成扩展，并检查能否加载。再说「帮我提起 Pull Request」，它会把规格提交到官方 [servo_sdk](https://github.com/ceoifung/servo_sdk)，而不是改技能目录里的那份副本。

## 三种协议

- **memory**：内存表。生成时拉取 `servo_sdk` `main` 上最新的 `codecs/memory.js`。
- **command**：命令号，帧头 AB/AC。同样拉取最新的 `codecs/command.js`。
- **custom**：两种都不是。按「帧头、ID、长度、命令、数据、校验」生成独立脚本。有真实报文时对照字节。这份 `extension.js` 用调试软件的「导入扩展包」打开，不进 Pull Request。

技能仓库不保存组帧，也不钉住某一次提交。本地出现的 `servo_sdk/` 是刚拉下的官方 `main`，只用来读组帧。不要在里面改规格、提交或推送。

## 安装

需要 Node.js 22。提起 Pull Request 还需要已登录的 GitHub CLI（`gh auth login`）。

```shell
git clone https://github.com/ceoifung/servo-dev-skill.git
cd servo-dev-skill
```

Windows：

```shell
powershell -ExecutionPolicy Bypass -File scripts/install.ps1
```

macOS 和 Linux：

```shell
sh scripts/install.sh
```

链接目标：

| Agent | 目录 |
| --- | --- |
| Cursor | `~/.cursor/skills/servo-dev-skill` |
| Claude Code | `~/.claude/skills/servo-dev-skill` |
| Codex | `~/.codex/skills/servo-dev-skill` |
| 通用 agents | `~/.agents/skills/servo-dev-skill` |

这些目录里出现的是链接，不是拷贝。已经有同名的真实目录时，安装脚本会跳过，避免盖掉别的文件。

## 让 AI 生成并提交

1. 安装后对 AI 说「帮我加一个舵机型号」。
2. 回答它问的协议、出厂波特率、参数地址或命令号。地址和报文不要让它猜。
3. 结果写在 `out/<型号>/`。脚本会检查扩展能否加载：内存表写入可保存参数时要先解锁再上锁，命令号写入后要向超级 ID 发保存命令。
4. 把 `en`、`es`、`ru`、`ja` 词表译成对应语言。还和中文一样时，不能开 Pull Request。
5. 说「帮我提起 Pull Request」。AI 会 fork `ceoifung/servo_sdk`，从官方 `main` 开新分支，只提交 `spec.js` 和词表，然后把 Pull Request 网址给你。

自定义帧做到第 3 步即可。

## 自己跑命令

```shell
node scripts/generate.mjs examples/memory.json
node scripts/verify.mjs out/xr-demo-mem
npm run check
node scripts/open-pr.mjs out/<型号 id>
```

`npm run check` 会拉取最新组帧，并加载内存表、命令号和自定义帧三份示例。问什么、回答长什么样，见 `SKILL.md`。

官方合并 Pull Request 之后，由 servo_sdk 的发布流程生成目录。调试软件从 [订阅地址](https://ceoifung.github.io/servo_sdk/extensions/catalog.json) 获取新型号。本仓库不发布官方订阅。
