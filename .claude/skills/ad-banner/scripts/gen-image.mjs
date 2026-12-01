#!/usr/bin/env node
// OpenAI GPT Image 2.6 で広告用のビジュアル（文字なしの写真・イラスト・背景）を生成する。依存パッケージなし。
//
//   node gen-image.mjs "プロンプト" --ratio 1.91:1 --out output/<案件>/assets/hero.png
//   node gen-image.mjs "プロンプト" --ratio 1:1 --n 3 --quality low --fast --out output/<案件>/assets/draft.png     # 下書きを安く3枚
//   node gen-image.mjs "背景を明るい木の机に変える。商品は一切変えない" --ref assets/product.png --out assets/product-desk.png   # 実物写真の編集
//   node gen-image.mjs "..." --ratio 9:16 --dry-run                                                                # 送信内容だけ確認（課金なし）
//
// APIキー: 環境変数 OPENAI_API_KEY、またはハーネス直下の .env に OPENAI_API_KEY=... （キーはユーザーが自分で設定する）
// 生成のたびに <出力名>.json（プロンプト・モデル・日時・トークン数）を横に保存する。AI生成素材の記録として納品物に載せる。
// 仕様の出典（2026年11月確認）: https://developers.openai.com/api/docs/guides/image-generation
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname, basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MODELS = { base: 'gpt-image-2.6-sunburst', fast: 'gpt-image-2.6-flare' };   // sunburst=精細・編集向け / flare=高速
const OUTPUT_USD_PER_M = 30;                                                       // 画像出力トークン単価（flareのモデルページで確認）
// 比率 → APIに渡すサイズ。規則: 幅・高さは16の倍数、比率1:3〜3:1、各辺3840px以下、総画素655,360〜8,294,400
const RATIOS = { '1:1': '1024x1024', '1.91:1': '1536x800', '16:9': '1536x864', '3:2': '1536x1024', '4:5': '1024x1280', '2:3': '1024x1536', '9:16': '864x1536', '3:1': '2304x768' };
const QUALITIES = ['low', 'medium', 'high', 'xhigh', 'max', 'auto'];

function parseArgs(argv) {
  const a = { n: 1, quality: 'medium', refs: [], format: 'png' };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--out') a.out = argv[++i];
    else if (v === '--size') a.size = argv[++i];
    else if (v === '--ratio') a.ratio = argv[++i];
    else if (v === '--quality') a.quality = argv[++i];
    else if (v === '--n') a.n = Number(argv[++i]);
    else if (v === '--model') a.model = argv[++i];
    else if (v === '--fast') a.fast = true;
    else if (v === '--transparent') a.transparent = true;
    else if (v === '--ref') a.refs.push(argv[++i]);
    else if (v === '--jpg') a.format = 'jpeg';
    else if (v === '--dry-run') a.dry = true;
    else rest.push(v);
  }
  a.prompt = rest.join(' ').trim();
  return a;
}

function checkSize(size) {
  const m = /^(\d+)x(\d+)$/.exec(size);
  if (!m) return 'WIDTHxHEIGHT の形で指定する';
  const [w, h] = [Number(m[1]), Number(m[2])], px = w * h, r = w / h;
  if (w % 16 || h % 16) return '幅・高さは16の倍数';
  if (r > 3 || r < 1 / 3) return '比率は1:3〜3:1（帯バナーの比率は生成できない。広い画像を生成してCSSで切り抜く）';
  if (w > 3840 || h > 3840) return '各辺3840px以下';
  if (px < 655360 || px > 8294400) return '総画素は655,360〜8,294,400';
  return null;
}

