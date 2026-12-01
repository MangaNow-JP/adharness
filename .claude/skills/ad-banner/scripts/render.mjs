#!/usr/bin/env node
// HTMLバナーを複数サイズのPNG/JPGに書き出す。依存パッケージなし（システムのChromeとmacOSのsipsを使う）。
//
//   node render.mjs <banner.html> --sizes 1200x628,1080x1080 --out output/xxx/banners
//   node render.mjs <banner.html> --preset meta,google-display --out output/xxx/banners --jpg --max-kb 150
//
// HTML側はビューポートに追従するレスポンシブ（templates/base.html 参照）にしておく。
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, mkdtempSync, writeFileSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

export const PRESETS = {
  // 比率ベース（レスポンシブ系の入稿）
  'google-pmax': ['1200x628', '1200x1200', '960x1200'],
  'google-rda': ['1200x628', '1200x1200'],
  'google-demandgen': ['1200x628', '1200x1200', '960x1200', '1080x1920'],
  // 固定サイズ（アップロード型ディスプレイ）
  'google-display': ['300x250', '336x280', '728x90', '160x600', '300x600', '320x50', '320x100', '970x250'],
  meta: ['1080x1080', '1080x1350', '1080x1920'],
  x: ['1080x1080', '1200x628', '1080x1350'],   // 1:1・1.91:1・4:5（4:5は2026年3月から。公式推奨解像度はもっと大きい → --scale 2）
  tiktok: ['1080x1920'],
  'tiktok-carousel': ['720x1280', '640x640', '1200x628'],   // カルーセル（2〜20枚表示、100KB以下推奨 → --jpg --max-kb 100、音楽必須）
  line: ['1200x628', '1080x1080', '600x400'],
  yahoo: ['1200x628', '300x300', '600x500'],
  pinterest: ['1000x1500'],
  linkedin: ['1200x627', '1200x1200'],
};

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

export function findChrome() {
  const p = CHROME_CANDIDATES.find((c) => existsSync(c));
  if (!p) throw new Error('Chromeが見つかりません。CHROME_PATH を指定してください。');
  return p;
}

function parseArgs(argv) {
  const a = { sizes: [], out: 'output/banners', jpg: false, maxKb: 0, scale: 1, wait: 4000 };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--sizes') a.sizes.push(...argv[++i].split(','));
    else if (v === '--preset') for (const p of argv[++i].split(',')) {
      if (!PRESETS[p]) throw new Error(`未知のpreset: ${p}（${Object.keys(PRESETS).join(', ')}）`);
      a.sizes.push(...PRESETS[p]);
    }
    else if (v === '--out') a.out = argv[++i];
    else if (v === '--jpg') a.jpg = true;
    else if (v === '--max-kb') a.maxKb = Number(argv[++i]);
    else if (v === '--scale') a.scale = Number(argv[++i]);
    else if (v === '--wait') a.wait = Number(argv[++i]);
    else if (v === '--name') a.name = argv[++i];
    else rest.push(v);
  }
  a.html = rest[0];
  a.sizes = [...new Set(a.sizes)];
  return a;
}

function pngSize(file) {
  const r = spawnSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file], { encoding: 'utf8' });
  const w = /pixelWidth: (\d+)/.exec(r.stdout)?.[1];
  const h = /pixelHeight: (\d+)/.exec(r.stdout)?.[1];
  return [Number(w), Number(h)];
}

