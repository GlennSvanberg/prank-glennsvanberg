# Prank

Harmless office pranks for [prank.glennsvanberg.se](https://prank.glennsvanberg.se). Glenn opens a prank on a colleague's computer, presses **Starta**, and leaves. The page stays in the browser. There is no account and no tracking. Everything except **Pushnotis** stays on the computer. Pushnotis uses a server only to forward a Web Push message.

## Pranks

| Route          | What happens                                                                                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`            | The word Prank, then categories. Each card is only a short name.                                                                                                       |
| `/teams`       | A new-Teams window. Place it, then press Starta to arm. `/chatt` redirects here. History is already on screen; after a short pause the first move starts new messages. |
| `/skarmdump`   | A pasted screenshot, shown 1:1. An utlösare chooses when it melts, cracks, or explodes.                                                                                |
| `/uppdatering` | A Windows-style update that creeps, sticks near 99%, and can go blue. Same utlösare, including the blue screen.                                                        |
| `/stang`       | A black screen and a close button that slips away.                                                                                                                     |
| `/jumpscare`   | Fullscreen wait, then a cartoon face or your own picture, a yell, and a calm emoji.                                                                                    |
| `/hejaklacken` | The webcam watches body language and plays sounds while the tab sits in the background.                                                                                |
| `/ljudboard`   | Sounds and Swedish speech from a hidden or minimized tab.                                                                                                              |
| `/fonster`     | A Document Picture-in-Picture window that stays above other apps.                                                                                                      |
| `/pushnotis`   | A Chrome notification that still arrives after the tab is closed. The phone page is `/pushnotis/remote`.                                                               |
| `/remote/:id`  | The phone for the live pranks. It follows the mode the computer is in.                                                                                                 |

**Esc** only leaves fullscreen. The secret exit on the fullscreen pranks is **Ctrl + Shift + Backspace**. Hejaklacken ends when the tab is closed.

## Scripts

```bash
npm install
npm run dev
```

Dev server: [http://localhost:3000](http://localhost:3000).

```bash
npm run build
```

On Vercel, keep the detected **TanStack Start** preset (`vercel.json` sets `"framework": "tanstack-start"`). Do not set a custom output directory.

## Add a prank

1. Add `src/pranks/<id>/` with the setup form and the live scene.
2. Use `usePrankSession` and `SetupFrame` from `src/pranks/session.tsx`. Call `session.start()` inside the Start click so fullscreen and audio stay on that gesture. Once the prank is live, the page stays clean: no fullscreen, reset, or exit bar. **Ctrl + Shift + Backspace** (or back / a long press on a phone) still leaves.
3. Mount `RemoteEffects`, `RemoteOffer`, and `RemoteExtras`, and call `useRemoteHost` with the actions from the registry. The offer is the QR code before Start. After Start the page only listens.
4. Add `src/routes/mitt-prank.tsx` with `createFileRoute`.
5. Register the prank in `src/pranks/registry.ts`, including its `remote` actions.

### Remote actions

Declare them on the registry entry. Each action has an `id`, a Swedish `label`, a `mode`, and an optional `input`.

```ts
remote: [
  { id: 'next', label: 'Nästa meddelande', mode: 'foreground' },
  { id: 'custom', label: 'Eget meddelande', input: 'text', mode: 'foreground' },
]
```

`mode` is `background` (the tab is hidden), `foreground` (the page is visible), `pip` (the floating window is open), or `always`. The phone enables only the tools for the mode the computer reports. The live scene subscribes with `subscribeCommands` from `src/remote/bus.ts` and handles its own ids. Shared tools (soundboard, speech, and floating-window skins) are handled by `RemoteEffects`.

The phone link is `/remote/` plus a four-character code. That code is the PeerJS id (`prank-CODE`) on PeerJS's public broker. `src/remote/transport.ts` is the only file that knows about PeerJS. Swap that file for Convex or Supabase Realtime if a network blocks WebRTC. The phone shows **Ansluten** or **Frånkopplad**, and a heartbeat reconnects.

## Så här riggar du

**Bakgrund.** Leave the tab open but not focused. Start has already unlocked audio and a quiet tone keeps it from being throttled. On the phone, use the soundboard and Swedish speech. Hejaklacken's triggers live in this mode: minimize the tab and let the colleague work.

**Förgrund.** The prank page is visible, usually fullscreen. Skärmdump, Uppdatering, Stängknappen, Jumpscare, and Teams keep their own buttons here (melt, 99%, move the close button, jumpscare, next message). Those pages need to stay in front.

**Flytande fönster.** In Chrome or Edge, press **Öppna flytande fönster** before you leave. That calls `documentPictureInPicture.requestWindow`. The phone then switches the little window between a gray "Windows Update" idle, a Teams line, a sticky note, a restart warning, a fly, and a pair of eyes. Move and resize are best-effort (`moveTo` / `resizeTo`). Other browsers hide the button and show a short note.

## Add a Teams chat

Drop a file in `src/pranks/chat/scripts/`. `import.meta.glob` picks it up.

```ts
import type { ChatScript } from '../types'

const script: ChatScript = {
  id: 'skrivaren',
  sender: 'Skrivaren',
  history: [
    { from: 'them', text: 'Den blinkade rött igår.', when: 'igår 15:06' },
    { from: 'me', text: 'Jag startade om den.', when: 'igår 15:20' },
  ],
  messages: [{ text: 'Den blinkar rött igen.' }],
}

export default script
```

`sender` is the script's name on the setup buttons. The chat itself uses the **Avsändare** field, which starts as Anna Lindqvist. `history` is already in the thread when the prank starts. `messages` arrive after the first mouse move, key, or touch: about 1–2 seconds until the first one, then 2–5 seconds between messages and 1–2.5 seconds of typing (shorter when the line is short). `delayMs` on a message replaces that pause.

The setup field **Tidigare konversation** is already filled with the selected script's history, so Start works without typing anything. One message per line. Start a line with `>` for the colleague's own messages (shown on the right as "Du"). An optional time goes first, for example `[igår 16:42]` or `[mån 09:15]`. Lines without a time get plausible times earlier today. The thread inserts Teams' date separators ("Igår", "Idag", or the weekday) on its own. If the field is emptied, the script's default history is used. The sender name is the only thing you need to change when you want a different name.

The phone can also append a history line with **Lägg i historiken**, using the same one-line format.

## Utlösare

Skärmdump, Uppdatering (including the blue screen), and Jumpscare share **Utlösare** in setup.

- **Direkt** keeps the old timing. Skärmdump still waits for the next click or key. Uppdatering and Jumpscare start as soon as the page is fullscreen.
- **När han låser upp datorn** asks for the Idle Detection API inside the Start click. The page goes fullscreen and waits. Focus, the fullscreen change, and opening the other screens do not count, including a locked/unlocked flicker in the first few seconds. The effect starts only after a lock that is still held once that window has passed, then an unlock (about two seconds later on the desktop API). On a phone, hiding the page and showing it again is the same lock. A tap on Start does not fire it.
- **När han kommer tillbaka** on Skärmdump shows the screenshot at once. After about 1.8 seconds, the same pause Teams uses, the first real mouse move, key, or touch runs the effect. Jitter under a few pixels is ignored, and Ctrl+Shift+Backspace still only exits. Uppdatering and Jumpscare use the minute slider (1–10, default 1). The page itself counts the quiet time, so a missing or silent IdleDetector cannot leave Jumpscare on a black screen. After that many minutes with no real mouse move, key, or tap, the next one starts the effect. Locking the phone still counts as being away.
- **Från fjärrkontrollen** waits for **Utlös nu** or **Jumpscare nu**.

Fullscreen cannot start without a gesture, so Start always enters fullscreen and the page waits there. Once the prank is live there is no fullscreen, reset, or exit bar.

## Several screens

`useMultiScreen(channelName)` in `src/pranks/multiScreen.ts` uses the Window Management API. On Start it asks for permission, fullscreens the current screen, and opens a popup on each other screen with `?display=secondary`. The windows share a `BroadcastChannel`. If the API is missing, setup shows **Öppna på skärm 2**.

## Sounds

Sound effects live in `public/sounds/` and play from cached `AudioBuffer`s (`src/pranks/samples.ts`) so they overlap and stay in time. Sources and licenses are listed in `public/sounds/SOURCES.md`. They are not recordings from Windows or Teams. The Teams chat ping, `notify.mp3`, is an original warm two-note mallet from `scripts/make-notify.mjs`. "Nej nej nej" on the soundboard, and Hejaklacken's spoken lines, still use speech synthesis. The jumpscare yell is primed on Start through both Web Audio and an audio element, then played at once or on the next tap if the context is blocked.

## Pushnotis

`/pushnotis` registers `/sw.js` and subscribes with the public VAPID key. The subscription is packed into a short code in `/pushnotis/remote#…` (older JSON links still open). The phone saves it in `localStorage` under a name. **Skicka notis** POSTs to `/api/push`, which uses `web-push` and the private key.

Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in the host environment. The private key stays on the server. Do not put it in the repository. The endpoint must be a known push service (`fcm.googleapis.com`, `*.notify.windows.com`, `updates.push.services.mozilla.com`, or `web.push.apple.com`). Each subscription can receive one message every five seconds. Chrome is the name on the notification. Icons in `public/push` are simple stand-ins, not Microsoft's logos.

MediaPipe's pose and face models sit in `public/models` and the wasm runtime in `public/mediapipe`, so the camera prank does not fetch them at runtime. Nothing from the camera is uploaded.
