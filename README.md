# DemoReady

**Know your device is failing before your audience does.**

DemoReady is an IoT failure detection and recovery app built with the MERN stack. It watches devices, warns early, suggests a likely cause and helps a team bring them back.

**Live app:** https://demoready.onrender.com

> **No hardware needed.** Create a team, then press **Run live demo**. Simulated devices start reporting and some begin to fail. Keep the tab open. The free server may take a minute to wake.

## Why I built it

I saw many of my friends' IoT devices stop working at presentation time. Checking a device by hand only works while someone is looking. DemoReady keeps watching, records what happened and shows who is fixing it.

## From warning to recovery

```mermaid
flowchart LR
    A[Heartbeat] --> B[Early warning]
    B --> C[Incident and likely cause]
    C --> D[Remote fix or guided steps]
    D --> E[Recovery check]
```

## Features

| Feature | What it does |
|---|---|
| Pulse Wall | Shows each device as a coloured tile, with search and filters |
| Early warning | Estimates from the recent trend when Wi-Fi or battery will cross its limit |
| Automatic incidents | Opens one when a device is silent for 90 seconds or shows a warning sign |
| Failure replay | Graphs signal, battery, sensor and uptime around the failure |
| Remote Rescue | Sends a hotspot switch or sensor reset, then checks whether it worked |
| Guided fixes | Lists steps for each likely cause |
| Verified resolve | An incident can be resolved by a person only when the device is online |
| Team workspace | Password login, and a teammate claims each incident |
| Stage Mode | Full-screen GO, HOLD or STOP view for the projector |

## Screenshots

![Intro page](docs/intro.png)
![Pulse Wall during the live demo](docs/dashboard.png)
![Failure replay](docs/replay.png)

## How it works

```mermaid
flowchart LR
    D[Device or simulator] -- device key --> API[Express API]
    UI[React app] -- login token --> API
    API --> DB[(MongoDB Atlas)]
    M[Offline and command checks] --> DB
```

In production, one Docker container serves both the API and the React app.

**Likely cause**, checked in this order:

| Cause | Rule |
|---|---|
| Power | Battery below 3.4 V and lower than at the start of the recent readings |
| Wi-Fi | Signal below -80 dBm |
| Restart | Uptime is lower than in the previous reading |
| Stuck sensor | The last 10 sensor values are identical |
| Unknown | No rule matches |

**Early warning** fits a least-squares line to up to 8 recent readings and warns if the limit is less than 10 minutes away.

**Remote Rescue** delivers a command in the reply to a heartbeat. It is marked failed if recovery is not seen within 60 seconds.

## Technologies

React, Vite, Node.js 22, Express 5, MongoDB Atlas, Mongoose, Docker, GitHub Actions, Render.

## Connect your own device

Any device that can send an HTTP request can report. Add it in the app and copy its key.

```
POST /api/heartbeats
Header: x-device-key: YOUR_DEVICE_KEY

{ "wifiSignal": -58, "batteryVoltage": 3.9, "uptime": 120, "sensorValue": 25.4 }
```

All readings are optional. The reply contains a `command` when there is a fix to carry out.

## Run it locally

Requires Node.js 22 and a MongoDB Atlas database. Create `server/.env`:

```
PORT=5000
MONGODB_URI=your_connection_string
JWT_SECRET=a_long_random_string
```

```bash
cd server
npm install
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev
```

To simulate one device, run this inside `server` with a key from the app:

```bash
node simulator.js YOUR_DEVICE_KEY dying
```

Other scenarios: `normal`, `weak-wifi`, `low-battery`, `restart`, `stuck`.

## Testing

```bash
cd server
node --test
```

Tests cover the diagnosis rules, early warnings, Remote Rescue rules and authentication. API workflow tests run when `MONGODB_TEST_URI` points to a disposable database with "test" in its name, because they erase it. GitHub Actions runs them on each push to `main`.

## Security

- Passwords are hashed with scrypt. Login tokens are signed and expire after one day.
- Device keys are shown once and stored only as SHA-256 hashes.
- Teams can reach only their own devices and incidents.
- Login and registration attempts are limited.

## Known limitations and next steps

- Tested with simulated devices, not physical hardware. A real device needs firmware that handles the commands.
- Causes and warnings are estimates. A silent device cannot report why it stopped.
- A dead device or flat battery needs a person.
- Each device shows one active incident at a time.
- Heartbeats are kept for 7 days, so older replays are empty.
- The free server sleeps when idle, and checks pause while it sleeps.
- Devices report over HTTP requests only. MQTT is a next step.

## Code0 usage

| Activity | How Code0 helped | What was checked | Outcome |
|---|---|---|---|
| Database models | Planned and created the Mongoose models | Plan review with another AI found a duplicate incident risk. Starting the server showed duplicate index warnings that Code0's checks had not reported | Removed the extra `index: true` lines |
| Diagnosis rules | Wrote the rules and 19 tests | Ran the tests; all 19 passed. Noticed it asked to run a command outside its approved plan | Rules used by the app |
| Planning Remote Rescue | Drafted a plan | The first plan left out the dashboard, simulator and tests | Asked for a revision. The provider then returned an error, so the code was written with Claude |

## Other AI assistance

Claude (Anthropic) helped with planning and review, and wrote most of the application code beyond the initial models and diagnosis rules, including the interface, API, tests and deployment files.