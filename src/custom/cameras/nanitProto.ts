/**
 * The three messages Prism trades with a Nanit camera, in protobuf's wire
 * format by hand: a library and a schema would be a dependency for about
 * thirty bytes. Field numbers are from nanit.proto in wealthystudent/ha-nanit.
 */
const VARINT = 0;
const BYTES = 2;

const PUT_STREAMING = 2;
/** The stream the phone app asks for. */
const MOBILE = 2;
const TYPE = { keepalive: 0, request: 1, response: 2 } as const;

function varint(value: number): number[] {
  const out: number[] = [];
  let rest = value;
  while (rest > 0x7f) {
    out.push((rest & 0x7f) | 0x80);
    rest = Math.floor(rest / 128);
  }
  out.push(rest);
  return out;
}

const int = (field: number, value: number) => [...varint(field * 8 + VARINT), ...varint(value)];
const bytes = (field: number, value: ArrayLike<number>) =>
  [...varint(field * 8 + BYTES), ...varint(value.length), ...Array.from(value)];

export function keepaliveMessage(): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(int(1, TYPE.keepalive));
}

/** Asks the camera to start, or stop, sending its video to `url`. */
export function streamingMessage(requestId: number, url: string, on: boolean): Uint8Array<ArrayBuffer> {
  const streaming = [...int(1, MOBILE), ...int(2, on ? 0 : 1), ...bytes(3, new TextEncoder().encode(url))];
  const request = [...int(1, requestId), ...int(2, PUT_STREAMING), ...bytes(4, streaming)];
  return Uint8Array.from([...int(1, TYPE.request), ...bytes(2, request)]);
}

/** Top-level fields of one message; null when the bytes are not one. */
function readFields(data: Uint8Array): Map<number, number | Uint8Array> | null {
  const fields = new Map<number, number | Uint8Array>();
  let at = 0;
  const next = (): number => {
    let value = 0;
    for (let scale = 1; at < data.length; scale *= 128) {
      const byte = data[at++]!;
      value += (byte & 0x7f) * scale;
      if (byte < 0x80) return value;
    }
    return NaN;
  };
  while (at < data.length) {
    const key = next();
    const wire = key % 8;
    if (wire === VARINT) fields.set(Math.floor(key / 8), next());
    else if (wire === BYTES) {
      const length = next();
      if (!(at + length <= data.length)) return null;
      fields.set(Math.floor(key / 8), data.subarray(at, at + length));
      at += length;
    } else if (wire === 1) at += 8;
    else if (wire === 5) at += 4;
    else return null;
  }
  return fields;
}

/** The camera's answer to a request, or null for anything else it says. */
export function readResponse(data: Uint8Array): { requestId: number; status: number } | null {
  const message = readFields(data);
  const response = message?.get(3);
  if (message?.get(1) !== TYPE.response || !(response instanceof Uint8Array)) return null;
  const fields = readFields(response);
  const requestId = fields?.get(1);
  const status = fields?.get(3);
  return typeof requestId === 'number' && typeof status === 'number' ? { requestId, status } : null;
}
