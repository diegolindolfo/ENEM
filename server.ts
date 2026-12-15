import express from 'express';
import path from 'node:path';
import dotenv from 'dotenv';
import { createApp } from './server/app.js';

dotenv.config({ path: '.env.local' });
dotenv.config();

const app = createApp();

if (!process.env.VERCEL) {
  async function startLocalServer() {
    const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), 'dist');
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }

    app.listen(port, '0.0.0.0', () => {
      console.log(`Server running on http://localhost:${port}`);
    });
  }

  startLocalServer();
}

export default app;
