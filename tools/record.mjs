// Gameplay recorder: `node tools/record.mjs`, press F9 to start/stop, Ctrl+W to quit.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const OUT = resolve('itch');
const DEBUG_PORT = 9334;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Runs in the game page: F9 records the tab (picture, cursor, sound) and downloads it. */
function installRecorder() {
  let recorder = null;
  addEventListener('keydown', async (e) => {
    if (e.code !== 'F9' || e.repeat) return;
    if (recorder) return recorder.stop();
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: 30 }, audio: { suppressLocalAudioPlayback: false }, preferCurrentTab: true,
    });
    const [video] = stream.getVideoTracks();
    video.contentHint = 'detail'; // keep sharp edges and text, drop frames instead
    const chunks = [];
    const title = document.title;
    recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9,opus', videoBitsPerSecond: 40e6 });
    recorder.ondataavailable = (d) => chunks.push(d.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
      a.download = `gameplay-${Date.now()}.webm`;
      a.click();
      recorder = null;
      document.title = title;
    };
    recorder.start(1000);
    document.title = '● REC';
  }, true);
}

function toMp4(webm) {
  const mp4 = webm.replace(/\.webm$/, '.mp4');
  console.log('Converting… captured size:');
  spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', webm], { stdio: 'inherit' });
  const { status } = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm,
    '-vf', 'fps=30,scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', mp4],
    { stdio: 'inherit' });
  console.log(status === 0 ? `Saved ${mp4} (original kept: ${webm})` : `ffmpeg failed, kept ${webm}`);
}

mkdirSync(OUT, { recursive: true });
const server = await createServer({ server: { port: 5198 } });
await server.listen();
const url = server.resolvedUrls.local[0];

const chrome = spawn('google-chrome', [
  `--app=${url}`, `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${join(homedir(), '.cache/hex-recorder')}`,
  // Full screen at 1.5x: the game lays out as 1280x720 and renders native 1920x1080.
  '--start-fullscreen', '--force-device-scale-factor=1.5', '--auto-accept-this-tab-capture', '--no-first-run', '--no-default-browser-check',
], { stdio: 'ignore' });
chrome.on('exit', async () => { await server.close(); process.exit(0); });

let page;
for (let i = 0; i < 50 && !page; i++) {
  await sleep(200);
  page = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`).then((r) => r.json())
    .then((list) => list.find((t) => t.type === 'page' && t.url.startsWith(url))).catch(() => null);
}
if (!page) throw new Error('Chrome did not open the game');

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const send = (method, params) => ws.send(JSON.stringify({ id: ++id, method, params }));
const downloads = new Map();
ws.onmessage = ({ data }) => {
  const { method, params } = JSON.parse(data);
  if (method === 'Page.downloadWillBegin') downloads.set(params.guid, params.suggestedFilename);
  if (method === 'Page.downloadProgress' && params.state === 'completed') {
    const file = join(OUT, downloads.get(params.guid) ?? '');
    if (existsSync(file)) toMp4(file);
  }
};
const source = `(${installRecorder})()`;
send('Page.enable');
send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT });
send('Page.addScriptToEvaluateOnNewDocument', { source });
send('Runtime.evaluate', { expression: source });
console.log(`F9 in the game window starts/stops recording. Videos go to ${OUT}`);
