import fs from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

const old = Date.now() - 3_600_000;
const saved = (lemma: string, gloss: string, text: string, translation: string, extra = {}) => ({
  key: `es-en:${lemma}`,
  lang: 'es',
  to: 'en',
  lemma,
  gloss,
  pos: 'n',
  context: { text, translation, form: lemma, bookId: 'market', bookTitle: 'Sábado en el mercado' },
  stage: 0,
  due: old,
  added: old,
  right: 0,
  wrong: 0,
  streak: 0,
  seen: 1,
  lookups: 1,
  ...extra,
});
const market = (extra = {}) =>
  saved(
    'mercado',
    'market',
    'Lucía y Tomás van al mercado del pueblo.',
    'Lucía and Tomás go to the village market.',
    extra,
  );

async function open(page: Page, path = '/', settings = {}, words: { key: string }[] = [], imports: unknown[] = []) {
  const state = {
    imports,
    version: 1,
    settings: { onboarded: true, learn: 'es', know: 'en', level: 'A2', ...settings },
    words: Object.fromEntries(words.map((w) => [w.key, w])),
  };
  await page.addInitScript((s) => {
    if (!localStorage.getItem('lahilo.v1')) localStorage.setItem('lahilo.v1', s);
  }, JSON.stringify(state));
  await page.goto(`/#${path}`);
}

const state = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('lahilo.v1')!));
const btn = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const word = (page: Page, w: string) => page.locator('.w').getByText(w, { exact: true }).first();

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

test('onboarding leads to a fitting book', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Learn a language by reading it.' })).toBeVisible();
  await btn(page, /Français/).click();
  await btn(page, /Continue/).click();
  await btn(page, /Beginner/).click();
  await expect(page.getByText('Matches your A1 level').first()).toBeVisible();
  await expect(page.locator('.hero h1')).toHaveAttribute('lang', 'fr');
  await noOverflow(page);
});

test('placement check suggests a level', async ({ page }) => {
  await page.goto('/');
  await btn(page, /Continue/).click();
  await btn(page, /one-minute check/).click();
  for (let i = 0; i < 3; i++) await btn(page, 'I don’t know').click();
  await btn(page, 'Start at A1').click();
  await expect(page.locator('.book-card').first()).toBeVisible();
});

test('library search, filters, and shelf', async ({ page }) => {
  await open(page);
  await btn(page, 'My shelf').click();
  await expect(page.getByText('Your shelf is empty')).toBeVisible();
  await btn(page, 'Show all books').click();
  await page.getByLabel('Search books').fill('zzzz');
  await expect(page.getByText('No books match')).toBeVisible();
  await page.getByLabel('Search books').fill('sabado');
  await expect(page.locator('.book-card')).toHaveCount(1);
  await page.locator('.book-card').click();
  await btn(page, /Add to shelf/).click();
  await page.locator('.back').click();
  await btn(page, 'My shelf').click();
  await expect(page.locator('.book-card')).toHaveCount(1);
});

test('first lookup works before the full dictionary arrives', async ({ page }) => {
  await page.route('**/lexicon/**', (r) => r.abort());
  await open(page, '/read/market');
  await word(page, 'mercado').click();
  const card = page.getByRole('complementary', { name: 'Definition' });
  await expect(card).toContainText('market');
  await btn(page, /Save word/).click();
  await expect(card).toContainText('Saved');
  await btn(page, 'Close definition').click();
  await expect(word(page, 'mercado')).toHaveClass(/saved/);
  await page.goto('/#/words');
  await page.locator('.vocab-row').click();
  await expect(page.locator('blockquote')).toContainText('mercado');
});

