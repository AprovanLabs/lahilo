import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { apiHandler, staticHandler } from '../server/app';
import { Gate, type GateConfig, gateConfig } from '../server/gate';
import { fakeModel, type Model, openRouterModel } from '../server/models';
import { type AiRequest, Invalid, parseOutput, parseRequest, prompt } from '../src/core/ai';
import { flatten } from '../src/core/book';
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
    publicOnly: true,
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
    expect(full).toMatchObject({ publicOnly: true, code: CODE });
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
      input: { word: 'pueblo', text: p.text, senses: ['village', 'people'] },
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
});
