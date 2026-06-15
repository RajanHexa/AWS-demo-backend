# Simple Add API

A lightweight REST API for adding two numbers. Built for **AWS EC2 t3.micro** and hosting behind **CloudFront** with frontend CORS support.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | API info |
| GET | `/health` | Health check (for EC2/ALB) |
| GET | `/add?a=5&b=3` | Add two numbers via query params |
| POST | `/add` | Add two numbers via JSON body `{"a": 5, "b": 3}` |

### Example responses

```bash
curl "http://localhost:3000/add?a=5&b=3"
# {"result":8}

curl -X POST http://localhost:3000/add \
  -H "Content-Type: application/json" \
  -d '{"a": 5, "b": 3}'
# {"result":8}
```

Invalid or missing parameters return `400` with `{"error": "..."}`.

## Run locally

**Requirements:** Node.js 18+

```bash
cd C:\Rajan\Backend_training\S1\Backend
npm install
npm start
```

Server listens on `http://0.0.0.0:3000` by default.

### Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Listen port |
| `HOST` | `0.0.0.0` | Bind address |
| `CORS_ORIGINS` | `*` | Comma-separated allowed origins (e.g. `https://myapp.com,https://d123.cloudfront.net`) |

```bash
# Windows PowerShell
$env:PORT=8080
$env:CORS_ORIGINS="https://myfrontend.com"
npm start
```

## Deploy on EC2 t3.micro

### 1. Launch EC2 instance

- AMI: Amazon Linux 2023 or Ubuntu 22.04
- Instance type: **t3.micro**
- Security group inbound rules:
  - **SSH (22)** — your IP only
  - **HTTP (80)** or **Custom TCP (3000)** — CloudFront or ALB (restrict to ALB/CloudFront where possible)
  - If using ALB: allow traffic from the ALB security group on your app port

### 2. Install Node.js

**Amazon Linux 2023:**

```bash
sudo dnf install -y nodejs npm
node -v   # should be 18+
```

**Ubuntu:**

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 3. Deploy the app

```bash
# On your machine — copy files to EC2
scp -r . ec2-user@<EC2_PUBLIC_IP>:~/simple-add-api

# On EC2
cd ~/simple-add-api
npm install --production
```

### 4. Run with PM2 (recommended)

```bash
sudo npm install -g pm2
PORT=3000 CORS_ORIGINS="https://your-frontend.cloudfront.net" pm2 start server.js --name add-api
pm2 save
pm2 startup   # follow the printed command to enable on reboot
```

### 5. Run with systemd (alternative)

Create `/etc/systemd/system/add-api.service`:

```ini
[Unit]
Description=Simple Add API
After=network.target

[Service]
Type=simple
User=ec2-user
WorkingDirectory=/home/ec2-user/simple-add-api
Environment=PORT=3000
Environment=CORS_ORIGINS=https://your-frontend.cloudfront.net
ExecStart=/usr/bin/node server.js
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable add-api
sudo systemctl start add-api
sudo systemctl status add-api
```

### 6. Verify on EC2

```bash
curl http://localhost:3000/health
curl "http://localhost:3000/add?a=2&b=3"
```

## CloudFront setup

CloudFront sits in front of EC2 (or an ALB) and serves your API to the frontend over HTTPS.

### Origin options

1. **EC2 public IP** — simple; use HTTP on port 3000 as origin (development/small projects).
2. **Application Load Balancer (ALB)** — preferred for production; ALB targets EC2 on port 3000.

### Create distribution (high level)

1. **Origin domain:** EC2 public DNS/IP or ALB DNS name.
2. **Origin protocol:** HTTP (or HTTPS if you terminate TLS on EC2/ALB).
3. **Origin port:** `3000` (or `80` if you proxy with nginx).
4. **Viewer protocol policy:** Redirect HTTP to HTTPS (recommended).
5. **Allowed HTTP methods:** GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE (at minimum GET, POST, OPTIONS).
6. **Cache policy:** **CachingDisabled** (or custom policy with TTL 0) — API responses must not be cached.
7. **Origin request policy:** Forward all query strings and headers needed for CORS (`Origin`, `Access-Control-Request-Method`, `Access-Control-Request-Headers`).

### Cache behavior for API

- **Path pattern:** `/*` (or `/add`, `/health` if split behaviors)
- **TTL:** Min/Default/Max = 0
- **Compress objects:** Optional

### CORS note

The app sets CORS headers itself. Set `CORS_ORIGINS` on EC2 to your frontend origin(s), e.g.:

```bash
CORS_ORIGINS=https://d111111abcdef8.cloudfront.net,https://www.myapp.com
```

CloudFront must forward the `Origin` header to the origin for credentialed or origin-specific CORS.

## Example frontend fetch

```javascript
const API_BASE = 'https://d111111abcdef8.cloudfront.net';

// GET
const res = await fetch(`${API_BASE}/add?a=5&b=3`);
const data = await res.json();
console.log(data.result); // 8

// POST
const res2 = await fetch(`${API_BASE}/add`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ a: 10, b: 20 }),
});
const data2 = await res2.json();
console.log(data2.result); // 30

// Health check
const health = await fetch(`${API_BASE}/health`);
console.log(await health.json()); // { status: 'ok', timestamp: '...' }
```

## Project structure

```
Backend/
├── package.json
├── server.js
├── .gitignore
└── README.md
```

## Resource usage

- Single process, no database
- One dependency: `express`
- Typical memory footprint: ~30–50 MB — suitable for **t3.micro** (1 GB RAM)