function loadKey() {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
  for (const f of [join(process.cwd(), '.env'), join(root, '.env')]) {
    if (!existsSync(f)) continue;
    const m = /^\s*OPENAI_API_KEY\s*=\s*["']?([^"'\s#]+)/m.exec(readFileSync(f, 'utf8'));
    if (m) return m[1];
  }
  return null;
}

async function call(url, init, tries = 3) {
  for (let t = 1; ; t++) {
    const res = await fetch(url, init);
    if (res.ok) return res.json();
    const body = await res.json().catch(() => ({}));
    const err = body.error || {};
    // 審査ブロック・入力エラーは同じ内容で再試行しない（公式の指示）
    if (err.code === 'moderation_blocked') throw new Error(`内容審査でブロックされた（${JSON.stringify(err.moderation_details || {})}）。プロンプトを変える。同じ内容で再試行しない`);
    if ((res.status === 429 || res.status >= 500) && t < tries) { await new Promise((ok) => setTimeout(ok, 2000 * 2 ** t)); continue; }
    const hint = res.status === 401 ? '（APIキーが無効）' : res.status === 403 ? '（組織のAPI Organization Verificationが未完了の可能性。OpenAIの開発者コンソールで確認）' : res.status === 404 ? '（モデル名を確認。--model で指定できる）' : '';
    throw new Error(`OpenAI API ${res.status}: ${err.message || JSON.stringify(body)}${hint}`);
  }
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  if (!a.prompt || !a.out) {
    console.error('使い方: node gen-image.mjs "プロンプト" --out <path.png> [--ratio ' + Object.keys(RATIOS).join('|') + ' | --size WxH] [--quality ' + QUALITIES.join('|') + '] [--n 枚数] [--fast] [--transparent] [--ref 画像 ...] [--jpg] [--dry-run]');
    process.exit(1);
  }
  if (a.ratio && !RATIOS[a.ratio]) throw new Error(`未知の比率: ${a.ratio}（${Object.keys(RATIOS).join(', ')}）`);
  const size = a.size || RATIOS[a.ratio || '1:1'];
  const bad = checkSize(size);
  if (bad) throw new Error(`サイズ ${size} は不可: ${bad}`);
  if (!QUALITIES.includes(a.quality)) throw new Error(`quality は ${QUALITIES.join(' / ')}`);
  if (a.n < 1 || a.n > 4) throw new Error('--n は1〜4（まとめて大量に生成しない）');
  for (const r of a.refs) if (!existsSync(r)) throw new Error(`参照画像がありません: ${r}`);
  const model = a.model || (a.fast ? MODELS.fast : MODELS.base);
  const params = { model, prompt: a.prompt, size, quality: a.quality, n: a.n, output_format: a.format, ...(a.transparent ? { background: 'transparent' } : {}) };
  const endpoint = a.refs.length ? 'https://api.openai.com/v1/images/edits' : 'https://api.openai.com/v1/images/generations';

  console.log(`${a.refs.length ? '編集' : '生成'}: ${model}  ${size}  quality=${a.quality}  n=${a.n}${a.refs.length ? `  参照${a.refs.length}枚` : ''}`);
  if (a.dry) { console.log(JSON.stringify({ endpoint, ...params, refs: a.refs }, null, 2)); console.log('（--dry-run: 送信していない）'); return; }

  const key = loadKey();
  if (!key) {
    console.error('OPENAI_API_KEY がありません。ユーザー自身に設定してもらう（Claudeはキーを入力しない）:\n  ・シェル: export OPENAI_API_KEY=...  を ~/.zshrc などに追加\n  ・またはハーネス直下の .env に OPENAI_API_KEY=... と書く');
    process.exit(2);
  }
  let init;
  if (a.refs.length) {
    const fd = new FormData();
    for (const [k, v] of Object.entries(params)) fd.append(k, String(v));
    for (const r of a.refs) fd.append('image[]', new Blob([readFileSync(r)], { type: extname(r).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg' }), basename(r));
    init = { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: fd };
  } else {
    init = { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(params) };
  }
  const t0 = Date.now();
  const json = await call(endpoint, init);
  const out = resolve(a.out), ext = a.format === 'jpeg' ? '.jpg' : '.png';
  const stem = out.replace(/\.(png|jpe?g|webp)$/i, '');
  mkdirSync(dirname(out), { recursive: true });
  const files = [];
  for (const [i, d] of (json.data || []).entries()) {
    if (!d.b64_json) throw new Error('応答に画像データ(b64_json)がない: ' + JSON.stringify(Object.keys(d)));
    const f = json.data.length > 1 ? `${stem}_${i + 1}${ext}` : `${stem}${ext}`;
    writeFileSync(f, Buffer.from(d.b64_json, 'base64'));
    files.push(f);
  }
  const u = json.usage || {};
  const outTok = u.output_tokens ?? u.output_tokens_details?.image_tokens;
  const usd = outTok ? (outTok / 1e6) * OUTPUT_USD_PER_M : null;
  writeFileSync(`${stem}.json`, JSON.stringify({ ai_generated: true, provider: 'OpenAI', model, endpoint, prompt: a.prompt, size, quality: a.quality, refs: a.refs, files: files.map((f) => basename(f)), created: new Date().toISOString(), usage: u }, null, 2));
  for (const f of files) console.log(`✓ ${f}`);
  console.log(`  ${((Date.now() - t0) / 1000).toFixed(0)}秒${usd != null ? `  出力${outTok}トークン ≒ $${usd.toFixed(3)}（出力分のみの概算）` : '  （usage が返らず費用は不明）'}  記録: ${stem}.json`);
}
main().catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
