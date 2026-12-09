export type PushSub = {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function base64UrlToBytes(value: string) {
  const pad = value.length % 4 === 0 ? '' : '='.repeat(4 - (value.length % 4))
  const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/') + pad)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

export function keyToBytes(publicKey: string) {
  return base64UrlToBytes(publicKey)
}

export async function encodeSub(sub: PushSub) {
  const json = JSON.stringify(sub)
  if (typeof CompressionStream === 'undefined') {
    return `j.${bytesToBase64Url(new TextEncoder().encode(json))}`
  }
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate'))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  return `z.${bytesToBase64Url(bytes)}`
}

export async function decodeSub(raw: string): Promise<PushSub | null> {
  const compressed = raw.startsWith('z.')
  const body = raw.startsWith('z.') || raw.startsWith('j.') ? raw.slice(2) : raw
  try {
    const bytes = base64UrlToBytes(body)
    const text = compressed
      ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).text()
      : new TextDecoder().decode(bytes)
    const parsed = JSON.parse(text) as Partial<PushSub>
    if (!parsed.endpoint || !parsed.keys?.p256dh || !parsed.keys.auth) return null
    return { endpoint: parsed.endpoint, keys: { p256dh: parsed.keys.p256dh, auth: parsed.keys.auth } }
  } catch {
    return null
  }
}
