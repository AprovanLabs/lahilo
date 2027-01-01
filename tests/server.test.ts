import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { apiHandler, staticHandler } from '../server/app';
import { Gate, type GateConfig, gateConfig } from '../server/gate';
import { fakeModel, type Model, openRouterModel } from '../server/models';
import {
  type AiRequest,
  IMPORT_LIMITS,
  Invalid,
  importExcerpt,
  importTooLarge,
  parseOutput,
  parseRequest,
  prompt,
} from '../src/core/ai';
import { flatten } from '../src/core/book';
import type { Book } from '../src/core/types';
import { book, esEn, lexicons, library } from './helpers';

const p = flatten(book('market'), 'es', 'en')[1];
const base = { from: 'es', to: 'en', bookId: 'market' } as const;
const explain: AiRequest = { ...base, task: 'explain', input: { text: p.text, translation: p.tr } };
const CODE = 'correct-horse-battery';

function paid(over: Partial<GateConfig> = {}, cost = 0.004) {
  const seen: AiRequest[] = [];
  const inner = fakeModel(lexicons);
  const model: Model = {
    origin: 'ai',
    name: 'stub',
    async complete(req) {
      seen.push(req);
      return { output: (await inner.complete(req)).output, cost };
    },
  };
  const cfg: GateConfig = {
    model,
    code: CODE,
    dailyLimit: 10,
    budgetUsd: 1,
    perClientHourly: 10,
    allowImports: false,
    ...over,
  };
  return { gate: new Gate(cfg, library, lexicons), seen };
}

describe('AI gate', () => {
  it('is off by default and refuses incomplete live config', async () => {
    expect(gateConfig({}, lexicons).model).toBeUndefined();
    const partial = gateConfig({ LAHILO_AI: 'live', OPENROUTER_API_KEY: 'x' }, lexicons);
    expect(partial.model).toBeUndefined();
    expect(partial.warning).toContain('LAHILO_AI_BUDGET_USD');
    const full = gateConfig(
      {
        LAHILO_AI: 'live',
        OPENROUTER_API_KEY: 'x',
        LAHILO_AI_CODE: CODE,
        LAHILO_AI_DAILY_LIMIT: '5',
        LAHILO_AI_BUDGET_USD: '0.25',
      },
      lexicons,
    );
    expect(full).toMatchObject({ allowImports: false, code: CODE });
    await expect(new Gate(gateConfig({}, lexicons), library, lexicons).run(explain, 'c')).rejects.toMatchObject({
      status: 503,
    });
  });

  it('requires the access code', async () => {
    const { gate, seen } = paid();
    await expect(gate.run(explain, 'c', 'nope')).rejects.toMatchObject({ status: 401 });
    expect(seen).toHaveLength(0);
  });

  it('caches and deduplicates calls', async () => {
    const { gate, seen } = paid();
    await Promise.all([gate.run(explain, 'c', CODE), gate.run(explain, 'c', CODE)]);
    expect((await gate.run(explain, 'c', CODE)).cached).toBe(true);
    expect(seen).toHaveLength(1);
  });

  it('enforces daily, hourly, and budget limits', async () => {
    const other: AiRequest = { ...explain, input: { text: flatten(book('market'), 'es')[2].text } };
    for (const over of [{ dailyLimit: 1 }, { perClientHourly: 1 }, { budgetUsd: 0.012 }]) {
      const { gate } = paid(over);
      await gate.run(explain, 'c', CODE);
      await expect(gate.run(other, 'c', CODE)).rejects.toMatchObject({ status: 429 });
    }
  });

  it('sends only library text to a paid model', async () => {
    const { gate, seen } = paid();
    await expect(gate.run({ ...explain, bookId: 'u-private' }, 'c', CODE)).rejects.toMatchObject({ status: 403 });
    await expect(gate.run({ ...explain, input: { text: 'my private diary' } }, 'c', CODE)).rejects.toMatchObject({
      status: 403,
    });
    await gate.run({ ...explain, input: { text: p.text, translation: 'smuggled' } }, 'c', CODE);
    await gate.run(
      {
        ...base,
        task: 'plan',
        input: { level: 'A2', stats: 'saved=3 smuggled', books: [{ id: 'x', title: 'smuggled', level: 'A1' }] },
      },
      'c',
      CODE,
    );
    expect(JSON.stringify(seen)).not.toContain('smuggled');
  });

  it('answers every task with the fake model', async () => {
    const { gate } = paid();
    const senses = esEn.lookup('pueblo')!.senses.map((s) => s.gloss);
    const reqs: AiRequest[] = [
      explain,
      { ...base, task: 'hint', input: { word: 'mercado', answer: 'market', text: p.text } },
      { ...base, task: 'audit', input: { passages: [{ a: 'x' }], level: 'A1' } },
      { ...base, task: 'lesson', input: { text: 'x', level: 'A1' } },
      { ...base, task: 'plan', input: { level: 'A1', stats: 'saved=1', books: [] } },
    ];
    if (senses.length > 1) reqs.push({ ...base, task: 'sense', input: { word: 'pueblo', text: p.text, senses } });
    for (const r of reqs) {
      expect(prompt(r).maxTokens).toBeGreaterThan(0);
      expect((await gate.run(r, 'c', CODE)).origin).toBe('ai');
    }
    const fake = new Gate(
      { ...gateConfig({ LAHILO_AI: 'fake' }, lexicons), model: fakeModel(lexicons) },
      library,
      lexicons,
    );
    const sense = {
      ...base,
      task: 'sense',
      input: { word: 'pueblo', text: p.text, senses },
    } as AiRequest;
    expect((await fake.run(sense, 'c')).origin).toBe('fake');
  });

  it('rejects malformed input and output', async () => {
    expect(() => parseRequest({ task: 'hack' })).toThrow(Invalid);
    expect(() => parseOutput(explain, {})).toThrow(Invalid);
    const hint: AiRequest = { ...base, task: 'hint', input: { word: 'mercado', answer: 'market', text: '' } };
    expect(() => parseOutput(hint, { hint: 'It is a market' })).toThrow(Invalid);
    const bad: Model = { origin: 'ai', name: 'bad', complete: async () => ({ output: null, cost: 0.001 }) };
    await expect(paid({ model: bad }).gate.run(explain, 'c', CODE)).rejects.toMatchObject({ status: 502 });
  });

  it('parses provider responses through an injected fetch', async () => {
    const f = (async () =>
      Response.json({
        choices: [{ message: { content: '```json\n{"summary":"ok"}\n```' } }],
        usage: { cost: 0.002 },
      })) as typeof fetch;
    expect(await openRouterModel({ key: 'k', model: 'm', fetch: f }).complete(explain)).toEqual({
      output: { summary: 'ok' },
      cost: 0.002,
    });
  });
});

