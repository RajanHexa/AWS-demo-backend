const express = require('express');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const allowedOrigins = (process.env.CORS_ORIGINS || '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

function corsMiddleware(req, res, next) {
  const origin = req.headers.origin;
  const allowAll = allowedOrigins.includes('*');

  if (allowAll) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
}

function parseNumber(value, name) {
  if (value === undefined || value === null || value === '') {
    return { error: `Missing parameter: ${name}` };
  }

  const num = Number(value);
  if (!Number.isFinite(num)) {
    return { error: `Invalid number for parameter: ${name}` };
  }

  return { value: num };
}

app.use(corsMiddleware);
app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    name: 'Simple Add API',
    version: '1.0.0',
    endpoints: {
      health: 'GET /health',
      addGet: 'GET /add?a=5&b=3',
      addPost: 'POST /add with JSON body {"a": 5, "b": 3}',
    },
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

function handleAdd(a, b, res) {
  const parsedA = parseNumber(a, 'a');
  if (parsedA.error) {
    return res.status(400).json({ error: parsedA.error });
  }

  const parsedB = parseNumber(b, 'b');
  if (parsedB.error) {
    return res.status(400).json({ error: parsedB.error });
  }

  return res.json({ result: parsedA.value + parsedB.value });
}

app.get('/add', (req, res) => {
  handleAdd(req.query.a, req.query.b, res);
});

app.post('/add', (req, res) => {
  handleAdd(req.body?.a, req.body?.b, res);
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
