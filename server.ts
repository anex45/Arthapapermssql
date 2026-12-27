import 'dotenv/config';
import express from 'express';
import path from 'path';
import { initDatabase } from './server/db.ts';
import { syncOwnerRuntimeFromDbOrEnv } from './server/auth.ts';
import { handleTelegramCommand, stopLiveFeed, stopReplay } from './server/paperEngine.ts';
import { setTelegramCommandHandler, stopTelegramPolling } from './server/telegramService.ts';
import { createApiRouter } from './server/routes/api.routes.ts';

setTelegramCommandHandler(handleTelegramCommand);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Layered Backend Architecture: Express Router -> Controllers -> BLL -> DAL (MSSQL parameterized engine)
app.use('/api', createApiRouter());
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function bootstrap() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  // Run idempotent seed & runtime credential sync in background so startup never blocks
  initDatabase()
    .then(() => syncOwnerRuntimeFromDbOrEnv())
    .catch((err) => console.error('Deferred PostgreSQL initialization warning:', err));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`arthapaper-msssql server listening on http://localhost:${PORT} (Microsoft SQL Server · PAPER_TRADING_ONLY=true)`);
  });

  const gracefulClose = () => {
    stopReplay();
    stopLiveFeed();
    stopTelegramPolling();
    server.close(() => {
      process.exit(0);
    });
  };
  process.once('SIGTERM', gracefulClose);
  process.once('SIGINT', gracefulClose);
}

bootstrap().catch((err) => {
  console.error('Failed to start ArthaPaper server:', err);
  process.exit(1);
});
