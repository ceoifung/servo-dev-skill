---
name: servo-dev-skill
description: >-
  Generates a XiaoR bus-servo extension, verifies that it loads, and opens a
  GitHub pull request to ceoifung/servo_sdk. Covers memory-table framing, AB/AC
  command framing, and a separate custom frame. Use when adding a servo model
  or driver, writing an extension or spec.js, or when the user says 添加舵机,
  写扩展, 新型号, 组帧, 提起 PR, or servo-dev-skill.
---

# 舵机扩展生成

只通过本仓库的脚本生成和验证。子模块 `servo_sdk/` 只用来读取组帧，禁止在里面改规格、提交或推送。新型号写到 `out/`。验证通过并且用户同意后，用 `scripts/open-pr.mjs` 向 [ceoifung/servo_sdk](https://github.com/ceoifung/servo_sdk) 发 Pull Request。

## 步骤

1. 读 [references/interview.md](references/interview.md)。命令号协议再读 [references/command-fields.md](references/command-fields.md)。
2. 缺的地址、命令号、校验、报文向用户问。不要编造。
3. 把回答写成一个 JSON 文件。格式照 `examples/memory.json`、`examples/command.json` 或 `examples/custom.json`。
4. 在本仓库根目录运行：

```shell
node scripts/generate.mjs <回答.json>
node scripts/verify.mjs out/<型号 id>
```

5. 验证失败就改回答，重新生成。不要为了让验证通过去改 `extension.js`。
6. `en`、`es`、`ru`、`ja` 先与中文相同。提交前改成对应语言。
7. 用户明确要提交时再运行：

```shell
node scripts/open-pr.mjs out/<型号 id>
```

这个命令会再跑一次加载验证，把 `spec.js` 和 `i18n/` 放到用户自己的 `servo_sdk` fork 的新分支上，然后向 `ceoifung/servo_sdk` 的 `main` 打开 Pull Request。把 PR 网址告诉用户。

`custom` 不走 Pull Request。验证通过后，让用户在调试软件里用「导入扩展包」打开生成的 `extension.js`。

子模块还没检出时，先在本仓库执行 `git submodule update --init`。

## 验证通过代表什么

脚本能执行，`getInfo()` 有型号、波特率和合法扫描范围。读参数能组出一帧字节。内存表在写入可保存参数时会解锁再上锁。命令号在写入后向超级 ID 发保存命令。自定义帧如果带了 `golden.tx`，发出的字节必须一致。

## 不要做的事

- 不要在子模块 `servo_sdk/` 里改文件、提交或推送。那里的提交无法作为官方仓库的 Pull Request 合并。
- 不要把厂商名写进型号分类或文档。
- 不要把 `catalog.json`、`locales/`、`extension.js` 或 `answers.json` 放进 Pull Request。
- 不要在没有真实报文时生成对不上「帧头、ID、长度、命令、数据、校验」的自定义帧。
