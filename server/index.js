import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import './lib/supabase.js';
import dispatchRouter from './routes/dispatch.js';
import healthRouter from './routes/health.js';
import logsRouter from './routes/logs.js';
import simulateRouter from './routes/simulate.js';
import webhookRouter from './routes/webhook.js';

const PORT = Number(process.env.PORT) || 5000;
const app = express();
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      const normalized = origin ? origin.replace(/\/+$/, '') : '';
      if (!origin || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
  })
);

// CRITICAL: Mount webhook BEFORE express.json() so it receives exact raw bytes for HMAC verification.
app.use('/api/agentphone-webhook', webhookRouter);

app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api/logs', logsRouter);
app.use('/api/dispatch', dispatchRouter);
app.use('/api/simulate-webhook', simulateRouter);

app.listen(PORT, () => {
  console.log(`AgentPhone starter server running on http://localhost:${PORT}`);
});
