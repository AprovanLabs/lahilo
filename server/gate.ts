import { createHash, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  type AiRequest,
  type AiResponse,
  type AiStatus,
  type AiTasks,
  IMPORT_TASKS,
  Invalid,
  importTooLarge,
  parseOutput,
  parseRequest,
} from '../src/core/ai';
import { flatten, titleOf } from '../src/core/book';
import { normalize, words } from '../src/core/text';
import type { Book } from '../src/core/types';
import { fakeModel, type LexiconSource, type Model, openRouterModel } from './models';

export type GateConfig = {
  model?: Model;
  code?: string;
  dailyLimit: number;
  budgetUsd: number;
  perClientHourly: number;
  /** Allow confirmed audit and lesson requests on imported text. */
  allowImports: boolean;
  warning?: string;
};

/** Paid AI stays off unless every guard is configured explicitly. */
export function gateConfig(env: Record<string, string | undefined>, lexicons: LexiconSource): GateConfig {
  const off: GateConfig = { dailyLimit: 0, budgetUsd: 0, perClientHourly: 0, allowImports: false };
  const mode = env.LAHILO_AI ?? 'off';
  const dailyLimit = Math.floor(Number(env.LAHILO_AI_DAILY_LIMIT ?? 0)) || 0;
  const budgetUsd = Number(env.LAHILO_AI_BUDGET_USD ?? 0) || 0;
  const perClientHourly = Math.floor(Number(env.LAHILO_AI_HOURLY_PER_CLIENT ?? 20)) || 20;
  const code = env.LAHILO_AI_CODE || undefined;
  const allowImports = env.LAHILO_AI_IMPORTS === 'on';
  if (mode === 'fake')
    return {
      model: fakeModel(lexicons, 350),
      code,
      dailyLimit: dailyLimit || 500,
      budgetUsd: 0,
      perClientHourly: perClientHourly * 10,
      allowImports,
    };
  if (mode !== 'live') return off;
  const missing = [
    !env.OPENROUTER_API_KEY && 'OPENROUTER_API_KEY',
    (!code || code.length < 12) && 'LAHILO_AI_CODE (12+ characters)',
    dailyLimit <= 0 && 'LAHILO_AI_DAILY_LIMIT',
    budgetUsd <= 0 && 'LAHILO_AI_BUDGET_USD',
  ].filter(Boolean);
  if (missing.length) return { ...off, warning: `Live AI disabled; missing ${missing.join(', ')}` };
  return {
    model: openRouterModel({ key: env.OPENROUTER_API_KEY!, model: env.LAHILO_AI_MODEL || 'google/gemini-2.5-flash' }),
    code,
    dailyLimit,
    budgetUsd,
    perClientHourly,
    allowImports,
  };
}

export class GateError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const RESERVE = 0.01;
const sha = (s: string) => createHash('sha256').update(s).digest();

export class Gate {
  private db: DatabaseSync;
  private inflight = new Map<string, Promise<AiResponse>>();
  private hits = new Map<string, number[]>();

