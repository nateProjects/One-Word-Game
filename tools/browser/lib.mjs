// Drives headless Chrome over the DevTools protocol, for browser checks that
// the unit tests can't do. Needs Google Chrome and Node 22 or later (for the
// built-in WebSocket); nothing to install.
//
//   import { start, sleep } from './lib.mjs';
//   const b = await start({ root: 'native/www', deadlineMs: 60000 });
//   await b.nav(`${b.base}/launcher.html`);
//   console.log(await b.evalJs('document.title'));
//   b.finish(0);
//
// start() serves `root` over http on a free port and opens Chrome with a
// throwaway profile. Every check gets a deadline: when it passes, Chrome and
// the server are stopped and the process exits with 1. Set CHROME to use a
// different browser binary.

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFile, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function serve(root) {
  const base = resolve(root);
  const server = createServer((req, res) => {
    const file = normalize(join(base, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!file.startsWith(base)) { res.writeHead(403).end(); return; }
    readFile(file, (err, data) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(data);
    });
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

export async function start({ root = '.', deadlineMs = 120000 } = {}) {
  const server = await serve(root);
  const port = server.address().port;
  const profile = mkdtempSync(join(tmpdir(), 'one-word-chrome-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run',
    `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });

  const finish = (code = 0) => {
    try { chrome.kill(); } catch {}
    server.close();
    setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); }, 300);
  };
  setTimeout(() => { console.log(`Deadline of ${deadlineMs / 1000}s passed; stopping.`); finish(1); }, deadlineMs).unref();

  // Chrome prints its DevTools address on stderr once it's listening.
  const wsUrl = await new Promise((res, rej) => {
    let buf = '';
    chrome.stderr.on('data', d => { buf += d; const m = buf.match(/ws:\/\/[^\s]+/); if (m) res(m[0]); });
    chrome.on('exit', () => rej(new Error(`Chrome exited; is it at ${CHROME}?`)));
  }).catch(e => { console.log(e.message); finish(1); });
  const devtools = new URL(wsUrl);
  const targets = await (await fetch(`http://${devtools.host}/json`)).json();
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);

  let id = 0;
  const pending = new Map();
  const listeners = {};
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    else if (d.method) (listeners[d.method] || []).forEach(cb => cb(d.params));
  };
  const on = (method, cb) => { (listeners[method] ||= []).push(cb); };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };
  const nav = async (url, wait = 800) => { await send('Page.navigate', { url }); await sleep(wait); };
  const waitFor = async (expr, timeoutMs = 10000) => {
    for (const end = Date.now() + timeoutMs; Date.now() < end; await sleep(150)) {
      const v = await evalJs(expr).catch(() => null);
      if (v) return v;
    }
    return null;
  };
  const screenshot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64');

  await send('Page.enable');
  await send('Runtime.enable');
  return { base: `http://127.0.0.1:${port}`, send, on, evalJs, nav, waitFor, screenshot, finish };
}
