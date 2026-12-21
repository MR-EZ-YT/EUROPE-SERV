# TiLt multiplayer server

The Node.js WebSocket service hosts private rooms and real-time matches. It is separate from the browser-only Rosebud preview; the preview cannot run this process. Online matches use connected human clients only; local bot matches remain a separate mode.

## Run locally

Requires Node.js 20+.

```sh
cd server
npm install
npm start
```

The health endpoint is `http://localhost:8080/health`; the WebSocket endpoint is `ws://localhost:8080/ws`. In TiLt's Multiplayer page, select a configured server. Create a room on one browser and join its eight-character code from the other browser/device. Fill every place, have everyone select Ready, then the host starts the match.

`server.mjs` imports the shared `../map-layouts.js` module. Keep that file and the project-root `package.json` one directory above `server/` in local and hosted deployments; deploying only the contents of `server/` will break startup.

For Internet play, deploy this process to a persistent Node service and terminate TLS at the host/reverse proxy so browsers use `wss://YOUR_HOST/ws`. Set `PORT` as required by the host and `ALLOWED_ORIGINS` to the exact comma-separated TiLt web origins (for example `https://your-game.example`). Production mode rejects browser origins unless explicitly allowed. Do not put secrets in the browser.

The Multiplayer menu lists ten server locations: United States 1–5, Europe 1–3, and Asia 1–2. Configure each deployed endpoint in the corresponding `url` entry of `MULTIPLAYER_SERVERS` in `/main.js`; locations without an endpoint are shown as unavailable. These are only server-list entries: this repository does not provision or host the ten machines. Players who want to share a room must connect to the same deployed endpoint; rooms are not shared across separate server instances.

## Implemented

- Private room codes, 1v1 / 2v2 / 3v3 / Gun Game capacities, teams, readiness, host-only options and match launch.
- Server sends a common match clock and player snapshots at 20 Hz. Clients render remote 3D player avatars with interpolation.
- Clients submit movement and aim state; the server checks finite values, arena bounds, map collision volumes and a maximum movement rate before broadcasting accepted state.
- Fire requests contain no client damage or score. The server selects weapon rules, applies cadence and magazine/reload checks, resolves hits against server-known player positions and map blockers, and updates health, respawns, team/Gun Game scores and match results.
- Match ends are returned to all room members, then the room returns to its lobby. The `/health` endpoint reports active rooms and connections.

## Limits and deployment notes

- Rooms and match state live in memory and are lost when the server restarts. There is no account system, durable profile, reconnect token, public matchmaking, friends service, or ranked ladder. Online matches do not award online RP.
- Player movement physics are still simulated by the browser and checked by the server; this is not a fully server-simulated movement model or a complete anti-cheat system. Each authored map layout is shared by the browser and server through `/map-layouts.js`, keeping previews, movement blockers and server hit blockers aligned.
- The lobby requires the full selected capacity and every player ready before launch. A network deployment is required for different devices to connect.
- The server code has not been launched or tested with two browsers in this development session. Start it locally/deploy it, then verify room launch, movement, hit events, deaths, respawns and shared score with separate clients before relying on it in production.