  constructor(
    readonly cfg: GateConfig,
    private library: Map<string, Book>,
    private lexicons: LexiconSource,
    dbPath = ':memory:',
  ) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, output TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS usage (id INTEGER PRIMARY KEY, day TEXT NOT NULL, model TEXT NOT NULL, task TEXT NOT NULL, cost REAL NOT NULL);
    `);
  }

  private usage() {
    const name = this.cfg.model?.name ?? '';
    const day = new Date().toISOString().slice(0, 10);
    const r = this.db.prepare('SELECT COUNT(*) AS n FROM usage WHERE day = ? AND model = ?').get(day, name) as {
      n: number;
    };
    const c = this.db.prepare("SELECT COALESCE(SUM(cost), 0) AS c FROM usage WHERE model != 'fake'").get() as {
      c: number;
    };
    return { day, calls: r.n, spent: c.c };
  }

  status(): AiStatus {
    const m = this.cfg.model;
    if (!m) return { mode: 'off', needsCode: false, remaining: 0, imports: false };
    const u = this.usage();
    const broke = m.origin === 'ai' && u.spent + RESERVE > this.cfg.budgetUsd;
    return {
      mode: m.origin === 'ai' ? 'live' : 'fake',
      needsCode: !!this.cfg.code,
      remaining: broke ? 0 : Math.max(0, this.cfg.dailyLimit - u.calls),
      imports: this.cfg.allowImports,
    };
  }

  async run(raw: AiRequest, client: string, code?: string): Promise<AiResponse> {
    const m = this.cfg.model;
    if (!m) throw new GateError(503, 'AI is turned off on this server.');
    if (this.cfg.code && !timingSafeEqual(sha(code ?? ''), sha(this.cfg.code)))
      throw new GateError(401, 'That access code is not valid.');
    const imported = raw.consent === true;
    const req = imported ? this.imported(raw) : this.publicOnly(raw);
    const key = sha(JSON.stringify([m.name, imported, req])).toString('hex');
    // Answers about imported text can quote it, so they are never written to disk.
    const hit = imported
      ? undefined
      : (this.db.prepare('SELECT output FROM cache WHERE key = ?').get(key) as { output: string } | undefined);
    if (hit) return { origin: m.origin, output: JSON.parse(hit.output), cached: true };
    const pending = this.inflight.get(key);
    if (pending) return pending;

    const now = Date.now();
    const recent = (this.hits.get(client) ?? []).filter((t) => now - t < 3_600_000);
    if (recent.length >= this.cfg.perClientHourly) throw new GateError(429, 'Hourly AI limit reached.');
    const u = this.usage();
    if (u.calls >= this.cfg.dailyLimit) throw new GateError(429, 'Daily AI limit reached.');
    if (m.origin === 'ai' && u.spent + RESERVE > this.cfg.budgetUsd) throw new GateError(429, 'AI budget used up.');
    this.hits.set(client, [...recent, now]);
    if (this.hits.size > 5000) this.hits.clear();
    // Reserve before calling so concurrent requests cannot overspend.
    const row = this.db
      .prepare('INSERT INTO usage (day, model, task, cost) VALUES (?, ?, ?, ?)')
      .run(u.day, m.name, imported ? `import:${req.task}` : req.task, m.origin === 'ai' ? RESERVE : 0);

    const job = (async (): Promise<AiResponse> => {
      try {
        const { output, cost } = await m.complete(req);
        this.db.prepare('UPDATE usage SET cost = ? WHERE id = ?').run(cost, row.lastInsertRowid);
        const parsed = parseOutput(req, output);
        if (!imported)
          this.db
            .prepare('INSERT OR REPLACE INTO cache (key, output, at) VALUES (?, ?, ?)')
            .run(key, JSON.stringify(parsed), Date.now());
        return { origin: m.origin, output: parsed, cached: false };
      } catch (e) {
        if (e instanceof Invalid) throw new GateError(502, 'The model returned an unusable answer.');
        console.error('AI call failed:', (e as Error).message);
        throw new GateError(502, 'The model is unavailable.');
      } finally {
        this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, job);
    return job;
  }

  /** Imported text: only when the operator allows it, only for Studio tasks, and only within size limits. */
  private imported(req: AiRequest): AiRequest {
    if (!this.cfg.allowImports) throw new GateError(403, 'AI for imported text is turned off on this server.');
    if (!IMPORT_TASKS.includes(req.task))
      throw new GateError(403, 'Imported text can only be used for reviews and lesson drafts.');
    if (req.from === req.to) throw new GateError(400, 'Pick two different languages.');
    const big = importTooLarge(req.task, req.input);
    if (big) throw new GateError(413, big);
    const { task, from, to, input } = parseRequest(req);
    return { task, from, to, input };
  }

  /** Rebuild the request from bundled library text so nothing a reader typed leaves the server. */
  private publicOnly(req: AiRequest): AiRequest {
    const { task, from, to } = req;
    if (from === to) throw new GateError(400, 'Pick two different languages.');
    if (task === 'plan') {
      const i = req.input as AiTasks['plan']['in'];
      const stats = (i.stats.match(/\b(saved|due|known|accuracy|wordsRead|lookupsPer100|goal)=\d{1,7}\b/g) ?? []).join(
        ' ',
      );
      const books = [...this.library.values()]
        .filter((b) => b.langs.includes(from))
        .map((b) => ({ id: b.id, title: titleOf(b.title, from), level: b.level }));
      return { task, from, to, input: { level: i.level, stats: stats || 'saved=0', books } };
    }
    const book = req.bookId ? this.library.get(req.bookId) : undefined;
    if (!book?.langs.includes(from)) throw new GateError(403, 'AI is limited to books in the built-in library.');
    const ps = flatten(book, from, to);
    const base = { task, from, to, bookId: book.id };
    const find = (t: string) => {
      const p = ps.find((p) => p.text.trim() === t.trim());
      if (!p) throw new GateError(403, 'AI is limited to text from the built-in library.');
      return p;
    };
    const lex = this.lexicons(from, to);
    const entry = (w: string, text: string) => {
      const e = lex.lookup(w);
      if (!e || !words(text).some((x) => x === normalize(w) || lex.resolve(x) === e.lemma))
        throw new GateError(403, 'That word is not in this passage.');
      return e;
    };
    switch (task) {
      case 'explain': {
        const p = find((req.input as AiTasks['explain']['in']).text);
        return { ...base, input: { text: p.text, translation: p.tr } };
      }
      case 'sense': {
        const i = req.input as AiTasks['sense']['in'];
        const p = find(i.text);
        const e = entry(i.word, p.text);
        const known = new Set(e.senses.map((s) => s.gloss));
        if (!i.senses.every((s) => known.has(s))) throw new GateError(403, 'Unknown senses.');
        return { ...base, input: { word: e.form, text: p.text, senses: i.senses } };
      }
      case 'hint': {
        const i = req.input as AiTasks['hint']['in'];
        const p = find(i.text);
        const e = entry(i.word, p.text);
        const form = words(p.text).find((x) => lex.resolve(x) === e.lemma) ?? e.lemma;
        const answer = normalize(i.answer) === form || normalize(i.answer) === e.lemma ? form : e.senses[0].gloss;
        return { ...base, input: { word: e.lemma, answer, text: p.text } };
      }
      case 'audit':
        return {
          ...base,
          input: { level: book.level, passages: ps.slice(0, 80).map((p) => ({ a: p.text, b: p.tr })) },
        };
      case 'lesson':
        return {
          ...base,
          input: {
            level: book.level,
            text: ps
              .map((p) => p.text)
              .join('\n')
              .slice(0, 8000),
            translation:
              ps
                .map((p) => p.tr ?? '')
                .join('\n')
                .trim()
                .slice(0, 8000) || undefined,
          },
        };
    }
  }
}
