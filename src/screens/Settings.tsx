import { Download, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getCode, STATIC_HOST, setCode, useAi } from '../app/data';
import { canSpeak, canTranslate, download, speak } from '../app/device';
import { actions, store, useStore, useToast } from '../app/store';
import { Field, Modal, Segmented, Toggle } from '../app/ui';
import { emptyState, parseState, type Settings, toCsv } from '../core/state';
import { LANG_NAMES, LANGS, type Lang, LEVEL_NAMES, LEVELS, type Level } from '../core/types';

const HELLO: Record<Lang, string> = {
  es: 'Hola, vamos a leer juntos.',
  en: 'Hello, let’s read together.',
  fr: 'Bonjour, lisons ensemble.',
};

export function SettingsScreen() {
  const state = useStore();
  const s = state.settings;
  const set = actions.settings;
  const toast = useToast();
  const ai = useAi();
  const [code, setC] = useState(getCode());
  const [confirm, setConfirm] = useState(false);
  const [device, setDevice] = useState<boolean>();
  useEffect(() => {
    canTranslate(s.learn, s.know).then(setDevice);
  }, [s.learn, s.know]);

  const lang = (k: 'learn' | 'know') => (
    <select
      value={s[k]}
      onChange={(e) => {
        const v = e.target.value as Lang;
        const o = k === 'learn' ? 'know' : 'learn';
        set(v === s[o] ? { [k]: v, [o]: s[k] } : { [k]: v });
      }}
    >
      {LANGS.map((l) => (
        <option key={l} value={l}>
          {LANG_NAMES[l]}
        </option>
      ))}
    </select>
  );

  const restore = async (f?: File) => {
    if (!f) return;
    try {
      const next = parseState(JSON.parse(await f.text()));
      const prev = store.state;
      store.set(() => next);
      toast('Backup restored', { label: 'Undo', run: () => store.set(() => prev) });
    } catch {
      toast('That file isn’t a valid Lahilo backup.');
    }
  };

  return (
    <main className="container narrow-c stack loose">
      <h1>Settings</h1>
      <section className="panel stack">
        <h2>Learning</h2>
        <div className="form-grid">
          <Field label="I’m learning">{lang('learn')}</Field>
          <Field label="Translations in">{lang('know')}</Field>
          <label className="field">
            <span>My level</span>
            <select value={s.level} onChange={(e) => set({ level: e.target.value as Level })}>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l} · {LEVEL_NAMES[l]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Daily goal</span>
            <select value={s.dailyGoal} onChange={(e) => set({ dailyGoal: Number(e.target.value) })}>
              {[5, 10, 15, 20, 30].map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="panel stack">
        <h2>Reading</h2>
        <div className="setting">
          <span>
            <strong>Quick checks while reading</strong>
            <small>A one-question recall prompt when you turn a page or come back to a book.</small>
          </span>
          <Segmented<Settings['nudges']>
            label="Quick checks"
            value={s.nudges}
            onChange={(nudges) => set({ nudges })}
            options={[
              ['off', 'Off'],
              ['gentle', 'Sometimes'],
              ['active', 'Often'],
            ]}
          />
        </div>
        <Toggle
          label="Recall before revealing"
          hint="When you tap a saved word, try to remember it first."
          checked={s.recallGate}
          onChange={(recallGate) => set({ recallGate })}
        />
        <Toggle label="Underline key words" checked={s.focusMarks} onChange={(focusMarks) => set({ focusMarks })} />
        <div className="setting">
          <strong>Layout</strong>
          <Segmented
            label="Layout"
            value={s.flow}
            onChange={(flow) => set({ flow })}
            options={[
              ['pages', 'Pages'],
              ['scroll', 'Scroll'],
            ]}
          />
        </div>
        <div className="setting">
          <strong>Theme</strong>
          <Segmented
            label="Theme"
            value={s.theme}
            onChange={(theme) => set({ theme })}
            options={[
              ['light', 'Light'],
              ['dark', 'Dark'],
            ]}
          />
        </div>
      </section>

      <section className="panel stack">
        <h2>Voice and translation</h2>
        {canSpeak() ? (
          <div className="setting">
            <label htmlFor="rate">
              <strong>Speaking speed</strong>
              <small>Uses the voices built into your device.</small>
            </label>
            <div className="row">
              <input
                id="rate"
                type="range"
                min={0.5}
                max={1.3}
                step={0.1}
                value={s.speechRate}
                onChange={(e) => set({ speechRate: Number(e.target.value) })}
              />
              <button type="button" className="btn small" onClick={() => speak(HELLO[s.learn], s.learn, s.speechRate)}>
                Test
              </button>
            </div>
          </div>
        ) : (
          <p className="muted">This browser doesn’t support reading aloud.</p>
        )}
        <p className="muted">
          On-device translation for imported texts:{' '}
          {device === undefined
            ? 'checking…'
            : device
              ? 'available in this browser.'
              : 'not available in this browser.'}
        </p>
      </section>

      <section className="panel stack">
        <h2>AI assistance</h2>
        {ai.status.mode === 'off' && (
          <p className="muted">
            {STATIC_HOST ? 'AI assistance isn’t available right now.' : 'AI assistance is off on this server.'} Lookups,
            explanations, quizzes, and lesson drafts all run on your device.
          </p>
        )}
        {ai.status.mode === 'fake' && (
          <p className="muted">
            A demo model is running. It imitates AI responses locally and sends nothing to an AI provider.
          </p>
        )}
        {ai.status.mode === 'live' && (
          <p className="muted">
            In-depth help is available for built-in books when you ask for it. {ai.status.remaining} requests left
            today.
          </p>
        )}
        {ai.status.mode !== 'off' && ai.status.imports && (
          <p className="muted">
            Studio can also use AI on text you import. It asks before sending anything, every time.
          </p>
        )}
        {ai.status.needsCode && (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              setCode(code.trim());
              ai.refresh();
              toast(code.trim() ? 'Access code saved for this session' : 'Access code cleared');
            }}
          >
            <input
              className="grow"
              type="password"
              aria-label="AI access code"
              placeholder="Access code"
              value={code}
              onChange={(e) => setC(e.target.value)}
              autoComplete="off"
            />
            <button type="submit" className="btn">
              Save
            </button>
          </form>
        )}
      </section>

      <section className="panel stack">
        <h2>Your data</h2>
        <p className="muted">
          Everything is stored in this browser. Export a backup to move to another device.{' '}
          <a href="#/privacy">Read the privacy policy</a>
        </p>
        <div className="row wrap">
          <button
            type="button"
            className="btn"
            onClick={() =>
              download(`lahilo-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state))
            }
          >
            <Download size={16} /> Export backup
          </button>
          <label className="btn file">
            <Upload size={16} /> Restore backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                restore(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            className="btn"
            onClick={() => download('lahilo-words.csv', toCsv(Object.values(state.words)), 'text/csv')}
          >
            Export words (CSV)
          </button>
          <button type="button" className="btn danger" onClick={() => setConfirm(true)}>
            Erase all data
          </button>
        </div>
      </section>

      <section className="credits muted small">
        <h2>Credits</h2>
        <p>
          Dictionary data comes from <a href="https://en.wiktionary.org">Wiktionary</a> via Matthias Buchmeier’s
          extracts, licensed <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a> and the{' '}
          <a href="https://www.gnu.org/licenses/fdl-1.3.html">GFDL</a>. Word frequencies from{' '}
          <a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a> (
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>). Word forms from{' '}
          <a href="https://github.com/michmech/lemmatization-lists">Lemmatization Lists</a> (
          <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>). The compiled dictionaries are shared under
          the same terms. See the <a href="/lexicon/ATTRIBUTION.md">full attribution</a>.
        </p>
        <p>
          Classic texts are in the public domain, mostly from Project Gutenberg. Graded stories were written for Lahilo.
        </p>
      </section>

      {confirm && (
        <Modal title="Erase all data?" onClose={() => setConfirm(false)}>
          <p>This removes your words, progress, and imported texts from this browser. It can’t be undone.</p>
          <div className="row end">
            <button type="button" className="btn" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn danger solid"
              onClick={() => {
                setCode('');
                location.hash = '';
                store.set(() => emptyState());
              }}
            >
              Erase everything
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
