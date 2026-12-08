---
name: servo-dev-skill
description: >-
  Generates a XiaoR bus-servo extension from a short answers file and verifies
  that the script loads. Covers memory-table framing, AB/AC command framing, and
  a separate custom frame. Use when adding a servo model or driver, writing an
  extension or spec.js, or when the user says 添加舵机, 写扩展, 新型号, 组帧, or servo-dev-skill.
---

# 舵机扩展生成

只通过本仓库的脚本生成和验证。内存表与命令号的组帧在子模块 `servo_sdk/extensions/codecs/`，不要改写，也不要手改生成的 `extension.js`。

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
6. 验证通过后告诉用户输出目录。`memory` 和 `command` 可以把 `spec.js` 和 `i18n/<型号>/` 拷进 servo_sdk。`custom` 的 `extension.js` 用软件的「导入扩展包」加载，不放进共用组帧。

子模块还没检出时，先在本仓库执行 `git submodule update --init`。

## 验证通过代表什么

脚本能执行，`getInfo()` 有型号、波特率和合法扫描范围。读参数能组出一帧字节。内存表在写入可保存参数时会解锁再上锁。命令号在写入后向超级 ID 发保存命令。自定义帧如果带了 `golden.tx`，发出的字节必须一致。

`en`、`es`、`ru`、`ja` 词表先与中文相同。提交到 servo_sdk 之前要换成对应语言。

## 不要做的事

- 不要把厂商名写进型号分类或文档。
- 不要把 `catalog.json`、`locales/` 或 `extension.js` 提交进 servo_sdk。
- 不要在没有真实报文时生成对不上「帧头、ID、长度、命令、数据、校验」的自定义帧。
