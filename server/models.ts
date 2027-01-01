import { type AiRequest, type AiTasks, prompt } from '../src/core/ai';
import { explainLocally, localNotes, profile } from '../src/core/analyze';
import { type Lexicon, rankByContext, shortGloss } from '../src/core/lexicon';
import { words } from '../src/core/text';
import type { Lang, Level } from '../src/core/types';

export type Completion = { output: unknown; cost: number };
export interface Model {
  origin: 'fake' | 'ai';
  name: string;
  complete(req: AiRequest): Promise<Completion>;
}

export type LexiconSource = (from: Lang, to: Lang) => Lexicon;

/** Deterministic stand-in for a language model. Makes no network calls. */
export function fakeModel(lexicons: LexiconSource, delay = 0): Model {
  return {
    origin: 'fake',
    name: 'fake',
    async complete(req) {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      return { output: fake(req, lexicons(req.from, req.to)), cost: 0 };
    },
  };
}

function fake(req: AiRequest, lex: Lexicon): unknown {
  switch (req.task) {
    case 'explain': {
      const i = req.input as AiTasks['explain']['in'];
      const e = explainLocally(i.text, i.translation, lex, 'A1');
      return { summary: i.translation ? `In plain terms: ${i.translation} ${e.summary}` : e.summary, points: e.points };
    }
    case 'sense': {
      const i = req.input as AiTasks['sense']['in'];
      const ranked = rankByContext(
        i.senses.map((gloss) => ({ pos: 'n', gloss })),
        i.text,
      );
      const index = Math.max(0, i.senses.indexOf(ranked[0].gloss));
      return { index, why: `“${shortGloss(i.senses[index])}” fits the way “${i.word}” is used in this sentence.` };
    }
    case 'hint': {
      const i = req.input as AiTasks['hint']['in'];
      const e = lex.lookup(i.word);
      const kind =
        { n: 'a thing or person', v: 'an action', a: 'a quality', d: 'how or when something happens' }[
          e?.senses[0].pos as string
        ] ?? 'a common expression';
      return { hint: `Think of ${kind}. Reread the sentence and ask what would fit there.` };
    }
    case 'audit': {
      const i = req.input as AiTasks['audit']['in'];
      const text = i.passages.map((p) => p.a).join('\n');
      const p = profile(text, lex);
      const longest = i.passages.reduce((b, x, k) => (x.a.length > i.passages[b].a.length ? k : b), 0);
      const issues = [
        {
          severity: 'info',
          title: 'Pacing check',
          detail: `The densest passage here could be split for ${i.level} readers: “${i.passages[longest].a.slice(0, 80)}${i.passages[longest].a.length > 80 ? '…' : ''}”`,
          where: `Passage ${longest + 1}`,
        },
      ];
      if (i.passages.some((x) => !x.b))
        issues.push({
          severity: 'warn',
          title: 'Incomplete translation',
          detail: 'Some passages have no translation to check against.',
          where: '',
        });
      return { level: p.level, issues };
    }
    case 'lesson': {
      const i = req.input as AiTasks['lesson']['in'];
      const counts = new Map<string, number>();
      for (const w of words(i.text)) {
        const m = lex.resolve(w);
        if (m && lex.isStudyWord(m) && (lex.rank(m) ?? 9999) > 200 && (lex.rank(m) ?? 9999) < 6000)
          counts.set(m, (counts.get(m) ?? 0) + 1);
      }
      const focus = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([w]) => w);
      const q = {
        es: '¿Cuál de estas palabras aparece en el texto?',
        en: 'Which of these words appears in the text?',
        fr: 'Lequel de ces mots apparaît dans le texte ?',
      }[req.from];
      const absent = [...lex.ranks.keys()]
        .slice(400, 900)
        .filter((w) => lex.isStudyWord(w) && !counts.has(w) && !i.text.toLowerCase().includes(w));
      const questions = focus.slice(0, 2).map((w, k) => ({ q, options: [w, absent[k * 7 + 3], absent[k * 11 + 20]] }));
      return { focus, questions, notes: localNotes(i.text, req.from) };
    }
    case 'plan': {
      const i = req.input as AiTasks['plan']['in'];
      const book = i.books.find((b) => b.level === (i.level as Level)) ?? i.books[0];
      return {
        summary: `A steady ${i.level} routine: a few minutes of recall, then one sitting with ${book?.title ?? 'a short story'}.`,
        advice: [
          'Say each answer out loud before you check it.',
          'Reread yesterday’s last page without opening the translation.',
          'Save no more than five new words per sitting.',
        ],
        bookId: book?.id,
      };
    }
  }
}

export function openRouterModel(opts: { key: string; model: string; fetch?: typeof fetch }): Model {
  const f = opts.fetch ?? fetch;
  return {
    origin: 'ai',
    name: opts.model,
    async complete(req) {
      const p = prompt(req);
      const res = await f('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { authorization: `Bearer ${opts.key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: opts.model,
          max_tokens: p.maxTokens,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          usage: { include: true },
          messages: [
            { role: 'system', content: p.system },
            { role: 'user', content: p.user },
          ],
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`Model request failed (${res.status})`);
      const body: any = await res.json();
      const cost = typeof body.usage?.cost === 'number' ? body.usage.cost : 0.01;
      const content: string = body.choices?.[0]?.message?.content ?? '';
      try {
        return { output: JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, '')), cost };
      } catch {
        return { output: null, cost };
      }
    },
  };
}
