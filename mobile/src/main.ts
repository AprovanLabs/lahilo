import { App } from '@capacitor/app';
import './mobile.css';
import { loadVoices, stopSpeaking } from './device';
import { isNative, native, platform } from './native';
import { backStep, NavStack } from './nav';

const KEY = 'lahilo.v1';

/** Keep a copy of reader data in app storage, which the system won't clear like web storage. */
async function persistState() {
  const proto = Storage.prototype;
  const { setItem, removeItem } = proto;
  const saved = await native.loadState().catch(() => ({ value: undefined }));
  const local = localStorage.getItem(KEY);
  if (saved.value) setItem.call(localStorage, KEY, saved.value);
  else if (local) await native.saveState({ value: local }).catch(() => {});

  let queue = Promise.resolve();
  const mirror = (value?: string) => {
    queue = queue.then(() => native.saveState({ value })).catch(() => {});
  };
  proto.setItem = function (k, v) {
    if (this === localStorage && k === KEY) {
      mirror(String(v));
      try {
        setItem.call(this, k, v);
      } catch {
        // The native copy holds data too large for web storage.
      }
      return;
    }
    setItem.call(this, k, v);
  };
  proto.removeItem = function (k) {
    if (this === localStorage && k === KEY) mirror(undefined);
    removeItem.call(this, k);
  };
}

function syncTheme() {
  const root = document.documentElement;
  const apply = () => native.setTheme({ dark: root.dataset.theme === 'dark' }).catch(() => {});
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  apply();
}

/** Close the topmost layer inside the current screen. */
function closeLayer() {
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
  if (dialog) {
    dialog.close();
    return true;
  }
  if (document.querySelector('.reader .sheet, .reader .popover')) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return true;
  }
  const nudge = document.querySelector<HTMLElement>('.nudge-x');
  if (nudge) {
    nudge.click();
    return true;
  }
  const inner = [...document.querySelectorAll<HTMLButtonElement>('button.link, .welcome button')].find((b) =>
    ['Back', 'Choose myself', 'Edit text'].includes(b.textContent?.trim() ?? ''),
  );
  if (inner) {
    inner.click();
    return true;
  }
  return false;
}

function handleBack() {
  const nav = new NavStack(location.hash);
  addEventListener('hashchange', () => {
    nav.moved(location.hash);
    stopSpeaking();
  });
  const back = (canGoBack: boolean) => {
    if (closeLayer()) return;
    if (document.querySelector('.welcome')) {
      if (platform === 'android') App.minimizeApp();
      return;
    }
    const step = backStep(nav.stack, canGoBack);
    if (step.kind === 'exit') {
      if (platform === 'android') App.minimizeApp();
    } else if (step.kind === 'history') {
      nav.expect('back');
      history.back();
    } else {
      nav.expect('replace');
      location.replace(`#${step.to}`);
    }
  };
  if (platform === 'android') {
    App.addListener('backButton', ({ canGoBack }) => back(canGoBack));
  } else {
    App.toggleEdgeGestureHandler({ enabled: true }).catch(() => {});
    App.addListener('edgeGesture', (e) => {
      if (e.phase === 'commit' && e.swipeEdge === 'left' && (e.progress ?? 0) > 0.2) back(history.length > 1);
    });
  }
}

/** Android often labels JSON and Markdown files generically, which would grey them out in the picker. */
function widenFilePickers() {
  if (platform !== 'android') return;
  addEventListener(
    'click',
    (e) => {
      const el = e.target;
      if (el instanceof HTMLInputElement && el.type === 'file' && el.accept && !el.accept.includes('octet-stream'))
        el.accept = `${el.accept},text/markdown,text/x-markdown,application/octet-stream`;
    },
    true,
  );
}

/** Opening a bundled text file in place would leave no way back, so show it in a dialog. */
function showLocalDocs() {
  addEventListener('click', async (e) => {
    const href = (e.target as Element).closest?.('a')?.getAttribute('href');
    if (!href || !/^\/[^/].*\.md$/.test(href)) return;
    e.preventDefault();
    const text = await fetch(href)
      .then((r) => (r.ok ? r.text() : ''))
      .catch(() => '');
    const [first, ...rest] = (text || '# Document\n\nThis document couldn’t be opened.').trim().split('\n');
    const dialog = document.createElement('dialog');
    dialog.className = 'modal';
    dialog.innerHTML =
      '<div class="modal-body"><header class="row between"><h2></h2></header><p class="local-doc"></p><button type="button" class="btn">Close</button></div>';
    dialog.querySelector('h2')!.textContent = first.replace(/^#+\s*/, '');
    dialog.querySelector('p')!.textContent = rest
      .join('\n')
      .trim()
      .replace(/```\w*\n?/g, '')
      .replace(/\*\*|`|^#+ /gm, '');
    dialog.querySelector('button')!.onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  });
}

async function start() {
  document.documentElement.dataset.platform = platform;
  if (isNative) {
    await Promise.all([persistState().catch(() => {}), loadVoices()]);
    syncTheme();
    handleBack();
    widenFilePickers();
    showLocalDocs();
    App.addListener('pause', stopSpeaking);
  }
  await import('../../src/main');
}

start();