test('sentence help, AI explanation, and translation views', async ({ page }) => {
  await open(page, '/read/market');
  await page.locator('.peek').first().click();
  const help = page.getByRole('complementary', { name: 'Passage help' });
  await expect(help).toContainText('Saturday');
  await btn(page, 'Break it down').click();
  await expect(help).toContainText('On this device');
  await btn(page, /Explain in depth/).click();
  await expect(help).toContainText('Demo model');
  await btn(page, 'Close sentence help').click();
  await btn(page, 'Show translation').click();
  await expect(page.locator('.tr').first()).toContainText('Saturday');
  await btn(page, 'Display settings').click();
  await btn(page, 'Line by line').click();
  await expect(page.locator('.inter').first()).toBeVisible();
  await btn(page, 'Larger text').click();
  expect((await state(page)).settings.fontSize).toBe(21);
  await noOverflow(page);
});

test('AI failure falls back to the local explanation', async ({ page }) => {
  await page.route('**/api/ai', (r) => r.fulfill({ status: 429, json: { error: 'Daily AI limit reached.' } }));
  await open(page, '/read/market');
  await page.locator('.peek').first().click();
  await btn(page, /Explain in depth/).click();
  await expect(page.getByText('Daily AI limit reached.')).toBeVisible();
  await expect(page.locator('.explain')).toContainText('On this device');
});

test('pages turn, resume, and prompt recall', async ({ page }) => {
  await open(page, '/read/market', { nudges: 'active', fontSize: 30 });
  await word(page, 'mercado').click();
  await btn(page, /Save word/).click();
  await btn(page, 'Close definition').click();
  await btn(page, 'Next page').click();
  const nudge = page.getByRole('region', { name: 'Quick check' });
  await nudge.getByRole('button', { name: 'market', exact: true }).click();
  await expect(nudge).toContainText('Correct');
  await btn(page, 'Keep reading').click();
  await expect(nudge).toBeHidden();
  await page.reload();
  await expect(page.locator('.pager')).toContainText('2 /');
  expect((await state(page)).words['es-en:mercado'].stage).toBe(1);
});

test('tapping an older saved word asks for recall first', async ({ page }) => {
  await open(page, '/read/market', { nudges: 'off' }, [market()]);
  await word(page, 'mercado').click();
  await expect(page.getByText('Do you remember what it means?')).toBeVisible();
  await btn(page, 'I forgot').click();
  await expect(page.locator('.senses')).toContainText('market');
  expect((await state(page)).words['es-en:mercado'].wrong).toBe(1);
});

test('finishing a chapter runs the check and saves missed words', async ({ page }) => {
  await open(page, '/read/market?c=1', { flow: 'scroll' });
  await btn(page, 'Finish chapter').click();
  await btn(page, 'Start check').click();
  for (let i = 0; i < 12; i++) {
    if (await page.locator('.summary').isVisible()) break;
    const skip = btn(page, 'I don’t know');
    if (await skip.isVisible()) await skip.click();
    else await page.locator('.option').first().click();
    await btn(page, 'Continue').click();
  }
  await expect(page.getByText('Book finished')).toBeVisible();
  await btn(page, 'Save for review').click();
  await expect(btn(page, 'Saved')).toBeDisabled();
  expect((await state(page)).progress['es:market'].finished).toBeTruthy();
  await page.getByRole('link', { name: 'Library', exact: true }).last().click();
  await expect(page.locator('.book-card .corner.done')).toBeVisible();
  await page.goto('/#/progress');
  await expect(page.locator('.stats dd').first()).not.toHaveText('0');
});

