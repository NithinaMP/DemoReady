# DemoReady

Student IoT devices often stop working at presentation time. DemoReady warns the team early, replays what happened before the failure and shows who is fixing it.

## Features
- Live control room with a team readiness score and pre-demo verdict
- Automatic incidents when a device goes silent for 90 seconds or shows a warning sign
- Rule-based likely cause: power, Wi-Fi, restart or stuck sensor
- **Failure replay:** signal, battery, sensor and uptime graphs from before the incident
- Claim and resolve workflow with one active incident per device
- Team login, with each team seeing only its own data
- Device simulator, including a gradual failure

## Screenshots
![Pre-demo check](docs/ready.png)
![Incident](docs/incident.png)
![Diagnosis](docs/diagnostic.png)

## Architecture
MongoDB Atlas, Express 5, React with Vite, Node.js, Docker, GitHub Actions.

```
Device or simulator --(device key)--> Express API --> MongoDB
React dashboard -----(team token)---> Express API
                                      offline monitor (every 10 s)
```

In production one container serves both the API and the built React app.

## Security
- Passwords are hashed with scrypt; login tokens are signed and expire after a day.
- Device keys are shown once and stored only as SHA-256 hashes.
- Each request is limited to the logged-in team's devices and incidents.

## Run locally
Requires Node.js 22. Create `server/.env`:

```
PORT=5000
MONGODB_URI=your_connection_string
JWT_SECRET=a_long_random_string
```

Run `npm install` and `npm run dev` in `server`, then the same in `client`. Add a device and run the command shown inside `server`. Scenarios: `normal`, `weak-wifi`, `low-battery`, `restart`, `stuck`, `dying`.

Deployment steps are in [DEPLOY.md](DEPLOY.md).

## Testing
Run `node --test` inside `server`. It covers the diagnosis rules and authentication. API tests also run when `MONGODB_TEST_URI` points to a database with "test" in its name (they erase it). GitHub Actions runs them on every push.

## Known limitations and next steps
- Tested with a simulator, not physical hardware.
- Likely causes are estimates, since a silent device cannot report why it stopped.
- Each device has one active incident at a time.
- The deployment uses HTTP; HTTPS is a next step.
- The login attempt limit resets when the server restarts.

## Code0 usage
1. **Database models.** Code0 planned and created them. Review with another AI assistant found that claimed incidents could be duplicated. Starting the server then showed duplicate index warnings that Code0's own checks had not reported. I removed the extra `index: true` lines.
2. **Diagnosis rules.** Code0 wrote the rules and 19 tests. I ran the tests and all 19 passed. It also asked to run a folder command that was not in its approved plan.

## Other AI assistance
Claude helped with planning, review and writing the API, dashboard, simulator, tests and deployment files.
