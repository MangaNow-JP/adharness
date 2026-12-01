#!/usr/bin/env node
// HTML(templates/base.html形式)の動画広告をMP4に書き出す。1フレームずつ時刻を固定して撮るので、コマ落ちせず何度やっても同じ結果になる。
//
//   node render-video.mjs <video.html> --sizes 1080x1920,1080x1080 --out output/xxx/video
//   node render-video.mjs <video.html> --preset vertical,square --audio bgm.mp3 --out output/xxx/video
//   node render-video.mjs <video.html> --sizes 1080x1920 --check         # 検査とシーン静止画だけ（速い。まずこれ）
//
// 依存: puppeteer-core（システムのChromeを操作）と ffmpeg-static（エンコーダ同梱）。ハーネス直下で npm install 済みであること。
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve, basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const PRESETS = {
  vertical: ['1080x1920'],          // リール / ストーリーズ / TikTok / YouTubeショート / LINE
  square: ['1080x1080'],            // フィード / X / LINE
  portrait: ['1080x1350'],          // Meta・LinkedInフィード(4:5)
  landscape: ['1920x1080'],         // YouTubeインストリーム・バンパー / X
  all: ['1080x1920', '1080x1080', '1080x1350', '1920x1080'],
};
const CHROME = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => existsSync(p));

function parseArgs(argv) {
  const a = { sizes: [], out: 'output/video', fps: 30, crf: 18, check: false };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--sizes') a.sizes.push(...argv[++i].split(','));
    else if (v === '--preset') for (const p of argv[++i].split(',')) { if (!PRESETS[p]) throw new Error(`未知のpreset: ${p}（${Object.keys(PRESETS).join(', ')}）`); a.sizes.push(...PRESETS[p]); }
    else if (v === '--out') a.out = argv[++i];
    else if (v === '--fps') a.fps = Number(argv[++i]);
    else if (v === '--crf') a.crf = Number(argv[++i]);
    else if (v === '--audio') a.audio = argv[++i];
    else if (v === '--name') a.name = argv[++i];
    else if (v === '--check') a.check = true;
    else rest.push(v);
  }
  a.html = rest[0];
  a.sizes = [...new Set(a.sizes)];
  return a;
}

