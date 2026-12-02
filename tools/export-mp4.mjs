// Records the RUNNING Angular invitation and encodes it to
// Sushmitha-Anil-Wedding-Invitation.mp4  (H.264, 1080x1920, 30fps, AAC)
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const INTRO = fileURLToPath(new URL('./intro.mp4', import.meta.url));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export async function exportMp4({
  url = 'http://localhost:4200',
  out = 'Sushmitha-Anil-Wedding-Invitation.mp4',
  audio = 'public/assets/wedding-background-music.mp3',
  intro = INTRO,                       // clip placed before the invitation (skipped if the file is missing)
  coverHoldMs = 3500, inviteHoldMs = 9000, eventsHoldMs = 8000, photoHoldMs = 2200, venueHoldMs = 6000,
} = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'invite-'));
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  // 540x960 CSS px phone screen at 2x => 1080x1920 output pixels
  const ctx = await browser.newContext({
    viewport: { width: 540, height: 960 }, deviceScaleFactor: 2,
    recordVideo: { dir, size: { width: 1080, height: 1920 } },
  });
  const page = await ctx.newPage();
  const tStart = Date.now();
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'export=1', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector('[data-seal]');
  await sleep(600);
  const trimStart = (Date.now() - tStart) / 1000;       // everything before this is discarded

  await sleep(coverHoldMs);                              // 1. sealed envelope
  await page.locator('[data-seal]').click();             // 2. touch the seal: envelope opens
  await sleep(inviteHoldMs);                             // 3. invitation page, petals falling
  await page.locator('[data-next]:visible').first().click();     // 4. circular reveal into Wedding Events
  await sleep(eventsHoldMs);
  await page.locator('[data-next]:visible').first().click();     // 5. slide up into the gallery
  await sleep(2200);
  const gallery = page.locator('[data-gallery]');
  const n = parseInt(await gallery.getAttribute('data-count'), 10) || 1;
  for (let i = 0; i < n; i++) {                          // 6. swipe through every photo, then back to the first
    await sleep(photoHoldMs);
    if (n < 2) break;
    const box = await gallery.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.8, y);
    await page.mouse.down();
    for (let k = 1; k <= 14; k++) { await page.mouse.move(box.x + box.width * (0.8 - 0.04 * k), y); await sleep(16); }
    await page.mouse.up();
    await sleep(500);
  }
  await sleep(photoHoldMs);
  await page.locator('[data-next]:visible').first().click();     // 7. venue details
  await sleep(venueHoldMs);
  await ctx.close(); await browser.close();

  const webm = path.join(dir, readdirSync(dir).find(f => f.endsWith('.webm')));
  const dur = (Date.now() - tStart) / 1000 - trimStart;
  const hasAudio = existsSync(audio);
  const args = ['-y', '-ss', trimStart.toFixed(2), '-i', webm];
  if (hasAudio) args.push('-stream_loop', '-1', '-i', audio);
  args.push('-t', dur.toFixed(2), '-shortest', '-vf', 'scale=1080:1920:flags=lanczos,fps=30',
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart');
  if (hasAudio) args.push('-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-af', `afade=t=out:st=${Math.max(0, dur - 2).toFixed(2)}:d=2`, '-map', '0:v', '-map', '1:a');
  const hasIntro = existsSync(intro);
  const mainOut = hasIntro ? path.join(dir, 'main.mp4') : out;
  args.push('-ac', '2', mainOut);
  let r = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg failed (is FFmpeg installed and on PATH?)');

  if (hasIntro) {   // prepend the intro: fitted over a blurred copy of itself, silent, with a soft fade into the invitation
    const d = parseFloat(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', intro]).stdout.toString()) || 1.6;
    const fc = '[0:v]split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=30:3[bg];' +
      '[b]scale=1080:-2:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,fps=30,setsar=1,format=yuv420p,' +
      `fade=t=out:st=${Math.max(0, d - 0.4).toFixed(2)}:d=0.4[iv];` +
      `[1:v]setsar=1,fade=t=in:st=0:d=0.4[mv];[iv][2:a][mv][1:a]concat=n=2:v=1:a=1[v][a]`;
    r = spawnSync('ffmpeg', ['-y', '-i', intro, '-i', mainOut, '-f', 'lavfi', '-t', d.toFixed(2), '-i', 'anullsrc=r=44100:cl=stereo',
      '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryfast', '-crf', '18',
      '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-movflags', '+faststart', out], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error('ffmpeg failed while adding the intro');
  }
  rmSync(dir, { recursive: true, force: true });
  return out;
}

if (process.argv[1]?.endsWith('export-mp4.mjs')) {
  const a = process.argv.slice(2), o = {};
  for (let i = 0; i < a.length; i += 2) o[a[i].slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = isNaN(a[i + 1]) ? a[i + 1] : +a[i + 1];
  exportMp4(o).then(f => console.log('Created', f));
}
