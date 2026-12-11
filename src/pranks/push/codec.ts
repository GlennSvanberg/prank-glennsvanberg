export type PushSub = {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

/**
 * Phone-link payload.
 * A. is packed bytes as base32. B. is those bytes after deflate-raw.
 * z. and j. are the older JSON links and still open.
 *
 * Packed layout: header, 65-byte p256dh, 16-byte auth, endpoint tail.
 * Header low bits name the push host so the URL prefix is not repeated.
 * The subscription key material is random, so this packing is what
 * actually shortens the code. Deflate only helps when the endpoint is long.
 */
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

const PREFIXES: Array<[number, string]> = [
  [1, 'https://fcm.googleapis.com/wp/'],
  [2, 'https://fcm.googleapis.com/fcm/send/'],
  [3, 'https://updates.push.services.mozilla.com/wpush/v2/'],
  [4, 'https://web.push.apple.com/'],
]

const WINDOWS =
  /^https:\/\/([a-z0-9-]+)\.notify\.windows\.com\/w\/\?token=([A-Za-z0-9_-]*)/

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}

function base64UrlToBytes(value: string) {
  const pad = value.length % 4 === 0 ? '' : '='.repeat(4 - (value.length % 4))
  const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/') + pad)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1)
    bytes[index] = binary.charCodeAt(index)
  return bytes
}

export function keyToBytes(publicKey: string) {
  return base64UrlToBytes(publicKey)
}

function bytesToBase32(bytes: Uint8Array) {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out += BASE32[(value >>> bits) & 31]
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31]
  return out
}

function base32ToBytes(text: string) {
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const char of text) {
    const index = BASE32.indexOf(char)
    if (index < 0) return null
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out.push((value >>> bits) & 255)
    }
  }
  return Uint8Array.from(out)
}

function asToken(token: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return null
  try {
    const bytes = base64UrlToBytes(token)
    if (bytesToBase64Url(bytes) !== token) return null
    return bytes
  } catch {
    return null
  }
}

function pack(sub: PushSub) {
  const p256 = base64UrlToBytes(sub.keys.p256dh)
  const auth = base64UrlToBytes(sub.keys.auth)
  if (p256.length !== 65 || auth.length !== 16) return null

  let kind = 0
  let binary = false
  let tail = new TextEncoder().encode(sub.endpoint)

  const windows = WINDOWS.exec(sub.endpoint)
  if (windows) {
    const host = new TextEncoder().encode(windows[1])
    const tokenBytes = asToken(windows[2])
    const token = tokenBytes ?? new TextEncoder().encode(windows[2])
    binary = tokenBytes !== null
    if (host.length > 255) return null
    tail = new Uint8Array(1 + host.length + token.length)
    tail[0] = host.length
    tail.set(host, 1)
    tail.set(token, 1 + host.length)
    kind = 5
  } else {
    for (const [id, prefix] of PREFIXES) {
      if (!sub.endpoint.startsWith(prefix)) continue
      const rest = sub.endpoint.slice(prefix.length)
      const token = asToken(rest)
      tail = token ?? new TextEncoder().encode(rest)
      binary = token !== null
      kind = id
      break
    }
  }

  const out = new Uint8Array(82 + tail.length)
  out[0] = 0x10 | kind | (binary ? 0x08 : 0)
  out.set(p256, 1)
  out.set(auth, 66)
  out.set(tail, 82)
  return out
}

function unpack(bytes: Uint8Array): PushSub | null {
  if (bytes.length < 82 || (bytes[0] & 0xf0) !== 0x10) return null
  const kind = bytes[0] & 0x07
  const binary = (bytes[0] & 0x08) !== 0
  const keys = {
    p256dh: bytesToBase64Url(bytes.subarray(1, 66)),
    auth: bytesToBase64Url(bytes.subarray(66, 82)),
  }
  const rest = bytes.subarray(82)
  let endpoint = ''

  if (kind === 5) {
    if (rest.length === 0) return null
    const hostLength = rest[0]
    if (rest.length < 1 + hostLength) return null
    const host = new TextDecoder().decode(rest.subarray(1, 1 + hostLength))
    if (!/^[a-z0-9-]+$/.test(host)) return null
    const tokenBytes = rest.subarray(1 + hostLength)
    const token = binary
      ? bytesToBase64Url(tokenBytes)
      : new TextDecoder().decode(tokenBytes)
    endpoint = `https://${host}.notify.windows.com/w/?token=${token}`
  } else if (kind === 0) {
    endpoint = new TextDecoder().decode(rest)
  } else {
    const prefix = PREFIXES.find(([id]) => id === kind)?.[1]
    if (!prefix) return null
    const token = binary
      ? bytesToBase64Url(rest)
      : new TextDecoder().decode(rest)
    endpoint = prefix + token
  }

  if (!endpoint.startsWith('https://')) return null
  return { endpoint, keys }
}

function asBlob(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy])
}

async function codecBytes(
  bytes: Uint8Array,
  format: CompressionFormat,
  compress: boolean,
) {
  const stream = compress
    ? asBlob(bytes).stream().pipeThrough(new CompressionStream(format))
    : asBlob(bytes).stream().pipeThrough(new DecompressionStream(format))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function encodeJson(sub: PushSub) {
  const json = JSON.stringify(sub)
  if (typeof CompressionStream === 'undefined') {
    return `j.${bytesToBase64Url(new TextEncoder().encode(json))}`
  }
  const bytes = await codecBytes(
    new TextEncoder().encode(json),
    'deflate',
    true,
  )
  return `z.${bytesToBase64Url(bytes)}`
}

export async function encodeSub(sub: PushSub) {
  let packed: Uint8Array | null = null
  try {
    packed = pack(sub)
  } catch {
    packed = null
  }
  if (!packed) return encodeJson(sub)

  let body = packed
  let mark = 'A.'
  if (typeof CompressionStream !== 'undefined') {
    try {
      const deflated = await codecBytes(packed, 'deflate-raw', true)
      if (deflated.length < packed.length) {
        body = deflated
        mark = 'B.'
      }
    } catch {
      body = packed
      mark = 'A.'
    }
  }
  return mark + bytesToBase32(body)
}

export async function decodeSub(raw: string): Promise<PushSub | null> {
  const text = raw.trim()
  const mark = text.slice(0, 2).toUpperCase()
  if (mark === 'A.' || mark === 'B.') {
    try {
      const encoded = base32ToBytes(text.slice(2).toUpperCase())
      if (!encoded) return null
      const packed =
        mark === 'B.'
          ? await codecBytes(encoded, 'deflate-raw', false)
          : encoded
      return unpack(packed)
    } catch {
      return null
    }
  }

  const compressed = text.startsWith('z.')
  const body =
    text.startsWith('z.') || text.startsWith('j.') ? text.slice(2) : text
  try {
    const bytes = base64UrlToBytes(body)
    const json = compressed
      ? await new Response(
          new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream('deflate')),
        ).text()
      : new TextDecoder().decode(bytes)
    const parsed = JSON.parse(json) as Partial<PushSub>
    if (!parsed.endpoint || !parsed.keys?.p256dh || !parsed.keys.auth)
      return null
    return {
      endpoint: parsed.endpoint,
      keys: { p256dh: parsed.keys.p256dh, auth: parsed.keys.auth },
    }
  } catch {
    return null
  }
}
