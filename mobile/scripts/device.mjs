// Drives a debug build on an iOS simulator or Android emulator.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: 'pipe', ...opts }).trim();

// Helpers installed in the page before each command.
const HELPERS = `
window.t = {
  all: (s) => [...document.querySelectorAll(s)],
  find(s, text) {
    const els = t.all(s);
    const label = (e) => (e.getAttribute('aria-label') || e.textContent).trim();
    return text === undefined ? els[0] : els.find((e) => label(e) === text) || els.find((e) => label(e).includes(text));
  },
  click(s, text) {
    const e = t.find(s, text);
    if (!e) throw new Error('Not found: ' + s + ' ' + (text ?? ''));
    e.click();
    return true;
  },
  text: (s) => document.querySelector(s)?.innerText ?? '',
  state: () => JSON.parse(localStorage.getItem('lahilo.v1') || 'null'),
  call: (m, o) => Capacitor.nativePromise('Lahilo', m, o || {}),
  file(s, name, body) {
    const input = document.querySelector(s);
    const dt = new DataTransfer();
    dt.items.add(new File([body], name));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  },
};`;

function iosDriver(id) {
  const app = 'app.aprovan.lahilo';
  const sim = (...a) => run('xcrun', ['simctl', ...a]);
  let dir;
  return {
    install() {
      try {
        sim('uninstall', id, app);
      } catch {}
      sim('install', id, at('build/ios/Build/Products/Debug-iphonesimulator/App.app'));
      dir = `${sim('get_app_container', id, app, 'data')}/tmp`;
      mkdirSync(dir, { recursive: true });
    },
    launch() {
      try {
        sim('terminate', id, app);
      } catch {}
      run('xcrun', ['simctl', 'launch', id, app], { env: { ...process.env, SIMCTL_CHILD_LAHILO_AUTOMATION: '1' } });
    },
    async raw(body) {
      const out = `${dir}/automation-out.json`;
      rmSync(out, { force: true });
      writeFileSync(`${dir}/automation-tmp`, body);
      renameSync(`${dir}/automation-tmp`, `${dir}/automation-in.js`);
      for (let i = 0; i < 600; i++) {
        if (existsSync(out)) {
          const r = JSON.parse(readFileSync(out, 'utf8'));
          if (r.error) throw new Error(r.error);
          return r.value;
        }
        await sleep(50);
      }
      throw new Error('The app did not respond');
    },
    shot: (f) => sim('io', id, 'screenshot', f),
    cleanBars: () =>
      sim(
        'status_bar',
        id,
        'override',
        '--time',
        '9:41',
        '--dataNetwork',
        'wifi',
        '--wifiMode',
        'active',
        '--wifiBars',
        '3',
        '--cellularMode',
        'active',
        '--cellularBars',
        '4',
        '--batteryState',
        'discharging',
        '--batteryLevel',
        '100',
      ),
    record(f) {
      const p = spawn('xcrun', ['simctl', 'io', id, 'recordVideo', '--codec=h264', '--force', f], { stdio: 'ignore' });
      return () =>
        new Promise((r) => {
          p.on('exit', r);
          p.kill('SIGINT');
        });
    },
    close() {},
  };
}

