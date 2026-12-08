# 要问的内容

缺什么问什么。地址、命令号、校验和真实报文没有给出时不要猜。扫描范围没说时用 0 到 253，广播号没说时用 254，并告诉用户这是默认值。

## 先选协议

- `memory`：帧头 `FF FF` 这一类，按寄存器地址读写。3230、D029、S270 属于这里。`family` 用 `v1`；地址是两字节的协议 2 用 `v2`。
- `command`：帧头 `AB` / 应答 `AC`，按命令号读写。S270GAB、GDCM 属于这里。解码能认出的参数见 `command-fields.md`。不在那份名单里的参数，选 `custom`。
- `custom`：上面两种都不是。必须有帧头和校验算法（`xor`、`sum` 或 `none`）。用户能提供一帧真实发送数据时，写入 `golden`。

## 三种都要

- `id`：小写字母开头，例如 `xr-demo`
- `name`、`description`（中文）、`version`
- `baudrates` 和 `defaultBaud`（出厂波特率，必须在列表里）
- `motion`：`min`、`max`、`center`

## memory 还要

- `fields`：每项有 `id`、`name`、`address`、`size`（1 到 8）、`access`（`r` 或 `rw`）。可选 `unit`、`scale`、`role`、`chart`、`signed`
- `torque.address`，以及扭矩开、关各写什么字节
- 参数要断电保存时：`eeprom.address`、`unlock`、`lock`
- 改 ID、改波特率的地址。波特率若是列表下标，`setBaud.encode` 为 `index`

## command 还要

- `rows`、`reads`（`what` + `command`）、`writes`（命令号，要保存的项加 `save: true`）
- `setCenter`：有设置中值才为 true
- `superId` 没说时用 253

## custom 还要

- `header`：发送帧头字节
- `checksum`
- `fields`：和 memory 一样的参数表
- 有抓包时加 `golden`：`{ "row": "id", "tx": "AA 55 01 04 02 05 01 FC" }`

帧的排列是：帧头、1 字节 ID、1 字节长度、1 字节命令、数据、1 字节校验。长度等于命令、数据和校验的字节数。读命令是 `0x02`，后面跟地址和长度。对不上这个排列时，不要生成，先把真实报文记下来。
