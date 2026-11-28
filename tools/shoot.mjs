// Take the entry's screenshots: real renders of app/ in headless Chrome, saved unedited as JPEG.
//   node tools/shoot.mjs            (reads tools/shots.json, writes screenshots/)
// It serves app/ itself, drives Chrome over the DevTools protocol (Node's built-in WebSocket), and always
// closes Chrome and removes its temporary profile, even when a shot fails.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = JSON.parse(readFileSync(join(root, 'tools', 'shots.json'), 'utf8'));
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p));
const PORT = 8137;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function connect(url) {
  const socket = new WebSocket(url);
  const waiting = new Map();
  let nextId = 1;
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && waiting.has(message.id)) {
      const { resolve, reject } = waiting.get(message.id);
      waiting.delete(message.id);
      message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return new Promise((ready, fail) => {
    socket.addEventListener('open', () => ready({ send, close: () => socket.close() }));
    socket.addEventListener('error', () => fail(new Error('cannot reach Chrome')));
  });
}

async function takeShot(browser, shot) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => browser.send(method, params, sessionId);
  const { width, height } = shot.viewport;
  await page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await page('Page.enable');
  await page('Page.navigate', { url: `http://127.0.0.1:${PORT}/${shot.path}` });
  await sleep(900);
  for (const step of shot.steps || []) {
    await page('Runtime.evaluate', { expression: step, awaitPromise: true });
    await sleep(350);
  }
  const { data } = await page('Page.captureScreenshot', { format: 'jpeg', quality: shot.quality || 88 });
  const file = join(root, 'screenshots', shot.file);
  writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(`${shot.file}: ${width}x${height}, ${Buffer.from(data, 'base64').length} bytes`);
  await browser.send('Target.closeTarget', { targetId });
}

const profile = mkdtempSync(join(tmpdir(), 'tagcheck-shots-'));
const server = await startServer(PORT);
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
try {
  let portFile = null;
  for (let i = 0; i < 60 && !portFile; i++) {
    await sleep(250);
    if (existsSync(join(profile, 'DevToolsActivePort'))) portFile = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n');
  }
  if (!portFile) throw new Error('Chrome did not start');
  const browser = await connect(`ws://127.0.0.1:${portFile[0].trim()}${portFile[1].trim()}`);
  mkdirSync(join(root, 'screenshots'), { recursive: true });
  for (const shot of shots) await takeShot(browser, shot);
  await browser.send('Browser.close').catch(() => {});
  browser.close();
} finally {
  server.close();
  chrome.kill();
  await sleep(600);
  // On Windows a headless Chrome can leave helper processes behind: end every one started on this profile.
  if (process.platform === 'win32') {
    try {
      execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${profile.split(/[\\/]/).pop()}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore' });
    } catch {}
  }
  await sleep(400);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
