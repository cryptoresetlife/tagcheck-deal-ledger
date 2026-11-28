// A smoke test of the running site in headless Chrome: the ledger renders, search and each filter narrow it,
// sorting reorders it, a deal's record opens with its price table, and the page makes no request off its own origin.
//   node tools/smoke.mjs
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from './serve.mjs';

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find((p) => p && existsSync(p));
const PORT = 8139;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const profile = mkdtempSync(join(tmpdir(), 'tagcheck-smoke-'));
const server = await startServer(PORT);
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
let failures = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`); if (!ok) failures++; };

try {
  let portFile = null;
  for (let i = 0; i < 60 && !portFile; i++) {
    await sleep(250);
    if (existsSync(join(profile, 'DevToolsActivePort'))) portFile = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n');
  }
  const socket = new WebSocket(`ws://127.0.0.1:${portFile[0].trim()}${portFile[1].trim()}`);
  await new Promise((ready) => socket.addEventListener('open', ready));
  const waiting = new Map();
  const requests = [];
  let nextId = 1;
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
    const waiter = message.id && waiting.get(message.id);
    if (waiter) { waiting.delete(message.id); waiter(message.result || message.error); }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve) => { const id = nextId++; waiting.set(id, resolve); socket.send(JSON.stringify({ id, method, params, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Network.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  const run = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)).result?.value;
  const rows = () => run(`document.querySelectorAll('#deal-ledger .deal').length`);
  const open = async (hash) => { await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/${hash}` }, sessionId); await sleep(900); };

  await open('');
  const all = await rows();
  check('ledger renders every deal', all > 50, `${all} rows`);
  check('each row has product, store link, prices, verdict, check time', await run(`[...document.querySelectorAll('.deal')].every((d) => d.querySelector('h3 a') && d.querySelector('a.go[href^="https://"]') && d.querySelector('.price-now') && d.querySelector('.price-was') && d.querySelector('.stamp') && /Checked/.test(d.querySelector('.checked').textContent))`));

  await run(`(() => { const box = document.getElementById('search-box'); box.value = 'pizza oven'; box.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(200);
  const searched = await rows();
  check('search narrows the ledger', searched > 0 && searched < all, `${searched} rows for "pizza oven", hash ${await run('location.hash')}`);
  check('search matches only what was typed', await run(`[...document.querySelectorAll('.deal')].every((d) => /pizza/i.test(d.textContent) && /oven/i.test(d.textContent))`));

  await open('#/');
  for (const [group, pick] of [['cat', 1], ['min', 2], ['verdict', 1]]) {
    const label = await run(`(() => { const chips = document.querySelectorAll('[data-filter="${group}"]:not([disabled])'); const chip = chips[${pick}]; const text = chip.textContent; chip.click(); return text; })()`);
    await sleep(200);
    const n = await rows();
    const promised = Number(String(label).match(/(\d+)$/)?.[1]);
    check(`"${label}" chip filters`, n > 0 && n <= all && n === promised, `${n} rows, chip promised ${promised}`);
    await open('#/');
  }
  await run(`(() => { const s = document.getElementById('store-filter'); s.selectedIndex = 3; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await sleep(200);
  check('store picker filters to one store', await run(`new Set([...document.querySelectorAll('.deal .deal-meta b')].map((b) => b.textContent)).size === 1`), `${await rows()} rows`);

  await open('#/?sort=cheap');
  check('lowest-price sort is ascending', await run(`(() => { const p = [...document.querySelectorAll('.price-now')].map((e) => +e.textContent.replace(/[$,]/g, '')); return p.every((v, i) => !i || v >= p[i - 1]); })()`));
  await open('#/?sort=discount');
  check('discount sort is descending', await run(`(() => { const p = [...document.querySelectorAll('.price-cut')].map((e) => +e.textContent.replace(/[^0-9]/g, '')); return p.every((v, i) => !i || v <= p[i - 1]); })()`));
  check('discount on each row matches its two prices', await run(`[...document.querySelectorAll('.deal')].every((d) => { const now = +d.querySelector('.price-now').textContent.replace(/[$,]/g, ''); const was = +d.querySelector('.price-was s').textContent.replace(/[$,]/g, ''); return Math.round((1 - now / was) * 100) === +d.querySelector('.price-cut').textContent.replace(/[^0-9]/g, ''); })`));

  await open('#/');
  await run(`document.querySelector('.deal h3 a').click()`);
  await sleep(700);
  check('a deal record opens with its price table', await run(`!document.getElementById('deal-sheet').hidden && document.querySelectorAll('.record tbody tr').length >= 1 && !!document.querySelector('.sheet-verdict .stamp')`), await run('location.hash'));
  await open('#/?q=zzzzzz');
  check('an empty result says so', await run(`/No deal matches/.test(document.getElementById('deal-ledger').textContent)`));

  const foreign = requests.filter((url) => !url.startsWith(`http://127.0.0.1:${PORT}/`) && !url.startsWith('about:') && !url.startsWith('data:'));
  check('no request left the site', foreign.length === 0, foreign.slice(0, 3).join(' '));
  socket.close();
} finally {
  server.close();
  chrome.kill();
  await sleep(600);
  if (process.platform === 'win32') {
    try { execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${profile.split(/[\\/]/).pop()}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore' }); } catch {}
  }
  await sleep(400);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
