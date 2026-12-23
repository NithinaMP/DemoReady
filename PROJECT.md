# DemoReady

## Problem
Student IoT devices often stop working at presentation time. DemoReady warns the team early, shows the likely cause and who is fixing it.

## Stack
MongoDB Atlas, Express, React (Vite), Node.js. JavaScript with ES modules.

## Core features
1. Register a team's devices and servers. Each gets a secret key.
2. Heartbeat every 30 seconds: Wi-Fi signal, battery voltage, free memory, uptime, restart reason, sensor value.
3. No heartbeat for 90 seconds: mark offline and open an incident.
4. Only one open incident per device.
5. A teammate claims the incident and resolves it with a cause.
6. Pre-demo check: Ready or Not ready, with reasons.
7. Incident history and signal and battery graphs.
8. A simulator script for weak Wi-Fi, low battery, restarts and stuck sensor.

## Diagnosis rules (starting values)
- Wi-Fi: signal below -80 dBm before silence
- Power: battery below 3.4 V and falling before silence
- Restart: uptime goes back to a lower value
- Stuck sensor: same value for 10 heartbeats
- Otherwise: cause unknown
Always show the readings used as evidence.

## Later
Login with member and admin roles, shared network failure, memory leak, deployment on AWS with Docker and GitHub Actions.

## Quality
Input validation, central error handling, tests for every rule, no secrets in Git.