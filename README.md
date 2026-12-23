# DemoReady

Student IoT devices often stop working at presentation time. DemoReady warns the team early, shows the likely cause and who is fixing it.

## Features
- Register a team's devices and servers, each with its own secret key
- Heartbeats with Wi-Fi signal, battery voltage, uptime, restart reason and sensor value
- Offline detection after 90 seconds of silence
- Rule-based likely cause (power, Wi-Fi, restart, stuck sensor) with evidence
- One active incident per device, which a teammate claims and resolves
- Pre-demo check: Ready or Not ready, with reasons
- Incident history and signal and battery charts
- Device simulator

## Technologies and architecture
MongoDB Atlas, Express 5, React with Vite, Node.js.

```
Device or simulator -> Express API -> MongoDB Atlas
                         |  offline monitor (every 10 s)
React dashboard --------> API (refreshes every 5 s)
```

- `server/src/models` - Mongoose schemas
- `server/src/routes.js` - API and input validation
- `server/src/services` - diagnosis rules and offline monitor
- `client/src` - dashboard

## Run it
Requires Node.js 22 and a MongoDB Atlas cluster. Create `server/.env`:

```
PORT=5000
MONGODB_URI=your_connection_string
```

In one terminal:

```
cd server
npm install
npm run dev
```

In a second terminal:

```
cd client
npm install
npm run dev
```

Open the address Vite shows, add a device, then run the command it gives you inside `server`. Replace `normal` with `weak-wifi`, `low-battery`, `restart` or `stuck` to try each diagnosis.

## Testing
Run `node --test` inside `server` to test the diagnosis rules.

## Known limitations
- No login: anyone who knows a team name can see and change its data. Do not use real or private data.
- A silent device cannot say why it stopped, so causes are estimates.
- Tested with a simulator, not physical hardware.
- If the server itself is down, heartbeats are lost and devices show offline when it returns.
- A condition that continues after an incident is resolved opens a new incident.
- Devices cannot yet be edited or deleted.

## Code0 usage
1. **Database models.** Code0 planned and created them. Review with another AI assistant found that claimed incidents could be duplicated. Starting the server then showed duplicate index warnings that Code0's own checks had not reported. I removed the extra `index: true` lines.
2. **Diagnosis rules.** Code0 wrote the rules and 19 tests. I ran the tests and all 19 passed. It also asked to run a folder command that was not in its approved plan.

## Other AI assistance
Claude helped with planning, review and the API, dashboard and simulator code.
- While an incident is active, a second problem on the same device is not shown separately.