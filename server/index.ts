import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { rateLimit } from './auth.js';
import { runSeed } from './seed.js';
import authRoutes from './routes/auth.js';
import appRoutes from './routes/app.js';
import adminMarketRoutes from './routes/adminMarket.js';
import adminManagementRoutes from './routes/adminManagement.js';
import { startNotificationScheduler } from './services/notifications.js';

runSeed();
startNotificationScheduler();

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.resolve(process.cwd(), 'public', 'uploads')));
app.use(rateLimit(200, 60_000));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'foodly-api', brand: 'NovaLife' });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin/catalog', adminMarketRoutes);
app.use('/api/admin/manage', adminManagementRoutes);
app.use('/api', appRoutes);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Foodly API Error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Foodly API server running on http://localhost:${PORT}`);
});
