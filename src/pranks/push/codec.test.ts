import assert from 'node:assert/strict'
import test from 'node:test'

import { create } from 'qrcode'

import { renderQr } from '../../remote/qr.ts'
import { decodeSub, encodeSub } from './codec.ts'
import type { PushSub } from './codec.ts'

const ORIGIN = 'https://prank.glennsvanberg.se/pushnotis/remote#'

function b64(bytes: Uint8Array) {
  return Buffer.from(bytes).toString('base64url')
}

function noise(length: number, seed: number) {
  let state = seed >>> 0
  const bytes = new Uint8Array(length)
  for (let index = 0; index < length; index += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    bytes[index] = state >>> 24
  }
  return bytes
}

function sub(endpoint: string, seed = 3): PushSub {
  const p256 = noise(65, seed)
  const auth = noise(16, seed + 99)
  p256[0] = 4
  return { endpoint, keys: { p256dh: b64(p256), auth: b64(auth) } }
}

async function roundtrip(endpoint: string) {
  const original = sub(endpoint)
  const code = await encodeSub(original)
  const decoded = await decodeSub(code)
  assert.deepEqual(decoded, original)
  assert.match(code, /^[AB]\.[A-Z2-7]+$/)
  return code
}

test('packs chrome, firefox, apple, and windows subscriptions', async () => {
  const chrome = 'https://fcm.googleapis.com/wp/' + b64(Buffer.alloc(114, 9))
  const firefox =
    'https://updates.push.services.mozilla.com/wpush/v2/' +
    b64(Buffer.alloc(88, 5))
  const apple = 'https://web.push.apple.com/' + b64(Buffer.alloc(32, 8))
  const windows =
    'https://wns2-pn1p.notify.windows.com/w/?token=' + b64(Buffer.alloc(200, 6))
  const odd =
    'https://updates.push.services.mozilla.com/wpush/v2/' + crypto.randomUUID()
  for (const endpoint of [chrome, firefox, apple, windows, odd]) {
    await roundtrip(endpoint)
  }
})

test('deflates a long repetitive endpoint and still roundtrips', async () => {
  const endpoint = `https://push.example.com/w/${'abc'.repeat(80)}`
  const code = await roundtrip(endpoint)
  assert.ok(code.startsWith('B.'), code.slice(0, 8))
})

test('still opens the older json links', async () => {
  const original = sub(
    'https://fcm.googleapis.com/wp/' + b64(Buffer.alloc(20, 4)),
  )
  const json = JSON.stringify(original)
  const raw = new TextEncoder().encode(json)
  const stream = new Blob([raw])
    .stream()
    .pipeThrough(new CompressionStream('deflate'))
  const zipped = new Uint8Array(await new Response(stream).arrayBuffer())
  const legacy = `z.${Buffer.from(zipped).toString('base64url')}`
  assert.deepEqual(await decodeSub(legacy), original)
  assert.deepEqual(
    await decodeSub(`j.${Buffer.from(raw).toString('base64url')}`),
    original,
  )
})

test('push qr is a low version with modules at least 4px', async () => {
  const cases = {
    chrome: 'https://fcm.googleapis.com/wp/' + b64(noise(114, 11)),
    firefox:
      'https://updates.push.services.mozilla.com/wpush/v2/' +
      b64(noise(88, 13)),
    apple: 'https://web.push.apple.com/' + b64(noise(80, 17)),
    windows:
      'https://wns2-pn1p.notify.windows.com/w/?token=' + b64(noise(200, 19)),
    'windows-long':
      'https://wns2-pn1p.notify.windows.com/w/?token=' + b64(noise(400, 23)),
  }
  for (const [name, endpoint] of Object.entries(cases)) {
    const code = await encodeSub(sub(endpoint, name.length + 20))
    assert.equal(
      await decodeSub(code).then((value) => value?.endpoint),
      endpoint,
    )
    const url = ORIGIN + code
    const image = await renderQr(url, 'L')
    const symbol = create(
      [
        { data: new TextEncoder().encode(ORIGIN), mode: 'byte' },
        { data: code, mode: 'alphanumeric' },
      ],
      { errorCorrectionLevel: 'L' },
    )
    const pitch = image.size / (image.modules + 8)
    console.log(
      JSON.stringify({
        name,
        mark: code.slice(0, 2),
        chars: url.length,
        payload: code.length,
        version: image.version,
        modules: image.modules,
        cssPx: image.size,
        pxPerModule: Number(pitch.toFixed(2)),
      }),
    )
    assert.equal(image.version, symbol.version)
    assert.ok(
      image.version <= (name.startsWith('windows') ? 20 : 11),
      `${name} version ${image.version}`,
    )
    assert.ok(pitch >= 4, `${name} pitch ${pitch}`)
    assert.match(image.src, /^data:image\/svg\+xml/)
  }
})