// 各シーンの「動きが落ち着いた時点」で、文字がセーフゾーン内か・読める大きさか・読み切れる量かを調べる
async function inspect(page, w, h) {
  return page.evaluate(async (w, h) => {
    const { scenes, seek } = window.__adv;
    const r = w / h, tall = r < 0.7;
    const safe = tall ? { t: h * .14, b: h * .65, l: w * .06, r: w * .94 } : { t: h * .03, b: h * .97, l: w * .03, r: w * .97 };
    const minPx = Math.min(w, h) * 0.03;               // 短辺1080pxで約32px。スマホ表示で約12pt相当
    const res = [];
    for (const [i, sc] of scenes.entries()) {
      seek(sc.start + Math.max(sc.dur - 0.05, sc.dur * 0.9));
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const el = document.querySelectorAll('.scene')[i], issues = [];
      const fixed = [...document.querySelectorAll('.stage > :not(.scene)')].map((e) => e.getBoundingClientRect()).filter((g) => g.width);
      let chars = 0;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const txt = n.textContent.trim(); if (!txt) continue;
        const p = n.parentElement, cs = getComputedStyle(p);
        if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        const b = range.getBoundingClientRect(); if (!b.width) continue;
        const label = txt.slice(0, 12);
        if (!p.closest('.note') && !p.closest('.brand')) chars += [...txt].length;   // 読ませる本文だけ数える
        if ((b.left < safe.l - 1 || b.right > safe.r + 1 || b.top < safe.t - 1 || b.bottom > safe.b + 1) && !seen.has(label)) {
          seen.add(label); issues.push(`NG 「${label}」が${tall ? 'セーフゾーン（上14%・下35%・左右6%）' : '画面端3%'}の外`);
        }
        for (const g of fixed) if (b.left < g.right && b.right > g.left && b.top < g.bottom && b.bottom > g.top && !seen.has('ov' + label)) {
          seen.add('ov' + label); issues.push(`NG 「${label}」が全編表示の要素（.brand など）と重なっている`);
        }
        const fs = parseFloat(cs.fontSize), isNote = !!p.closest('.note');
        if (fs < (isNote ? minPx * 0.8 : minPx)) issues.push(`注意 「${label}」が小さい（${Math.round(fs)}px。${Math.round(isNote ? minPx * 0.8 : minPx)}px以上に）`);
      }
      const cps = chars / sc.dur;
      if (cps > 9) issues.push(`注意 文字量が多い（${chars}字/${sc.dur}秒 = ${cps.toFixed(1)}字/秒。読み切れる目安は8字/秒まで。削るか尺を延ばす）`);
      if (el.querySelector('.note') && sc.dur < 2) issues.push('NG 打消し・出典（.note）のあるシーンが2秒未満。読み切れる時間出す');
      res.push({ i: i + 1, start: sc.start, dur: sc.dur, chars, issues });
    }
    return res;
  }, w, h);
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  if (!a.html || !a.sizes.length) {
    console.error('使い方: node render-video.mjs <video.html> (--sizes WxH,... | --preset vertical,square,portrait,landscape,all) [--out dir] [--audio file] [--fps 30] [--check]');
    process.exit(1);
  }
  if (!CHROME) throw new Error('Chromeが見つかりません。CHROME_PATH を指定してください。');
  let puppeteer, ffmpegPath;
  try { puppeteer = (await import('puppeteer-core')).default; ffmpegPath = (await import('ffmpeg-static')).default; }
  catch { console.error('依存が未インストールです。ハーネスのルートで `npm install` を実行してください。'); process.exit(1); }
  const html = resolve(a.html);
  if (!existsSync(html)) throw new Error(`HTMLがありません: ${html}`);
  if (a.audio && !existsSync(a.audio)) throw new Error(`音声ファイルがありません: ${a.audio}`);
  mkdirSync(a.out, { recursive: true });
  const prefix = a.name || basename(html).replace(/\.html?$/, '');
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--allow-file-access-from-files', '--force-color-profile=srgb'] });
  let failed = 0;

  try {
    for (const size of a.sizes) {
      const m = /^(\d+)x(\d+)$/.exec(size);
      if (!m) { console.error(`✗ サイズ指定が不正: ${size}`); failed++; continue; }
      const [w, h] = [Number(m[1]), Number(m[2])];
      if (w % 2 || h % 2) { console.error(`✗ ${size}: 幅・高さは偶数にする（H.264の制約）`); failed++; continue; }
      const page = await browser.newPage();
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
      await page.evaluateOnNewDocument(() => { window.__ADV_RENDER = true; });
      await page.goto(pathToFileURL(html).href, { waitUntil: 'networkidle0' });
      await page.evaluate(() => document.fonts.ready);
      const duration = await page.evaluate(() => window.__adv?.duration);
      if (!duration) { console.error(`✗ ${size}: window.__adv がありません。templates/base.html のランタイムを消していないか確認`); failed++; await page.close(); continue; }

      // 1) 検査 + シーンごとの静止画（自分の目で確認するための一覧）
      const report = await inspect(page, w, h);
      console.log(`\n■ ${size}  ${duration.toFixed(1)}秒 / ${report.length}シーン`);
      for (const s of report) {
        const still = join(a.out, `${prefix}_${w}x${h}_scene${s.i}.jpg`);
        await page.evaluate((t) => window.__adv.seek(t), s.start + Math.max(s.dur - 0.05, s.dur * 0.9));
        await page.screenshot({ path: still, type: 'jpeg', quality: 85 });
        const ng = s.issues.some((x) => x.startsWith('NG'));
        if (ng) failed++;
        console.log(`  ${ng ? '✗' : s.issues.length ? '⚠' : '✓'} scene${s.i}  ${s.start.toFixed(1)}–${(s.start + s.dur).toFixed(1)}秒  ${s.chars}字  ${still}`);
        for (const x of s.issues) console.log(`      ${x}`);
      }
      // 冒頭0.5秒の静止画: フックが最初から見えているか（真っ黒・空の画面で始まっていないか）
      const first = join(a.out, `${prefix}_${w}x${h}_t0.5.jpg`);
      await page.evaluate(() => window.__adv.seek(0.5));
      await page.screenshot({ path: first, type: 'jpeg', quality: 85 });
      console.log(`  ・冒頭0.5秒: ${first}`);
      if (a.check) { await page.close(); continue; }

      // 2) 全フレームを撮ってffmpegへ流す
      const out = resolve(a.out, `${prefix}_${w}x${h}.mp4`);
      const total = Math.round(duration * a.fps);
      const audioIn = a.audio ? ['-i', resolve(a.audio)] : ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100'];
      const ff = spawn(ffmpegPath, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(a.fps), '-c:v', 'mjpeg', '-i', '-', ...audioIn,
        '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', String(a.crf), '-pix_fmt', 'yuv420p', '-r', String(a.fps),
        '-c:a', 'aac', '-b:a', '128k', '-t', duration.toFixed(3), '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((ok, ng) => { ff.on('close', (c) => (c === 0 ? ok() : ng(new Error(`ffmpeg exit ${c}`)))); ff.on('error', ng); });
      const t0 = Date.now();
      for (let f = 0; f < total; f++) {
        await page.evaluate((t) => window.__adv.seek(t), f / a.fps);
        const buf = await page.screenshot({ type: 'jpeg', quality: 95, optimizeForSpeed: true });
        if (!ff.stdin.write(buf)) await new Promise((ok) => ff.stdin.once('drain', ok));
        if (f % a.fps === 0) process.stdout.write(`\r  書き出し中 ${Math.round((f / total) * 100)}%`);
      }
      ff.stdin.end();
      await done;
      await page.close();
      const mb = statSync(out).size / 1048576;
      const kbps = (statSync(out).size * 8) / 1000 / duration;
      if (kbps < 516) console.log(`\r  ⚠ ビットレート${Math.round(kbps)}kbps。TikTokは516kbps以上が必要。TikTokに入稿するなら --crf 10 で再書き出し`);
      console.log(`\r  ✓ ${out}  ${duration.toFixed(1)}秒  ${mb.toFixed(1)}MB  (${((Date.now() - t0) / 1000).toFixed(0)}秒で書き出し)${a.audio ? '' : '  ※無音トラック'}`);
    }
  } finally { await browser.close(); }
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
