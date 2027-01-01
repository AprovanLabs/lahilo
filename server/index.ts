import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { apiHandler, findFile, lexiconSource, loadLibrary, staticHandler } from './app';
import { Gate, gateConfig } from './gate';

if (fs.existsSync('.env')) process.loadEnvFile('.env');

const dev = process.argv.includes('--dev');
const root = path.resolve(dev ? 'public' : (process.env.LAHILO_STATIC ?? 'dist'));
const port = Number(process.env.PORT ?? 5173);
const host = process.env.HOST ?? '0.0.0.0';

const lexicons = lexiconSource(root);
const cfg = gateConfig(process.env, lexicons);
if (cfg.warning) console.warn(cfg.warning);
let dbPath = ':memory:';
if (cfg.model?.origin === 'ai') {
  dbPath = process.env.LAHILO_DB ?? 'var/lahilo.db';
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}
const gate = new Gate(cfg, loadLibrary(root), lexicons, dbPath);
const api = apiHandler(gate, process.env.LAHILO_TRUST_PROXY === '1');

let fallback: (req: http.IncomingMessage, res: http.ServerResponse) => void;
const server = http.createServer((req, res) => void api(req, res, () => fallback(req, res)));

if (dev) {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
  fallback = (req, res) => {
    // Vite doesn't resolve extensionless paths such as /privacy in public/.
    const [url, query] = (req.url ?? '/').split('?');
    const hit = url.length > 1 && !path.extname(url) ? findFile(root, url) : undefined;
    if (hit?.file.startsWith(root + path.sep))
      req.url = `/${path.relative(root, hit.file).split(path.sep).join('/')}${query ? `?${query}` : ''}`;
    vite.middlewares(req, res);
  };
} else fallback = staticHandler(root);

server.listen(port, host, () => console.log(`lahilo on http://localhost:${port} (AI: ${gate.status().mode})`));

// Node ignores SIGTERM when it runs as PID 1 in a container.
if (!dev)
  for (const signal of ['SIGTERM', 'SIGINT'] as const)
    process.once(signal, () => {
      server.close(() => process.exit(0));
      server.closeIdleConnections();
      setTimeout(() => process.exit(0), 5000).unref();
    });