test('review escalates and retries misses', async ({ page }) => {
  await open(page, '/review', {}, [
    market({ wrong: 3 }),
    saved('queso', 'cheese', 'Necesitamos queso.', 'We need cheese.', { stage: 3, reviewed: old }),
  ]);
  await btn(page, 'Hint').click();
  await expect(page.locator('.hint')).toBeVisible();
  await btn(page, 'I don’t know').click();
  await btn(page, 'Continue').click();
  await page.getByLabel('Your answer').fill('queso');
  await btn(page, 'Check').click();
  await expect(page.locator('.feedback')).toContainText('Correct');
  await btn(page, 'Continue').click();
  await expect(page.getByText('One more try')).toBeVisible();
  await page.locator('.option', { hasText: 'market' }).click();
  await btn(page, 'Continue').click();
  await expect(page.getByRole('heading', { name: '1 of 2 on the first try' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('You’re all caught up')).toBeVisible();
});

test('study sets and word management', async ({ page }) => {
  await open(page, '/review');
  await expect(page.getByText('Nothing to review yet')).toBeVisible();
  await page.getByRole('link', { name: 'Add a starter set' }).click();
  await page.locator('.set-tile', { hasText: 'Core 250' }).click();
  await btn(page, 'Learn next 10').click();
  await btn(page, 'My words').click();
  await expect(page.locator('.vocab-row')).toHaveCount(10);
  await noOverflow(page);
  const dl = page.waitForEvent('download');
  await btn(page, /CSV/).click();
  expect(fs.readFileSync(await (await dl).path(), 'utf8').split('\n')).toHaveLength(11);
  await page.locator('.vocab-row').first().click();
  await btn(page, /I know this/).click();
  await btn(page, 'Known').click();
  await expect(page.locator('.vocab-row')).toHaveCount(1);
  await btn(page, /Remove/).click();
  await expect(page.getByText('No words match')).toBeVisible();
  await btn(page, 'Undo').click();
  await expect(page.locator('.vocab-row')).toHaveCount(1);
});

test('progress offers coaching', async ({ page }) => {
  await open(page, '/progress', {}, [market({ wrong: 2 })]);
  await expect(page.getByText('Words that need attention')).toBeVisible();
  await btn(page, /Get coaching tips/).click();
  await expect(page.locator('.advice li').first()).toBeVisible();
  await noOverflow(page);
});

test('studio import, lesson approval, and assignment pack', async ({ page, browser }) => {
  await open(page, '/studio');
  await expect(page.getByText('No imported texts')).toBeVisible();
  await page.getByRole('link', { name: /Import a text/ }).click();
  await btn(page, 'Continue').click();
  await expect(page.getByRole('alert')).toContainText('10 words');
  await btn(page, 'Fill with a sample').click();
  await btn(page, 'Continue').click();
  await expect(page.getByLabel('Translation 1')).toHaveValue(/Every morning/);
  await btn(page, 'Add to library').click();
  await expect(page.locator('.score')).toBeVisible();
  await btn(page, /Run in-depth review/).click();
  await btn(page, 'Confirm and send once').click();
  await expect(page.getByRole('heading', { name: 'In-depth review' })).toBeVisible();
  await btn(page, /Draft with AI/).click();
  await btn(page, 'Confirm and send once').click();
  await expect(page.getByText('Draft, needs approval')).toBeVisible();
  await btn(page, 'Approve lesson').click();
  await expect(page.getByText('Live', { exact: true })).toBeVisible();
  await noOverflow(page);
  await page.getByLabel('From', { exact: true }).fill('Ms. Rivera');
  await page.getByLabel('Instructions').fill('Read before Friday');
  const dl = page.waitForEvent('download');
  await btn(page, /Export reading pack/).click();
  const file = await (await dl).path();

  const student = await (await browser.newContext()).newPage();
  await open(student, '/studio');
  await student.locator('input[type=file]').setInputFiles({
    name: 'pack.json',
    mimeType: 'application/json',
    buffer: fs.readFileSync(file),
  });
  await expect(student.getByText('Assignment from Ms. Rivera')).toBeVisible();
  await student.goto('/#/');
  await expect(student.locator('.hero')).toContainText('Assigned reading');
  await student.context().close();

  await btn(page, /Delete text/).click();
  await btn(page, 'Delete').click();
  await expect(page.getByText('No imported texts')).toBeVisible();
});

test('untranslated import keeps line breaks and accepts custom meanings', async ({ page }) => {
  await page.addInitScript(() => {
    (globalThis as any).Translator = undefined;
  });
  await open(page, '/studio/new');
  await page.getByLabel('Title').fill('Poema');
  await page
    .getByLabel('Spanish text')
    .fill('La casa es grande y blanca\nel perro duerme en el jardín\n\nMi hermana come pan con zorblax en la cocina.');
  await btn(page, 'Continue').click();
  await btn(page, 'Add to library').click();
  await expect(page.getByText('No English translation')).toBeVisible();
  await page.getByRole('link', { name: 'Read', exact: true }).click();
  await expect(page.locator('.para').first().locator('br')).toHaveCount(1);
  await word(page, 'zorblax').click();
  await page.getByLabel('Your meaning').fill('honey');
  await btn(page, 'Save').click();
  expect((await state(page)).words['es-en:zorblax'].gloss).toBe('honey');
});

test('on-device translation fills in a missing translation', async ({ page }) => {
  await page.addInitScript(() => {
    (globalThis as any).Translator = {
      availability: async () => 'available',
      create: async () => ({ translate: async () => 'The house is big.' }),
    };
  });
  await open(page, '/studio/new');
  await page.getByLabel('Spanish text').fill('La casa es grande. El perro duerme en el jardín de mi madre.');
  await btn(page, /Translate on this device/).click();
  await expect(page.getByLabel('Translation 1')).toHaveValue('The house is big.');
});

test('settings: backup, restore, language, and erase', async ({ page }) => {
  await open(page, '/settings', {}, [market()]);
  const dl = page.waitForEvent('download');
  await btn(page, /Export backup/).click();
  const backup = fs.readFileSync(await (await dl).path());
  await btn(page, 'Dark').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByLabel('I’m learning').selectOption('en');
  expect((await state(page)).settings.know).toBe('es');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText('isn’t a valid Lahilo backup')).toBeVisible();
  await btn(page, 'Erase all data').click();
  await btn(page, 'Erase everything').click();
  await btn(page, /Continue/).click();
  await btn(page, /Beginner/).click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: backup });
  await expect(page.getByText('Backup restored')).toBeVisible();
  expect(Object.keys((await state(page)).words)).toHaveLength(1);
});

