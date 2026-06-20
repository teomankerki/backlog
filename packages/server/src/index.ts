import dotenv from 'dotenv';
import path from 'path';
// Load .env from the monorepo root, then from the server package as a fallback.
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

import express from 'express';
import cors from 'cors';
import fs from 'fs';

import { initRepo } from './repo';
import authRoutes from './routes/auth';
import adminRoutes from './routes/admin';
import projectRoutes from './routes/projects';
import tagRoutes from './routes/tags';
import itemRoutes from './routes/items';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api', adminRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tags', tagRoutes);
app.use('/api/items', itemRoutes);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Serve built client in production
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'internal error' });
});

const port = Number(process.env.PORT ?? 4000);

(async () => {
  await initRepo();
  app.listen(port, () => console.log(`backlog server listening on :${port}`));
})();
