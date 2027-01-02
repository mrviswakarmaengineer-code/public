
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

import { studentRouter } from './src/server/routes/student.ts';
import { adminRouter } from './src/server/routes/admin.ts';
import {
  adminSyllabusRouter,
  studentSyllabusRouter,
} from './src/server/routes/syllabus.ts';
import {
  adminMonitoringRouter,
  monitoringRouter,
} from './src/server/routes/monitoring.ts';
import {
  adminPathwaysRouter,
  studentPathwaysRouter,
} from './src/server/routes/pathways.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();

  app.set('trust proxy', 1);

  // CORS configuration
  const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PUT, PATCH, DELETE, OPTIONS'
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization'
      );
    }

    if (req.method === 'OPTIONS') {
      if (origin && !allowedOrigins.includes(origin)) {
        res.status(403).end();
        return;
      }

      res.status(204).end();
      return;
    }

    next();
  });

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'exam-arena' });
  });

  // API routes
  app.use('/api/admin', adminMonitoringRouter);
  app.use('/api/admin', adminSyllabusRouter);
  app.use('/api/admin', adminPathwaysRouter);
  app.use('/api/admin', adminRouter);

  app.use('/api/syllabus', studentSyllabusRouter);
  app.use('/api', monitoringRouter);
  app.use('/api', studentPathwaysRouter);
  app.use('/api', studentRouter);

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');

    app.use(express.static(distDir));

    app.use((req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }

      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);

  app.listen(port, '0.0.0.0', () => {
    console.log(`EXAM ARENA server running on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