test('error states and static hosting without a server', async ({ page }) => {
  await page.route('**/api/**', (r) => r.fulfill({ status: 404, body: 'nope' }));
  await page.route('**/content/index.json', (r) => r.abort());
  await open(page);
  await expect(page.getByText('Couldn’t load the library')).toBeVisible();
  await page.unroute('**/content/index.json');
  await btn(page, 'Try again').click();
  await expect(page.locator('.book-card').first()).toBeVisible();
  await page.goto('/#/read/missing');
  await expect(page.getByText('Book not found')).toBeVisible();
  await page.goto('/#/read/alice');
  await expect(page.getByText('isn’t available in your language')).toBeVisible();
  await page.goto('/#/check/missing/0');
  await expect(page.getByText('Book not found')).toBeVisible();
  await page.goto('/#/nowhere');
  await expect(page.getByText('Page not found')).toBeVisible();
  await page.goto('/#/read/market');
  await page.locator('.peek').first().click();
  await expect(btn(page, 'Break it down')).toBeVisible();
  await expect(btn(page, /Explain in depth/)).toHaveCount(0);
});

const imported = (n = 2) => ({
  id: 'u-test',
  kind: 'import',
  level: 'A1',
  langs: ['es', 'en'],
  title: { es: 'Mi diario' },
  words: { es: 20 },
  chapters: [
    {
      title: { es: 'Uno' },
      paragraphs: [
        Array.from({ length: n }, () => [
          {
            es: 'Mi hermana compra queso en el mercado del pueblo.',
            en: 'My sister buys cheese at the village market.',
          },
          { es: 'Después camina hasta la casa de su abuela.', en: 'Then she walks to her grandmother’s house.' },
        ]).flat(),
      ],
    },
  ],
});

function aiCalls(page: Page) {
  const calls: any[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/api/ai')) calls.push(r.postDataJSON());
  });
  return calls;
}

