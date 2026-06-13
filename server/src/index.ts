import cors from 'cors';
import express from 'express';
import { logDevMockFailStatus } from './config/devFail.js';
import hotRouter from './routes/hot.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

function getAllowedOrigins(): string | string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (raw) {
    return raw.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return 'http://localhost:5173';
}

app.use(
  cors({
    origin: getAllowedOrigins(),
  }),
);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api', hotRouter);

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  logDevMockFailStatus();
});
