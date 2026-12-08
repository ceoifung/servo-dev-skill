# 命令号协议能解码的参数

`command.js` 的应答解析只认识下面这些 `id`。`reads[].what` 用短名：`softwareVersion` 对应 `software`，`hardwareVersion` 对应 `hardware`，`runTime` 对应 `runtime`，其余与 `id` 相同。

`id`、`baud`、`position`、`speed`、`current`、`voltage`、`temperature`、`product`、`softwareVersion`、`hardwareVersion`、`runTime`、`powerOn`、`direction`、`writeReply`、`motorMode`、`rejectOverLimit`、`angleCalibration`、`saveTurns`、`centerOffset`、`ccwScale`、`cwScale`、`ccwLimit`、`cwLimit`、`replyDelay`、`speedLimit`、`currentLimit`、`pwmLimit`、`resolution`、`stallProtectionTime`、`voltageLow`、`voltageHigh`、`currentProtect`、`currentProtectTime`、`temperatureProtectionThreshold`、`stallPwm`、`stallCurrent`、`torqueEnable`、`moveMode`、`holdTime`、`status`、`motorTemperature`

新的命令号可以改 `reads` 和 `writes`，但新的参数名不会被这份解码填进表格。那种型号改用 `custom`。
