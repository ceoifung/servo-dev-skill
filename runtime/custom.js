// 两种共用组帧都不覆盖时使用。帧格式：帧头、ID、长度、命令、数据、1 字节校验。
// 长度等于「命令 + 数据 + 校验」的字节数。读命令 0x02，写命令 0x03。
globalThis.Extension = class Extension {
  getInfo() {
    const rows = SPEC.fields.map((field) => ({
      id: field.id,
      name: field.name,
      access: field.access,
      unit: field.unit || "",
      address: field.address,
      role: field.role || "",
      chart: !!field.chart
    }));
    return {
      apiVersion: 2,
      id: SPEC.id,
      name: SPEC.name,
      description: SPEC.description,
      version: SPEC.version,
      cover: SPEC.cover || "",
      baudrates: SPEC.baudrates,
      defaultBaud: SPEC.defaultBaud,
      scan: SPEC.scan,
      broadcastId: SPEC.broadcastId,
      protocol: {
        family: "custom",
        txHeader: SPEC.header,
        rxHeader: SPEC.rxHeader || SPEC.header,
        endian: "little",
        checksum: SPEC.checksum
      },
      motion: SPEC.motion,
      operations: {},
      buttons: [],
      extraActions: [],
      resources: [],
      registers: SPEC.fields.map((field) => ({
        id: field.id,
        address: field.address,
        name: field.name,
        area: "RAM",
        access: field.access,
        size: field.size,
        signed: !!field.signed,
        scale: field.scale || 1,
        unit: field.unit || "",
        role: field.role || "",
        chart: !!field.chart
      })),
      rows
    };
  }

  plan(request) {
    const args = request.args || {};
    if (request.operation === "readParameters") {
      return SPEC.fields.map((field) => ({
        kind: "request",
        request: { operation: "custom", args: { id: args.id, command: 2, address: field.address, size: field.size, field: field.id } }
      }));
    }
    if (request.operation === "writeParameter") {
      const field = SPEC.fields.find((item) => item.id === args.row);
      if (!field || !String(field.access).includes("w")) fail("errors.unsupportedOperation");
      return [{
        kind: "request",
        request: { operation: "custom", args: { id: args.id, command: 3, address: field.address, size: field.size, value: args.value, field: field.id, signed: !!field.signed } }
      }];
    }
    return null;
  }

  encode(request) {
    const args = request.args || {};
    if (request.operation !== "custom") fail("errors.unsupportedOperation");
    const payload = [args.address & 255];
    if (args.command === 2) payload.push(args.size & 255);
    else payload.push(...encodeNumber(args.value, args.size, args.signed));
    const length = 1 + payload.length + (SPEC.checksum === "none" ? 0 : 1);
    const body = SPEC.header.concat([args.id & 255, length & 255, args.command & 255]).concat(payload);
    if (SPEC.checksum !== "none") body.push(checksum(body, SPEC.checksum));
    return {
      tx: body,
      expectResponse: (args.id & 255) !== SPEC.broadcastId,
      timeoutMs: 120,
      context: { field: args.field, command: args.command }
    };
  }

  decode(input) {
    const buf = input.buffer || [];
    const header = SPEC.rxHeader || SPEC.header;
    if (buf.length < header.length) return { status: "needMore", consumed: 0 };
    for (let i = 0; i < header.length; i++) {
      if (buf[i] !== header[i]) return { status: "discard", consumed: 1 };
    }
    if (buf.length < header.length + 2) return { status: "needMore", consumed: 0 };
    const length = buf[header.length + 1];
    const total = header.length + 2 + length;
    if (buf.length < total) return { status: "needMore", consumed: 0 };
    return { status: "frame", consumed: total, matched: true, value: null };
  }
};

function encodeNumber(value, size, signed) {
  let raw = Math.round(Number(value) || 0);
  if (signed && raw < 0) raw += 2 ** (size * 8);
  if (raw < 0) raw = 0;
  const bytes = [];
  for (let i = 0; i < size; i++) bytes.push((raw >> (8 * i)) & 255);
  return bytes;
}

function checksum(bytes, kind) {
  if (kind === "xor") return bytes.reduce((sum, byte) => sum ^ byte, 0);
  if (kind === "sum") return bytes.reduce((sum, byte) => (sum + byte) & 255, 0);
  fail("errors.unsupportedOperation");
}

function fail(code) {
  throw Object.assign(new Error(code), { code, params: {} });
}