function main() {
  const a = parseArgs(process.argv.slice(2));
  if (!a.html || !a.sizes.length) {
    console.error('使い方: node render.mjs <banner.html> (--sizes WxH,... | --preset name,...) [--out dir] [--jpg] [--max-kb N] [--scale 2] [--name prefix]');
    console.error('preset: ' + Object.entries(PRESETS).map(([k, v]) => `${k}(${v.join(' ')})`).join('\n        '));
    process.exit(1);
  }
  const chrome = findChrome();
  const html = resolve(a.html);
  if (!existsSync(html)) throw new Error(`HTMLがありません: ${html}`);
  mkdirSync(a.out, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), 'ad-banner-'));
  const prefix = a.name || basename(html).replace(/\.html?$/, '');
  let failed = 0;

  // --dump-dom ではウィンドウ上部のUI分だけビューポートが低くなる（--screenshot では起きない）。
  // その差を1回測り、検査のときだけ高さを足して撮影時と同じビューポートにする。
  const probe = join(profile, 'probe.html');
  writeFileSync(probe, '<html><body><script>document.documentElement.dataset.vp=innerHeight</script></body></html>');
  const pr = spawnSync(chrome, ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, '--window-size=800,600', '--dump-dom', pathToFileURL(probe).href], { encoding: 'utf8', timeout: 60000 });
  const chromeUi = 600 - Number(/data-vp="(\d+)"/.exec(pr.stdout || '')?.[1] ?? 600);

  for (const size of a.sizes) {
    const m = /^(\d+)x(\d+)$/.exec(size);
    if (!m) { console.error(`✗ サイズ指定が不正: ${size}`); failed++; continue; }
    const [w, h] = [Number(m[1]), Number(m[2])];
    const png = resolve(a.out, `${prefix}_${w}x${h}.png`);
    const url = pathToFileURL(html).href + `?w=${w}&h=${h}`;
    // Chromeには最小ウィンドウ幅(約500px)があり、小さいバナーはそのままだと切れる。
    // 短辺が600px以上になる整数倍で撮ってから縮小する（文字もきれいになる）。HTML側はvmin等の相対単位で組むこと。
    const k = Math.max(1, Math.ceil(600 / Math.min(w, h)));
    const common = [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
      `--user-data-dir=${profile}`, `--force-device-scale-factor=${a.scale}`,
      `--virtual-time-budget=${a.wait}`, '--run-all-compositor-stages-before-draw',
      '--allow-file-access-from-files', '--default-background-color=ffffffff',
    ];
    const r = spawnSync(chrome, [...common, `--window-size=${w * k},${h * k}`, `--screenshot=${png}`, url], { encoding: 'utf8', timeout: 60000 });
    // レイアウト検査: テンプレート内のスクリプトが <html data-issues="..."> に結果を書く
    const dom = spawnSync(chrome, [...common, `--window-size=${w * k},${h * k + chromeUi}`, '--dump-dom', url], { encoding: 'utf8', timeout: 60000, maxBuffer: 64e6 });
    const issues = (/data-issues="([^"]*)"/.exec(dom.stdout || '')?.[1] || '').split(' | ').filter((x) => x && x !== 'ok');
    if (!existsSync(png)) { console.error(`✗ ${size}: 書き出し失敗\n${r.stderr?.slice(-400)}`); failed++; continue; }

    const [pw, ph] = pngSize(png);
    if (pw !== w * k * a.scale || ph !== h * k * a.scale) {
      console.error(`✗ ${size}: 撮影寸法が想定外 (${pw}x${ph})。レイアウトが崩れている可能性あり`); failed++;
    }
    if (pw !== w * a.scale || ph !== h * a.scale) {
      spawnSync('sips', ['-z', String(h * a.scale), String(w * a.scale), png], { encoding: 'utf8' });
    }
    let out = png;
    if (a.jpg) {
      out = png.replace(/\.png$/, '.jpg');
      for (const q of [92, 85, 78, 70, 60]) {
        spawnSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(q), png, '--out', out], { encoding: 'utf8' });
        if (!a.maxKb || statSync(out).size / 1024 <= a.maxKb) break;
      }
    }
    const kb = Math.round(statSync(out).size / 1024);
    const over = a.maxKb && kb > a.maxKb;
    const ng = issues.some((x) => x.startsWith('NG'));
    if (over || ng) failed++;
    console.log(`${over || ng ? '✗' : issues.length ? '⚠' : '✓'} ${size.padEnd(10)} ${String(kb).padStart(5)} KB  ${out}${over ? `  ← ${a.maxKb}KB超過` : ''}`);
    for (const x of issues) console.log(`    ${x}`);
  }
  process.exit(failed ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