function androidDriver(id) {
  const app = 'com.aprovan.lahilo';
  const adb = (...a) => run('adb', ['-s', id, ...a]);
  const sh = (c) => adb('shell', c);
  let ws;
  let port;
  let seq = 0;
  const waiting = new Map();
  const connect = async () => {
    const pid = sh(`pidof ${app} || true`);
    if (!pid) throw new Error('The app is not running');
    port ??= adb('forward', 'tcp:0', `localabstract:webview_devtools_remote_${pid}`);
    const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    ws = new WebSocket(pages[0].webSocketDebuggerUrl);
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      waiting.get(m.id)?.(m);
      waiting.delete(m.id);
    };
    ws.onclose = () => {
      for (const f of waiting.values()) f({ error: { message: 'closed' } });
      waiting.clear();
      ws = undefined;
    };
    await new Promise((r, j) => {
      ws.onopen = r;
      ws.onerror = j;
    });
  };
  const demo = (c) => sh(`am broadcast -a com.android.systemui.demo -e command ${c}`);
  return {
    adb,
    sh,
    install() {
      const { version, build } = JSON.parse(readFileSync(at('version.json'), 'utf8'));
      try {
        adb('uninstall', app);
      } catch {}
      adb('install', '-r', at(`out/lahilo-${version}-${build}-debug.apk`));
    },
    launch() {
      ws?.close();
      ws = undefined;
      if (port) adb('forward', '--remove', `tcp:${port}`);
      port = undefined;
      sh(`am force-stop ${app}`);
      sh(`am start -W -n ${app}/.MainActivity`);
    },
    async raw(body) {
      if (!ws) await connect();
      const n = ++seq;
      const m = await new Promise((r) => {
        waiting.set(n, r);
        const expression = `(async () => { ${body}\n })()`;
        ws.send(
          JSON.stringify({
            id: n,
            method: 'Runtime.evaluate',
            params: { expression, awaitPromise: true, returnByValue: true, userGesture: true },
          }),
        );
      });
      if (m.error) throw new Error(m.error.message);
      if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description ?? 'error');
      return m.result.result.value;
    },
    shot: (f) => writeFileSync(f, execFileSync('adb', ['-s', id, 'exec-out', 'screencap', '-p'], { maxBuffer: 64e6 })),
    back: () => sh('input keyevent KEYCODE_BACK'),
    cleanBars() {
      sh('settings put global sysui_demo_allowed 1');
      demo('enter');
      demo('clock -e hhmm 0941');
      demo('battery -e level 100 -e plugged false');
      demo('network -e wifi show -e level 4 -e fully true');
      demo('network -e mobile hide');
      demo('notifications -e visible false');
    },
    record(f) {
      const p = spawn('adb', ['-s', id, 'shell', 'screenrecord', '--bit-rate', '12000000', '/sdcard/lahilo.mp4'], {
        stdio: 'ignore',
      });
      return () =>
        new Promise((r) => {
          p.on('exit', () => {
            adb('pull', '/sdcard/lahilo.mp4', f);
            r();
          });
          sh('pkill -INT screenrecord');
        });
    },
    close() {
      ws?.close();
      if (port) adb('forward', '--remove', `tcp:${port}`);
    },
  };
}

export function device(platform, id) {
  const d = platform === 'ios' ? iosDriver(id) : androidDriver(id);
  /** Run `fn(arg)` inside the page. */
  const js = async (fn, arg) => {
    const body = `${HELPERS}\nconst v = await (${fn})(${JSON.stringify(arg ?? null)});\nreturn JSON.stringify(v ?? null);`;
    return JSON.parse(await d.raw(body));
  };
  const until = async (fn, arg, what = String(fn), ms = 15000) => {
    const end = Date.now() + ms;
    let last;
    while (Date.now() < end) {
      try {
        if (await js(fn, arg)) return;
      } catch (e) {
        last = e;
      }
      await sleep(200);
    }
    throw new Error(`Timed out waiting for ${what}${last ? `: ${last.message}` : ''}`);
  };
  return {
    ...d,
    platform,
    js,
    until,
    see: (s, text) => until(([s, x]) => !!t.find(s, x ?? undefined), [s, text ?? null], `${s} ${text ?? ''}`),
    gone: (s) => until((s) => !t.find(s), s, `${s} to close`),
    async tap(s, text) {
      await until(([s, x]) => !!t.find(s, x ?? undefined), [s, text ?? null], `${s} ${text ?? ''}`);
      await js(([s, x]) => t.click(s, x ?? undefined), [s, text ?? null]);
      await sleep(350);
    },
    async go(path) {
      await js((p) => {
        location.hash = p;
      }, path);
      await sleep(400);
    },
    ready: () => until(() => !!document.querySelector('#root')?.children.length, null, 'the app to start', 30000),
    async seed(state, path = '/') {
      await js(
        async ([s, p]) => {
          localStorage.setItem('lahilo.v1', s);
          await t.call('saveState', { value: s });
          history.replaceState(null, '', `#${p}`);
          setTimeout(() => location.reload(), 50);
        },
        [JSON.stringify(state), path],
      );
      await sleep(1200);
      await until(() => !!document.querySelector('#root')?.children.length, null, 'reload');
      await sleep(500);
    },
    shot(f) {
      mkdirSync(dirname(f), { recursive: true });
      d.shot(f);
    },
  };
}