describe('AI on imported text', () => {
  const mine = { from: 'es', to: 'en', bookId: 'u-1', consent: true } as const;
  const lesson: AiRequest = { ...mine, task: 'lesson', input: { text: p.text, translation: p.tr, level: 'A1' } };
  const review: AiRequest = { ...mine, task: 'audit', input: { passages: [{ a: p.text, b: p.tr }], level: 'A1' } };
  const on = (over: Partial<GateConfig> = {}) => paid({ allowImports: true, ...over });
  const live = {
    LAHILO_AI: 'live',
    OPENROUTER_API_KEY: 'x',
    LAHILO_AI_CODE: CODE,
    LAHILO_AI_DAILY_LIMIT: '5',
    LAHILO_AI_BUDGET_USD: '0.25',
  };

  it('needs its own setting and never loosens the live guards', async () => {
    for (const env of [live, { LAHILO_AI: 'fake' }]) {
      expect(gateConfig(env, lexicons).allowImports).toBe(false);
      expect(gateConfig({ ...env, LAHILO_AI_IMPORTS: 'on' }, lexicons).allowImports).toBe(true);
    }
    expect(gateConfig({ LAHILO_AI_IMPORTS: 'on' }, lexicons)).toMatchObject({ allowImports: false });
    const noBudget = { ...live, LAHILO_AI_IMPORTS: 'on', LAHILO_AI_BUDGET_USD: '' };
    expect(gateConfig(noBudget, lexicons).model).toBeUndefined();
    const { gate, seen } = paid();
    expect(gate.status().imports).toBe(false);
    await expect(gate.run(lesson, 'c', CODE)).rejects.toMatchObject({ status: 403 });
    expect(seen).toHaveLength(0);
  });

  it('requires consent on each request and excludes reader tasks', async () => {
    const { gate, seen } = on();
    expect(gate.status().imports).toBe(true);
    await expect(gate.run({ ...lesson, consent: undefined }, 'c', CODE)).rejects.toMatchObject({ status: 403 });
    expect(parseRequest({ ...lesson, consent: 'yes' }).consent).toBeUndefined();
    await expect(gate.run({ ...explain, ...mine }, 'c', CODE)).rejects.toMatchObject({ status: 403 });
    const hint: AiRequest = { ...mine, task: 'hint', input: { word: 'mercado', answer: 'market', text: p.text } };
    await expect(gate.run(hint, 'c', CODE)).rejects.toMatchObject({ status: 403 });
    expect(seen).toHaveLength(0);
  });

  it('runs both Studio tasks without caching or forwarding the id', async () => {
    const { gate, seen } = on();
    await gate.run(parseRequest(lesson), 'c', CODE);
    expect((await gate.run(parseRequest(lesson), 'c', CODE)).cached).toBe(false);
    await gate.run(parseRequest(review), 'c', CODE);
    expect(seen).toHaveLength(3);
    expect(seen[0]).toEqual({ task: 'lesson', from: 'es', to: 'en', input: lesson.input });
  });

  it('shares the access code and limits', async () => {
    await expect(on().gate.run(lesson, 'c', 'nope')).rejects.toMatchObject({ status: 401 });
    for (const over of [{ dailyLimit: 1 }, { perClientHourly: 1 }, { budgetUsd: 0.012 }]) {
      const { gate } = on(over);
      await gate.run(explain, 'c', CODE);
      await expect(gate.run(lesson, 'c', CODE)).rejects.toMatchObject({ status: 429 });
    }
  });

  it('rejects oversized input', async () => {
    const { gate, seen } = on();
    const long = 'a'.repeat(IMPORT_LIMITS.chars + 1);
    const many = (n: number, size: number) => Array.from({ length: n }, () => ({ a: 'a'.repeat(size) }));
    const bad: AiRequest[] = [
      { ...mine, task: 'lesson', input: { text: long, level: 'A1' } },
      { ...mine, task: 'lesson', input: { text: 'hola', translation: long, level: 'A1' } },
      { ...mine, task: 'audit', input: { passages: many(IMPORT_LIMITS.passages + 1, 5), level: 'A1' } },
      { ...mine, task: 'audit', input: { passages: many(1, IMPORT_LIMITS.passageChars + 1), level: 'A1' } },
      { ...mine, task: 'audit', input: { passages: many(10, 1000), level: 'A1' } },
    ];
    for (const r of bad) {
      expect(() => parseRequest(r)).toThrow(expect.objectContaining({ status: 413 }));
      await expect(gate.run(r, 'c', CODE)).rejects.toMatchObject({ status: 413 });
    }
    expect(seen).toHaveLength(0);
  });

  it('trims long imports to fit the limits', () => {
    const make = (n: number, size: number): Book => ({
      ...book('market'),
      kind: 'import',
      chapters: [
        { title: {}, paragraphs: [Array.from({ length: n }, () => ({ es: 'a'.repeat(size), en: 'b'.repeat(size) }))] },
      ],
    });
    expect(importExcerpt(make(3, 50), 'es', 'en', 'audit')).toMatchObject({
      count: 3,
      partial: false,
      translated: true,
    });
    for (const b of [make(500, 20), make(50, 1000), make(2, 20000)])
      for (const task of ['audit', 'lesson'] as const) {
        const x = importExcerpt(b, 'es', 'en', task);
        expect(x.partial).toBe(true);
        expect(x.count).toBeGreaterThan(0);
        expect(importTooLarge(task, x.input)).toBeUndefined();
      }
  });
});

