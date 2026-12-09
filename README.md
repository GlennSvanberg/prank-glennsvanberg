# Prank

Harmless office pranks for [prank.glennsvanberg.se](https://prank.glennsvanberg.se). Glenn opens a prank on a colleague's computer, presses **Starta**, and leaves. The page goes fullscreen. When the colleague touches the mouse or keyboard, something funny happens.

Everything runs in the browser. There is no backend, no account, no upload, and no tracking. Screenshots and chat replies never leave the tab.

## Pranks

| Route          | What happens                                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/`            | Swedish collection page. Cards come from the prank registry.                                                                                           |
| `/skarmdump`   | Paste or upload a desktop screenshot. It is shown 1:1. A click melts it, cracks it, shatters it, or picks at random.                                   |
| `/chatt`       | A generic chat app (Teams-like layout and colors, original icon). Scripted Swedish messages arrive after the colleague moves. Replies stay in the tab. |
| `/uppdatering` | A Windows 11-style update screen that creeps, sticks at 99%, and sometimes goes backwards. Optional bluescreen when a key is pressed.                  |

On every prank:

- **Starta** is a real click. It requests fullscreen, resumes the audio context, and asks for a screen wake lock.
- A delay (default 10 seconds) lets Glenn leave before the prank arms. The scene is already up; it just does not react yet.
- **Esc** only leaves fullscreen. The scene keeps filling the window. A small bar offers fullscreen again and **Avsluta prank**.
- Secret exit, also written on the setup screen: **Ctrl + Shift + Backspace**.

Sounds are synthesized with Web Audio. There are no hotlinked assets.

## Scripts

```bash
npm install
npm run dev
```

Dev server: [http://localhost:3000](http://localhost:3000).

```bash
npm run build
```

`npm run build` runs Vite with the Nitro plugin. On Vercel, import the repo and keep the detected **TanStack Start** preset (`vercel.json` sets `"framework": "tanstack-start"`). Do not set a custom output directory. Nitro publishes the app as Vercel functions and static assets.

## Add a prank

1. Add a folder under `src/pranks/<id>/` with the setup form and the live scene.
2. Use `usePrankSession`, `SetupFrame`, and `PrankChrome` from `src/pranks/session.tsx`. Call `session.start` from the Start button's click handler so fullscreen and audio stay tied to that gesture.
3. Add a route file, for example `src/routes/mitt-prank.tsx`:

```tsx
import { createFileRoute } from '@tanstack/react-router'

import { MyPrank } from '../pranks/mitt-prank/MyPrank'

export const Route = createFileRoute('/mitt-prank')({
  component: MyPrank,
  head: () => ({ meta: [{ title: 'Mitt prank – Prank' }] }),
})
```

4. Register it in `src/pranks/registry.ts`. The home page maps that list, so the card shows up on its own. The `to` field has to match the route path.

Keep new pranks client-side. Do not add a login, a credential field, analytics, or a request that sends the colleague's screen or messages anywhere.
