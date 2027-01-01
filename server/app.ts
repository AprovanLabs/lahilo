import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { Invalid, parseRequest } from '../src/core/ai';
import { Lexicon } from '../src/core/lexicon';
import type { Book, BookMeta } from '../src/core/types';
import { type Gate, GateError } from './gate';
import type { LexiconSource } from './models';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const readJson = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));

export function loadLibrary(root: string) {
  const dir = path.join(root, 'content');
  const index: BookMeta[] = readJson(path.join(dir, 'index.json'));
  return new Map<string, Book>(index.map((b) => [b.id, readJson(path.join(dir, `${b.id}.json`))]));
}

export function lexiconSource(root: string): LexiconSource {
  const cache = new Map<string, Lexicon>();
  return (from, to) => {
    const k = `${from}-${to}`;
    let lex = cache.get(k);
    if (!lex) {
      lex = Lexicon.fromPack(
        from,
        to,
        readJson(path.join(root, 'lexicon', `${from}.json`)),
        readJson(path.join(root, 'lexicon', `${k}.json`)),
      );
      cache.set(k, lex);
    }
    return lex;
  };
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': MIME['.json'], 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage, limit = 200_000) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new GateError(413, 'Request too large.');
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Invalid('Invalid JSON');
  }
}

export function apiHandler(gate: Gate, trustProxy = false) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = (req.url ?? '').split('?')[0];
    if (!url.startsWith('/api/')) return next();
    try {
      if (url === '/api/health') return send(res, 200, { ok: true });
      if (url === '/api/ai/status') return send(res, 200, gate.status());
      if (url === '/api/ai' && req.method === 'POST') {
        if (!req.headers['content-type']?.startsWith('application/json')) throw new GateError(415, 'Expected JSON.');
        const body = parseRequest(await readBody(req));
        const fwd = trustProxy
          ? String(req.headers['x-forwarded-for'] ?? '')
              .split(',')
              .at(-1)!
              .trim()
          : '';
        const code = req.headers['x-lahilo-code'];
        return send(
          res,
          200,
          await gate.run(body, fwd || req.socket.remoteAddress || '?', typeof code === 'string' ? code : undefined),
        );
      }
      send(res, 404, { error: 'Not found' });
    } catch (e) {
      if (e instanceof GateError || e instanceof Invalid) return send(res, e.status, { error: e.message });
      console.error(e);
      send(res, 500, { error: 'Server error' });
    }
  };
}

/** The file for a path, using index.html for directories. Undefined when there is none. */
export function findFile(base: string, rel: string) {
  let file = path.join(base, rel);
  try {
    let stat = fs.statSync(file, { throwIfNoEntry: false });
    if (stat?.isDirectory()) {
      file = path.join(file, 'index.html');
      stat = fs.statSync(file, { throwIfNoEntry: false });
    }
    return stat?.isFile() ? { file, stat } : undefined;
  } catch {
    // Invalid paths, such as ones with a null byte or an overlong name.
    return undefined;
  }
}

export function staticHandler(root: string) {
  const gz = new Map<string, Buffer>();
  const base = path.resolve(root);
  return (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' });
    let rel: string;
    try {
      rel = decodeURIComponent((req.url ?? '/').split('?')[0]);
    } catch {
      return send(res, 400, { error: 'Bad path' });
    }
    const target = path.join(base, rel);
    if (target !== base && !target.startsWith(base + path.sep)) return send(res, 403, { error: 'Forbidden' });
    let found = findFile(base, rel);
    if (!found) {
      if (path.extname(rel)) return send(res, 404, { error: 'Not found' });
      found = findFile(base, 'index.html');
      if (!found) return send(res, 404, { error: 'Not found' });
    }
    const { file, stat } = found;
    const ext = path.extname(file);
    const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const headers: Record<string, string> = {
      'content-type': MIME[ext] ?? 'application/octet-stream',
      'cache-control': rel.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : ext === '.html'
          ? 'no-cache'
          : 'public, max-age=3600',
      etag,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin',
    };
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers);
      return res.end();
    }
    let body: Buffer;
    if (
      ['.html', '.js', '.css', '.json', '.svg', '.txt', '.md', '.xml', '.webmanifest'].includes(ext) &&
      /\bgzip\b/.test(String(req.headers['accept-encoding']))
    ) {
      const k = file + etag;
      body = gz.get(k) ?? zlib.gzipSync(fs.readFileSync(file));
      gz.set(k, body);
      headers['content-encoding'] = 'gzip';
      headers.vary = 'accept-encoding';
    } else body = fs.readFileSync(file);
    res.writeHead(200, { ...headers, 'content-length': String(body.length) });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
}