test('AI on imported text asks for confirmation every time', async ({ page }) => {
  const calls = aiCalls(page);
  await open(page, '/studio/u-test', {}, [], [imported()]);
  await btn(page, 'Quick draft').click();
  await expect(page.getByText('On this device', { exact: true })).toBeVisible();
  await btn(page, 'Discard').click();

  const dialog = page.getByRole('dialog');
  await btn(page, /Draft with AI/).click();
  await expect(dialog).toContainText('AI provider');
  await expect(dialog).toContainText('may log');
  await expect(dialog).toContainText('you have the right to share this text');
  await btn(page, 'Keep on this device').click();
  await expect(dialog).toHaveCount(0);
  await btn(page, /Run in-depth review/).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(calls).toHaveLength(0);

  for (const n of [1, 2]) {
    await btn(page, /Draft with AI/).click();
    await btn(page, 'Confirm and send once').click();
    await expect(page.getByText('Demo model')).toBeVisible();
    expect(calls).toHaveLength(n);
    expect(calls[n - 1]).toMatchObject({ task: 'lesson', consent: true });
    await btn(page, 'Discard').click();
  }

  await page.route('**/api/ai', (r) => r.fulfill({ status: 429, json: { error: 'AI budget used up.' } }));
  await btn(page, /Run in-depth review/).click();
  await btn(page, 'Confirm and send once').click();
  await expect(page.getByText('AI budget used up.')).toBeVisible();
  await expect(btn(page, /Run in-depth review/)).toBeEnabled();
});

test('long imports say only part will be sent', async ({ page }) => {
  await open(page, '/studio/u-test', {}, [], [imported(50)]);
  await btn(page, /Run in-depth review/).click();
  await expect(page.getByRole('dialog')).toContainText('80 of 100 passages');
});

test('imported text stays out of reader AI and is off unless enabled', async ({ page }) => {
  const calls = aiCalls(page);
  const context = { text: 'Mi hermana compra queso en el mercado del pueblo.', form: 'queso', bookId: 'u-test' };
  const w = saved('queso', 'cheese', '', '', { stage: 3, reviewed: old, context });
  await open(page, '/read/u-test', {}, [w], [imported()]);
  await page.locator('.peek').first().click();
  await expect(btn(page, 'Break it down')).toBeVisible();
  await expect(btn(page, /Explain in depth/)).toHaveCount(0);
  await page.goto('/#/review');
  await btn(page, 'Hint').click();
  await expect(page.locator('.hint')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(calls).toHaveLength(0);

  await page.route('**/api/ai/status', (r) =>
    r.fulfill({ json: { mode: 'live', needsCode: false, remaining: 5, imports: false } }),
  );
  await page.goto('/#/studio/u-test');
  await page.reload();
  await expect(page.getByText('AI drafting is off for imported texts.')).toBeVisible();
  await expect(btn(page, /Draft with AI/)).toHaveCount(0);
  await expect(btn(page, /Run in-depth review/)).toHaveCount(0);
  await page.goto('/#/studio/market');
  await expect(btn(page, /Draft with AI/)).toBeVisible();
});

test('privacy policy is reachable before and after onboarding', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible();
  await expect(page).toHaveTitle('lahilo · Privacy policy');
  await noOverflow(page);
  await page.getByRole('link', { name: 'Back' }).click();
  await btn(page, /Continue/).click();
  await btn(page, /Beginner/).click();
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveTitle('lahilo · Settings');
  await page.getByRole('link', { name: 'Read the privacy policy' }).click();
  await expect(page.getByRole('heading', { name: 'Contact' })).toBeVisible();

  await page.getByRole('link', { name: 'email us' }).click();
  await expect(page.getByRole('heading', { name: 'Contact' })).toBeInViewport();
  expect(new URL(page.url()).hash).toBe('#/privacy');

  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible();
  await noOverflow(page);
});

test('a screen that fails to load after a release reloads the app once', async ({ page }) => {
  let loads = 0;
  page.on('load', () => loads++);
  let fail = true;
  await page.route('**/assets/Settings-*.js', (r) => {
    if (!fail) return r.continue();
    fail = false;
    return r.fulfill({ status: 404, body: '' });
  });
  await open(page, '/settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  expect(loads).toBe(2);

  await page.route('**/assets/Review-*.js', (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto('/#/review');
  await expect(page.getByText('Something went wrong')).toBeVisible();
  expect(loads).toBe(2);
});
