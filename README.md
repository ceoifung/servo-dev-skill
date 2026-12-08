# servo-dev-skill

给各个 agent 用的舵机扩展技能。同一份仓库只克隆一次，各家 agent 用目录链接指向它。在这里 `git pull` 之后，所有链接都是新版本。

它根据一份回答生成扩展，并在交出之前检查这份扩展能否加载：

- **memory**：内存表。组帧用 [servo_sdk](https://github.com/ceoifung/servo_sdk) 的 `codecs/memory.js`。
- **command**：命令号，帧头 AB/AC。组帧用 `codecs/command.js`。
- **custom**：两种都不是时，按「帧头、ID、长度、命令、数据、校验」生成独立脚本。有真实报文时对照字节。

生成内存表或命令号扩展时，会拉取 [servo_sdk](https://github.com/ceoifung/servo_sdk) `main` 的最新组帧。技能仓库不再钉住某一次提交。

## 安装

需要 Node.js 22。克隆本仓库后拉子模块，再把仓库链到各个 agent 的技能目录。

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

## 让 AI 生成

安装完成之后，打开 Cursor、Claude Code 或 Codex，说「帮我加一个舵机型号」。AI 会读取这份技能，询问协议、波特率和参数表，生成扩展并检查能否加载。加载通过后，说「帮我提起 Pull Request」。AI 会把 `spec.js` 和词表推到你的 [servo_sdk](https://github.com/ceoifung/servo_sdk) fork，再向官方仓库开 Pull Request。

本地出现的 `servo_sdk` 目录是官方 `main` 的最新副本，只用来读组帧。不要在里面改规格。

## 生成并验证

```shell
node scripts/generate.mjs examples/memory.json
node scripts/verify.mjs out/xr-demo-mem
npm run check
```

`npm run check` 会生成内存表、命令号和自定义帧三份示例并逐个加载。

技能怎么问、回答长什么样，见 `SKILL.md`。

## 和两个正式仓库的关系

内存表和命令号在加载验证通过后，由 `node scripts/open-pr.mjs` 向 [servo_sdk](https://github.com/ceoifung/servo_sdk) 开 Pull Request。官方合并后，那边的发布流程生成目录。自定义帧的 `extension.js` 在 [调试终端](https://github.com/ceoifung/xr-servo-application) 里用「导入扩展包」加载，不进 Pull Request。本仓库不发布官方订阅。