describe('http', () => {
  let server: http.Server;
  let url = '';
  beforeAll(async () => {
    const gate = new Gate(
      { ...gateConfig({ LAHILO_AI: 'fake' }, lexicons), model: fakeModel(lexicons) },
      library,
      lexicons,
    );
    const api = apiHandler(gate);
    const files = staticHandler('public');
    server = http.createServer((req, res) => void api(req, res, () => files(req, res)));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => {
    server.close();
  });
  const post = (body: string, type = 'application/json') =>
    fetch(`${url}/api/ai`, { method: 'POST', headers: { 'content-type': type }, body });

  it('serves the API', async () => {
    expect(await (await fetch(`${url}/api/ai/status`)).json()).toMatchObject({ mode: 'fake' });
    expect((await post(JSON.stringify(explain))).status).toBe(200);
    expect((await post('{')).status).toBe(400);
    const mine = { from: 'es', to: 'en', task: 'lesson', consent: true };
    expect((await post(JSON.stringify({ ...mine, input: { text: 'hola' } }))).status).toBe(403);
    expect((await post(JSON.stringify({ ...mine, input: { text: 'a'.repeat(9000) } }))).status).toBe(413);
    expect((await post('x', 'text/plain')).status).toBe(415);
    expect((await fetch(`${url}/api/nope`)).status).toBe(404);
  });
  it('serves compressed files and blocks traversal', async () => {
    const r = await fetch(`${url}/content/index.json`, { headers: { 'accept-encoding': 'gzip' } });
    expect(r.headers.get('content-encoding')).toBe('gzip');
    expect(
      (await fetch(`${url}/content/index.json`, { headers: { 'if-none-match': r.headers.get('etag')! } })).status,
    ).toBe(304);
    expect((await fetch(`${url}/..%2fpackage.json`)).status).toBe(403);
    expect((await fetch(`${url}/missing.json`)).status).toBe(404);
  });
  it('serves directory pages and survives invalid paths', async () => {
    for (const p of ['/privacy', '/privacy/', '/account/privacy-policy']) {
      const r = await fetch(url + p);
      expect(r.headers.get('content-type')).toContain('text/html');
      expect(await r.text()).toContain('<h1>Privacy policy</h1>');
    }
    expect((await fetch(`${url}/%00`)).status).toBe(404);
    expect((await fetch(`${url}/${'a'.repeat(300)}.json`)).status).toBe(404);
  });
});
