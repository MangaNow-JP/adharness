#!/usr/bin/env node
// 撮影素材を edit.json（カット表）どおりに切ってつなぎ、テロップ・文字・ロゴ・BGM・効果音・音量調整をしてMP4にし、検査する。
//
//   node edit.mjs output/<案件>/video/edit/A.edit.json              # 書き出し＋検査
//   node edit.mjs <edit.json> --preview                             # 半分の解像度で速く（確認用）
//   node edit.mjs <edit.json> --recaption                           # テロップ案を単語から作り直す（手直しは消える）
//   node edit.mjs <edit.json> --xml                                 # Premiere用XML（FCP7形式）とSRTも出す
//   node edit.mjs <edit.json> --format vertical,square,landscape     # 同じカットを比率違いで（テロップ案は比率ごと）
//   node edit.mjs --frames <素材> --at 1,5,10 [--out dir]           # 素材の画を並べて見る（被写体の位置 cx を決める）
//
// 前提: transcribe.py が edit.json と同じフォルダに <素材名>.words.json を作っていること（無い素材はテロップなし）。
// 書式は SKILL.md と templates/edit.example.json。数値の根拠は references/edit-rules.md。
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, readdirSync, rmSync } from 'node:fs';
import { resolve, dirname, basename, join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const FFMPEG = createRequire(join(ROOT, 'package.json'))('ffmpeg-static');
const LABEL_FONT = '/System/Library/Fonts/Helvetica.ttc';
const FORMATS = { vertical: [1080, 1920], square: [1080, 1080], portrait: [1080, 1350], landscape: [1920, 1080] };
const MAXCH = { vertical: 13, portrait: 14, square: 14, landscape: 20 };

const DEFAULTS = {
  format: 'vertical', fps: 30, reframe: 'crop', pad: [0.06, 0.1], fade: 0.03, crf: 18, tighten: 0.5,
  zoom: { auto: 'alternate', amount: 1.1 },
  captions: { enabled: true, style: 'bold', lines: 2, max_chars: null, font: 'Hiragino Sans', fontsdir: '/System/Library/Fonts',
    color: '#FFFFFF', accent: '#FFE14D', outline: '#000000', box: '#000000', y: null, min_dur: 0.6, emphasize_numbers: true, pop: true, replace: {} },
  texts: [], overlays: [], se: [], bgm: null,
  audio: { loudness: -14, true_peak: -1, denoise: false, highpass: 80 },
};

// ---------- 小道具 ----------
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(a, b) { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = isObj(v) && isObj(a?.[k]) ? merge(a[k], v) : v; return o; }
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r3 = (n) => Math.round(n * 1000) / 1000;
function ff(args, opts = {}) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostdin', ...args], { encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0 && !opts.allowFail) throw new Error(`ffmpeg 失敗:\n  ffmpeg ${args.join(' ').slice(0, 600)}\n${(r.stderr || '').split('\n').slice(-15).join('\n')}`);
  return r.stderr || '';
}
function probe(file) {
  const e = ff(['-i', file], { allowFail: true });
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(e);
  const v = /Video: .*?, (\d{2,5})x(\d{2,5})[, \[]/.exec(e);
  const f = /, ([\d.]+) fps/.exec(e) || /, ([\d.]+) tbr/.exec(e);
  const rot = /rotation of (-?[\d.]+)/.exec(e);
  let w = v ? +v[1] : 0, h = v ? +v[2] : 0;
  if (rot && Math.abs(Math.round(+rot[1])) % 180 === 90) [w, h] = [h, w];
  return { dur: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0, w, h, fps: f ? +f[1] : 30, audio: /Audio: /.test(e), video: !!v };
}
const assColor = (hex, alpha = 0) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex); if (!m) throw new Error(`色は #RRGGBB で: ${hex}`); return `&H${alpha.toString(16).padStart(2, '0').toUpperCase()}${m[3]}${m[2]}${m[1]}`.toUpperCase(); };
const assTime = (t) => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`; };
const srtTime = (t) => { const ms = Math.round(t * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
// 見た目の文字幅（全角=1、半角=0.55）。句読点は表示しないので0
const width = (s) => [...s.replace(/[{}]/g, '')].reduce((n, c) => n + (/[、。]/.test(c) ? 0 : /[\x20-\x7e｡-ﾟ]/.test(c) ? 0.55 : 1), 0);
function pct(v, base) { if (typeof v === 'number') return v <= 1 && v >= -1 ? v * base : v; const m = /^(-?[\d.]+)%$/.exec(String(v)); if (m) return (+m[1] / 100) * base; return +v; }

// ---------- テロップ案の生成（日本語の改行規則） ----------
// 改行・区切りは文節の頭でだけ許す。文節は kuromoji（形態素解析）で求める: 自立語の頭が文節の頭。ただし名詞の連続（複合語）、接頭詞の直後、「サ変名詞＋する/できる」は切らない。
let TOKENIZER = null;
async function loadTokenizer() {
  const kuromoji = createRequire(join(ROOT, 'package.json'))('kuromoji');
  TOKENIZER = await new Promise((ok, ng) => kuromoji.builder({ dicPath: join(ROOT, 'node_modules/kuromoji/dict') }).build((err, t) => (err ? ng(err) : ok(t))));
}
const BUN_POS = ['名詞', '動詞', '形容詞', '副詞', '連体詞', '接続詞', '感動詞', '接頭詞'];
function markBunsetsu(words) {
  const text = words.map((w) => w.w).join(''), starts = new Map();
  let prev = null;
  for (const t of TOKENIZER.tokenize(text)) {
    const p = t.pos, d = t.pos_detail_1, at = t.word_position - 1;
    const head = BUN_POS.includes(p) && !['非自立', '接尾'].includes(d) && !(prev && prev.pos === '名詞' && p === '名詞' && prev.pos_detail_1 !== '副詞可能')
      && !(prev && prev.pos === '接頭詞') && !(prev && prev.pos_detail_1 === 'サ変接続' && p === '動詞' && /^(する|できる)$/.test(t.basic_form));
    if (head && at > 0) starts.set(at, prev && ['助詞', '助動詞', '記号'].includes(prev.pos) ? 1.5 : 1);   // 助詞の後ろで切る方が自然
    prev = t;
  }
  let off = 0;
  for (const w of words) { off += w.w.length; w._bun = starts.get(off) || 0; }
}
function breakScore(w, next) {
  if (!next) return 3;
  const t = w.w, gap = next.s - w.e;
  if (/[。！？!?]$/.test(t) || gap >= 0.35) return 3;
  if (/[、,]$/.test(t) || gap >= 0.2) return 2;
  if (/^[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョーゝゞ、。！？!?」』）)]/.test(next.w)) return 0;
  return w._bun;
}
const clean = (s) => s.replace(/\?/g, '？').replace(/!/g, '！');
function lineText(ws) { return clean(ws.map((w) => w.w).join('')).replace(/[、。,]+$/, '').replace(/[、,]/g, '　').replace(/。/g, '　').trim(); }
function splitLines(ws, maxChars) {
  const full = width(ws.map((w) => w.w).join(''));
  if (full <= maxChars) return [lineText(ws)];
  let best = null;
  for (let j = 0; j < ws.length - 1; j++) {
    const L = width(ws.slice(0, j + 1).map((w) => w.w).join('')), R = full - L;
    if (L > maxChars || R > maxChars) continue;
    const cost = Math.abs(L - R) * 0.3 - ws[j]._score * 3;   // 行の長さをそろえるより、文節の自然な切れ目を優先
    if (ws[j]._score >= 1 && (!best || cost < best.cost)) best = { j, cost };
  }
  if (!best) for (let j = 0; j < ws.length - 1; j++) { const L = width(ws.slice(0, j + 1).map((w) => w.w).join('')); if (L <= maxChars) best = { j }; }
  if (!best) return [lineText(ws)];
  return [lineText(ws.slice(0, best.j + 1)), lineText(ws.slice(best.j + 1))];
}
function chunkRange(words, maxChars, lines) {
  const maxW = maxChars * lines, out = [];
  markBunsetsu(words);
  words.forEach((w, i) => (w._score = breakScore(w, words[i + 1])));
  let cur = [];
  const flush = (n = cur.length) => { if (n) out.push(cur.slice(0, n)); cur = cur.slice(n); };
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const wd = width(cur.map((x) => x.w).join(''));
    if (!next) return flush();
    if (w._score === 3 && wd >= 2) return flush();
    if (w._score >= 2 && wd >= maxChars * 0.5) return flush();
    if (wd + width(next.w) > maxW) {
      let j = -1, bs = 0;
      for (let k = cur.length - 1; k >= 0; k--) { const lw = width(cur.slice(0, k + 1).map((x) => x.w).join('')); if (lw < maxChars * 0.4) break; if (cur[k]._score > bs) { bs = cur[k]._score; j = k; } }
      flush(j >= 0 ? j + 1 : cur.length);
    }
  });
  flush();
  return out.map((ws) => ({ s: ws[0].s, e: ws.at(-1).e, text: splitLines(ws, maxChars).join('\n') }));
}

// ---------- 本体 ----------
function loadEdit(file, preview, fmtOverride) {
  const dir = dirname(resolve(file));
  let e = JSON.parse(readFileSync(file, 'utf8'));
  let prefs = {};
  if (e.prefs) { const p = resolve(dir, e.prefs); if (!existsSync(p)) throw new Error(`prefs がありません: ${e.prefs}`); prefs = JSON.parse(readFileSync(p, 'utf8')); delete prefs._notes; }
  e = merge(merge(DEFAULTS, prefs.edit || prefs), e);
  if (fmtOverride) e.format = fmtOverride;
  const base = e.name || basename(file).replace(/\.edit\.json$|\.json$/, '');
  const fmtName = typeof e.format === 'string' ? e.format : 'custom';
  let [W, H] = typeof e.format === 'string' ? FORMATS[e.format] || (() => { throw new Error(`format は ${Object.keys(FORMATS).join('/')} か {"w":..,"h":..}`); })() : [e.format.w, e.format.h];
  if (preview) [W, H] = [even(W / 2), even(H / 2)];
  const tall = H / W > 1.5;
  e.ctx = { dir, W, H, fmtName, tall, preview, name: base, multi: !!fmtOverride,
    safe: tall ? { t: H * 0.14, b: H * 0.65, l: W * 0.06, r: W * 0.94 } : { t: H * 0.04, b: H * 0.96, l: W * 0.04, r: W * 0.96 } };
  e.captions.max_chars ||= MAXCH[fmtName] || 14;
  return e;
}

function loadSources(e) {
  const S = {};
  for (const [key, p] of Object.entries(e.sources || {})) {
    const abs = resolve(e.ctx.dir, p);
    if (!existsSync(abs)) throw new Error(`素材がありません: ${key} = ${p}`);
    const info = probe(abs);
    const wj = join(e.ctx.dir, basename(abs, extname(abs)) + '.words.json');
    let words = null;
    if (existsSync(wj)) { const d = JSON.parse(readFileSync(wj, 'utf8')); words = d.segments.flatMap((s) => s.words); }
    S[key] = { key, abs, ...info, words, st: statSync(abs) };
  }
  return S;
}

// tighten: 範囲の中で、語と語の間が tighten 秒以上あいている所を切って、別のカットに分ける（ジャンプカット）
function expandRanges(e, S) {
  const out = [];
  for (const r of e.ranges) {
    const s = S[r.src], thr = r.tighten ?? e.tighten;
    if (!thr || !s?.words || r.snap === false || r.start == null) { out.push(r); continue; }
    const kept = s.words.filter((w) => (w.s + w.e) / 2 >= r.start && (w.s + w.e) / 2 <= (r.end ?? s.dur));
    let g = [];
    const flush = () => { if (g.length) out.push({ ...r, start: g[0].s, end: g.at(-1).e, _split: true }); g = []; };
    kept.forEach((w, i) => { if (i && w.s - kept[i - 1].e >= thr) flush(); g.push(w); });
    if (!kept.length) out.push(r); else flush();
  }
  return out;
}

function planRanges(e, S, issues) {
  const fps = e.fps, [p0, p1] = Array.isArray(e.pad) ? e.pad : [e.pad, e.pad];
  let t = 0, alt = false, prevSrc = null;
  return expandRanges(e, S).map((r, i) => {
    const s = S[r.src];
    if (!s) throw new Error(`ranges[${i}] の src "${r.src}" が sources に無い`);
    let start = r.start ?? 0, end = r.end ?? s.dur, kept = [];
    if (s.words && r.snap !== false && r.start != null) {
      const all = s.words;
      kept = all.filter((w) => (w.s + w.e) / 2 >= start && (w.s + w.e) / 2 <= end);
      if (kept.length) {
        const fi = all.indexOf(kept[0]), li = all.indexOf(kept.at(-1));
        const prevE = fi > 0 ? all[fi - 1].e : -1, nextS = li < all.length - 1 ? all[li + 1].s : s.dur;
        start = Math.max(kept[0].s - (r.pad?.[0] ?? p0), prevE + 0.02, 0);
        end = Math.min(kept.at(-1).e + (r.pad?.[1] ?? p1), nextS - 0.02, s.dur);
      }
    } else if (s.words) kept = s.words.filter((w) => w.s >= start && w.e <= end);
    if (s.words) for (const w of s.words) {
      if (w.s < start - 0.01 && w.e > start + 0.03) issues.push(`✗ ranges[${i}] の開始 ${start.toFixed(2)}s が語「${w.w}」の途中`);
      if (w.s < end - 0.03 && w.e > end + 0.01) issues.push(`✗ ranges[${i}] の終了 ${end.toFixed(2)}s が語「${w.w}」の途中`);
    }
    const frames = Math.max(1, Math.round((end - start) * fps)), dur = frames / fps;
    if (dur < 0.5) issues.push(`⚠ ranges[${i}] が ${dur.toFixed(2)}秒しかない（短すぎるカットはちらつく）`);
    let zoom = r.zoom;
    if (zoom == null) {
      const jump = prevSrc === r.src && e.zoom?.auto === 'alternate' && s.words;
      alt = jump ? !alt : false;
      zoom = alt ? e.zoom.amount : 1;
    } else alt = zoom > 1.001;
    prevSrc = r.src;
    const out = { ...r, i, s, start: r3(start), end: r3(start + dur), dur, frames, zoom, kept, outStart: t, outEnd: t + dur };
    t += dur;
    return out;
  });
}

function videoFilter(e, r) {
  const { W, H } = e.ctx, s = r.s, z = r.zoom || 1, mode = r.reframe || e.reframe, cx = r.cx ?? 0.5, cy = r.cy ?? 0.5;
  if (!s.video) throw new Error(`${s.key} に映像がない`);
  const cover = (k) => { const sc = Math.max(W / s.w, H / s.h) * k; const nw = even(Math.ceil(s.w * sc)), nh = even(Math.ceil(s.h * sc)); return { nw, nh, x: Math.round(clamp(cx * nw - W / 2, 0, nw - W)), y: Math.round(clamp(cy * nh - H / 2, 0, nh - H)) }; };
  const tail = `fps=${e.fps},setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=2,trim=end_frame=${r.frames},setpts=PTS-STARTPTS`;
  if (mode === 'crop' || Math.abs(s.w / s.h - W / H) < 0.01) { const c = cover(z); return `[0:v]scale=${c.nw}:${c.nh}:flags=lanczos,crop=${W}:${H}:${c.x}:${c.y},${tail}[v]`; }
  const fit = Math.min(W / s.w, H / s.h) * z, fw = Math.min(even(s.w * fit), W), fh = Math.min(even(s.h * fit), H);
  const fg = `scale=${even(s.w * fit)}:${even(s.h * fit)}:flags=lanczos,crop=${fw}:${fh}`;
  const fy = r.fy ?? 0.5;
  if (mode === 'blur') { const c = cover(1); return `[0:v]split[a][b];[a]scale=${c.nw}:${c.nh},crop=${W}:${H},boxblur=24:3,eq=brightness=-0.12[bg];[b]${fg}[fg];[bg][fg]overlay=(W-w)/2:(H-h)*${fy},${tail}[v]`; }
  return `[0:v]${fg},pad=${W}:${H}:(ow-iw)/2:(oh-ih)*${fy}:color=${(r.bg || e.bg || '#000000').replace('#', '0x')},${tail}[v]`;
}

function renderSegments(e, ranges, work) {
  const files = [];
  for (const r of ranges) {
    const vf = videoFilter(e, r);
    const a = e.audio, F = e.fade;
    const af = [`aresample=48000`, `aformat=sample_fmts=s16:channel_layouts=stereo`, a.highpass && r.s.words ? `highpass=f=${a.highpass}` : null, a.denoise && r.s.words ? `afftdn=nf=-25` : null,
      `apad=whole_dur=${r.dur}`, `atrim=0:${r.dur}`, `afade=t=in:st=0:d=${F}`, `afade=t=out:st=${Math.max(0, r.dur - F)}:d=${F}`].filter(Boolean).join(',');
    const key = createHash('sha1').update(JSON.stringify([r.s.abs, r.s.st.size, r.s.st.mtimeMs, r.start, r.dur, vf, af, e.fps])).digest('hex').slice(0, 12);
    const out = join(work, `seg_${key}.mkv`);
    files.push(out);
    if (existsSync(out)) continue;
    const inputs = ['-ss', String(r.start), '-t', String(r.dur + 0.5), '-i', r.s.abs];
    const amap = r.s.audio ? `[0:a]${af}[a]` : `[1:a]${af}[a]`;
    if (!r.s.audio) inputs.push('-f', 'lavfi', '-t', String(r.dur), '-i', 'anullsrc=r=48000:cl=stereo');
    ff(['-y', ...inputs, '-filter_complex', `${vf};${amap}`, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', '-g', String(e.fps), '-c:a', 'pcm_s16le', out]);
  }
  const list = join(work, 'concat.txt');
  writeFileSync(list, files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
  const cat = join(work, 'concat.mkv');
  ff(['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', cat]);
  return cat;
}

// テロップ: <name>.captions.json に素材の時刻で保存。人やClaudeが文言・改行・{強調} を直せる
function captionsFile(e) { return join(e.ctx.dir, `${e.ctx.name}${e.ctx.multi ? '.' + e.ctx.fmtName : ''}.captions.json`); }   // 比率で1行の字数が違うので、--format 指定時は比率ごとに持つ
function buildCaptions(e, ranges, force) {
  const f = captionsFile(e);
  if (existsSync(f) && !force) return { items: JSON.parse(readFileSync(f, 'utf8')).items, created: false };
  const items = [];
  for (const r of ranges) {
    if (!r.s.words || r.captions === false || !r.kept.length) continue;
    for (const c of chunkRange(r.kept.map((w) => ({ ...w })), e.captions.max_chars, e.captions.lines)) items.push({ src: r.src, s: r3(c.s), e: r3(c.e), text: c.text });
  }
  writeFileSync(f, JSON.stringify({ _readme: 's/e は素材の時刻（秒）。text の \\n で改行、{ } で囲むと強調色。誤字は edit.json の captions.replace に入れると作り直しても残る。--recaption で作り直すとこのファイルの手直しは消える。', items }, null, 1));
  return { items, created: true };
}

function applyReplace(text, rep) { for (const k of Object.keys(rep || {}).sort((a, b) => b.length - a.length)) text = text.split(k).join(rep[k]); return text; }
function mapCaptions(e, ranges, items, issues) {
  const C = e.captions, out = [];
  items.forEach((it, idx) => {
    const r = ranges.find((r) => r.src === it.src && it.s >= r.start - 0.08 && it.e <= r.end + 0.08 && r.captions !== false);
    if (!r) { if (ranges.some((r) => r.src === it.src && it.e > r.start && it.s < r.end)) issues.push(`✗ テロップ「${it.text.replace(/\n/g, ' ')}」がカットをまたいでいる（--recaption で作り直すか captions.json を直す）`); return; }
    let text = applyReplace(it.text, C.replace);
    if (C.emphasize_numbers && !/[{}]/.test(text)) text = text.replace(/([0-9０-９][0-9０-９,，.]*(?:%|％|円|分|秒|時間|日間|日|社|人|倍|件|年|か月|ヶ月|万|億|割|位)?)/g, '{$1}');
    out.push({ idx, r, text, s: r.outStart + Math.max(0, it.s - r.start), e: r.outStart + Math.min(r.dur, it.e - r.start) });
  });
  out.sort((a, b) => a.s - b.s);
  out.forEach((c, i) => {
    const n = out[i + 1];
    let end = n && n.r === c.r && n.s - c.e < 0.6 ? n.s : Math.min(c.e + 0.3, c.r.outEnd);
    if (end - c.s < C.min_dur) end = Math.min(c.s + C.min_dur, n ? n.s : c.r.outEnd, c.r.outEnd);
    c.end = Math.max(end, c.s + 0.1);
  });
  return out;
}

function captionMetrics(e) {
  const { W, H, tall, fmtName } = e.ctx, C = e.captions;
  const side = tall ? 0.06 : 0.05;
  const fs = Math.floor(Math.min((W * (1 - side * 2)) / C.max_chars, H * (tall ? 0.05 : 0.08)));
  const marginV = Math.round(C.y != null ? C.y * H : tall ? H * 0.37 : fmtName === 'landscape' ? H * 0.07 : H * 0.08);
  return { fs, marginV, marginLR: Math.round(W * side) };
}

function buildAss(e, caps, texts) {
  const { W, H } = e.ctx, C = e.captions, { fs, marginV, marginLR } = captionMetrics(e);
  const ol = Math.max(2, fs * 0.09);
  const styles = {
    bold: `Style: Cap,${C.font},${fs},${assColor(C.color)},${assColor(C.color)},${assColor(C.outline)},${assColor(C.outline, 0x60)},-1,0,0,0,100,100,0,0,1,${ol.toFixed(1)},${(fs * 0.03).toFixed(1)},2,${marginLR},${marginLR},${marginV},1`,
    box: `Style: Cap,${C.font},${fs},${assColor(C.color)},${assColor(C.color)},${assColor(C.box, 0x30)},${assColor(C.box, 0x30)},-1,0,0,0,100,100,0,0,3,${(fs * 0.22).toFixed(1)},0,2,${marginLR},${marginLR},${marginV},1`,
    minimal: `Style: Cap,${C.font},${Math.round(fs * 0.85)},${assColor(C.color)},${assColor(C.color)},${assColor(C.outline, 0x40)},${assColor(C.outline, 0x80)},-1,0,0,0,100,100,0,0,1,${(ol * 0.5).toFixed(1)},${(fs * 0.04).toFixed(1)},2,${marginLR},${marginLR},${marginV},1`,
  };
  if (!styles[C.style]) throw new Error(`captions.style は ${Object.keys(styles).join(' / ')}`);
  const acc = assColor(C.accent), base = assColor(C.color);
  const toAss = (t, baseColor = base, accent = acc) => t.replace(/\\/g, '＼').replace(/\{([^}]*)\}/g, `{\\c${accent}&}$1{\\c${baseColor}&}`).replace(/\n/g, '\\N');
  const ev = [];
  if (C.enabled !== false) for (const c of caps) ev.push(`Dialogue: 1,${assTime(c.s)},${assTime(c.end)},Cap,,0,0,0,,${C.pop ? '{\\fscx92\\fscy92\\t(0,90,\\fscx100\\fscy100)}' : ''}${toAss(c.text)}`);
  for (const t of texts) {
    const an = { top: 8, middle: 5, center: 5, bottom: 2 }[t.at || 'top'] || 8;
    const size = Math.round(fs * (t.size || 1.1));
    const col = assColor(t.color || '#FFFFFF'), accT = assColor(t.accent || C.accent);
    const look = t.bg ? `\\bord${(size * 0.28).toFixed(1)}\\3c${assColor(t.bg)}&\\3a&H00&\\shad0` : `\\bord${(size * 0.1).toFixed(1)}\\3c${assColor(t.outline || '#000000')}&\\shad0`;
    ev.push(`Dialogue: 2,${assTime(t.s)},${assTime(t.end)},${t.bg ? 'TBox' : 'Cap'},,${marginLR},${marginLR},${Math.round(t.marginV)},,{\\an${an}\\fs${size}\\c${col}&${look}}${toAss(t.text, col, accT)}`);
  }
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\nScaledBorderAndShadow: yes\nYCbCr Matrix: TV.709\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n${styles[C.style]}\nStyle: TBox,${C.font},${fs},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,3,${(fs * 0.28).toFixed(1)},0,8,${marginLR},${marginLR},0,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${ev.join('\n')}\n`;
}

function mapTime(e, ranges, spec, total) {
  if (typeof spec === 'number') return spec < 0 ? total + spec : spec;   // 負数は末尾から（-3 = 終わる3秒前）
  if (isObj(spec) && spec.src != null && ranges) { const r = ranges.find((r) => r.src === spec.src && spec.t >= r.start && spec.t <= r.end); return r ? r.outStart + spec.t - r.start : null; }
  return null;
}

function mixAudio(e, ranges, cat, work, total, issues) {
  const inputs = ['-i', cat], chains = [], mixIn = ['[voice]'];
  let n = 1;
  chains.push(`[0:a]aformat=sample_rates=48000:channel_layouts=stereo${e.bgm ? ',asplit=2[voice][key]' : '[voice]'}`);
  if (e.bgm) {
    const b = resolve(e.ctx.dir, e.bgm.file);
    if (!existsSync(b)) throw new Error(`BGMがありません: ${e.bgm.file}`);
    inputs.push('-stream_loop', '-1', '-i', b);
    const g = e.bgm.gain_db ?? -18, fo = e.bgm.fade_out ?? 1.2;
    chains.push(`[${n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${total},asetpts=PTS-STARTPTS,volume=${g}dB,afade=t=in:d=0.4,afade=t=out:st=${Math.max(0, total - fo)}:d=${fo}[bgm0]`);
    chains.push(e.bgm.duck === false ? '[bgm0]anull[bgm]' : `[bgm0][key]sidechaincompress=threshold=${e.bgm.duck_threshold ?? 0.02}:ratio=${e.bgm.duck_ratio ?? 8}:attack=15:release=350[bgm]`);
    mixIn.push('[bgm]'); n++;
  }
  for (const [i, se] of (e.se || []).entries()) {
    const f = resolve(e.ctx.dir, se.file);
    if (!existsSync(f)) throw new Error(`効果音がありません: ${se.file}`);
    const at = mapTime(e, ranges, se.at, total);
    if (at == null) { issues.push(`⚠ se[${i}] の位置が残したカットの外（${JSON.stringify(se.at)}）`); continue; }
    inputs.push('-i', f);
    chains.push(`[${n}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${se.gain_db ?? -8}dB,adelay=${Math.round(at * 1000)}:all=1[se${i}]`);
    mixIn.push(`[se${i}]`); n++;
  }
  chains.push(mixIn.length > 1 ? `${mixIn.join('')}amix=inputs=${mixIn.length}:normalize=0:duration=first[mix]` : '[voice]anull[mix]');
  const mix = join(work, 'mix.wav');
  ff(['-y', ...inputs, '-filter_complex', chains.join(';'), '-map', '[mix]', '-t', String(total), '-c:a', 'pcm_s16le', '-ar', '48000', mix]);
  const A = e.audio, ln = `loudnorm=I=${A.loudness}:TP=${A.true_peak}:LRA=11`;
  const m = /\{[\s\S]*?\}/.exec(ff(['-i', mix, '-af', `${ln}:print_format=json`, '-f', 'null', '-']).split('Parsed_loudnorm').pop());
  const j = JSON.parse(m[0]);
  const norm = join(work, 'norm.wav');
  if (+j.input_i < -60) { ff(['-y', '-i', mix, '-c:a', 'pcm_s16le', norm]); issues.push('⚠ 音がほぼ無い（音量調整をしていない）'); return norm; }
  ff(['-y', '-i', mix, '-ac', '2', '-af', `aformat=channel_layouts=stereo,${ln}:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,aresample=48000`, '-c:a', 'pcm_s16le', '-ar', '48000', norm]);
  return norm;
}

function overlayRects(e, total) {
  const { W, H } = e.ctx;
  return (e.overlays || []).map((o, i) => {
    const f = resolve(e.ctx.dir, o.image);
    if (!existsSync(f)) throw new Error(`overlays[${i}] の画像がありません: ${o.image}`);
    const info = probe(f), w = even(pct(o.w ?? 0.2, Math.min(W, H))), h = even((info.h / info.w) * w);   // 幅は短辺に対する割合（比率違いでも同じ見え方）
    let x = pct(o.x ?? 0.06, W), y = pct(o.y ?? 0.04, H);
    if (o.align === 'right') x = W - w - x; if (o.valign === 'bottom') y = H - h - y; if (o.align === 'center') x = (W - w) / 2;
    const s = mapTime(e, null, o.start ?? 0, total) ?? 0, end = o.end == null ? total : mapTime(e, null, o.end, total) ?? total;
    return { i, f, x: Math.round(x), y: Math.round(y), w, h, s, end: Math.min(end, total) };
  });
}

function textItems(e, ranges, total) {
  const { H, safe, tall } = e.ctx, { fs } = captionMetrics(e);
  return (e.texts || []).map((t, i) => {
    const s = mapTime(e, ranges, t.start ?? 0, total) ?? 0, end = t.end == null ? total : mapTime(e, ranges, t.end, total) ?? total;
    const at = t.at || 'top';
    const marginV = t.y != null ? t.y * H : at === 'top' ? safe.t + H * 0.015 + (t.bg ? fs * 0.3 : 0) : at === 'bottom' ? (tall ? H * 0.37 : H * 0.07) : 0;
    return { ...t, i, s, end, marginV };
  });
}

function finalEncode(e, cat, norm, ass, ovl, work, out, preview) {
  const inputs = ['-i', cat], chains = [];
  let last = '0:v';
  ovl.forEach((o, k) => {
    inputs.push('-i', o.f);
    chains.push(`[${k + 1}:v]scale=${o.w}:${o.h},format=rgba[o${k}]`);
    chains.push(`[${last}][o${k}]overlay=${o.x}:${o.y}:enable='between(t,${o.s},${o.end})'[ov${k}]`);
    last = `ov${k}`;
  });
  writeFileSync(join(work, 'subs.ass'), ass);
  const fd = e.captions.fontsdir ? `:fontsdir='${resolve(e.ctx.dir, e.captions.fontsdir)}'` : '';
  chains.push(`[${last}]subtitles=filename=subs.ass${fd}[vout]`);
  inputs.push('-i', norm);
  ff(['-y', ...inputs, '-filter_complex', chains.join(';'), '-map', '[vout]', '-map', `${ovl.length + 1}:a`, '-c:v', 'libx264', '-crf', String(preview ? 23 : e.crf), '-preset', preview ? 'veryfast' : 'medium',
    '-pix_fmt', 'yuv420p', '-r', String(e.fps), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out], { cwd: work });
}

// ---------- 検査 ----------
function checkCaptions(e, caps, texts, ovl, issues) {
  const { W, H, safe, tall } = e.ctx, C = e.captions, { fs, marginV, marginLR } = captionMetrics(e);
  const limit = W - marginLR * 2;
  for (const c of caps) {
    const lines = c.text.split('\n'), label = `テロップ「${c.text.replace(/\n/g, '／')}」(${c.s.toFixed(1)}s)`;
    if (lines.length > C.lines) issues.push(`✗ ${label} が${lines.length}行（${C.lines}行まで）`);
    const wmax = Math.max(...lines.map(width));
    if (wmax * fs * (C.style === 'minimal' ? 0.85 : 1) > limit + 1) issues.push(`✗ ${label} が横にはみ出す（${wmax.toFixed(1)}字幅 > ${C.max_chars}字）`);
    if (/【要確認/.test(c.text)) issues.push(`✗ ${label} に【要確認】が残っている`);
    const d = c.end - c.s, ch = width(c.text.replace(/\n/g, ''));
    if (d < 0.5) issues.push(`⚠ ${label} の表示が${d.toFixed(2)}秒（読めない）`);
    if (ch / d > 11) issues.push(`⚠ ${label} が${(ch / d).toFixed(1)}字/秒（速すぎる。文言を削るか間を残す）`);
    const low = c.r.kept.filter((w) => w.p < 0.5 && w.s >= c.r.start && w.e <= c.r.end && c.s <= c.r.outStart + (w.s - c.r.start) && c.r.outStart + (w.s - c.r.start) <= c.end).map((w) => w.w);
    if (low.length && !Object.keys(C.replace || {}).some((k) => low.join('').includes(k) || c.text.includes(C.replace[k]))) issues.push(`⚠ ${label} に聞き取り不確かな語「${low.join(' ')}」（固有名詞・数字なら必ず目で確認）`);
  }
  const capTop = H - marginV - C.lines * fs * 1.25, capBot = H - marginV;
  if (tall && (capTop < safe.t || capBot > safe.b + 1)) issues.push(`✗ テロップ位置がセーフゾーン外（上${(capTop / H * 100).toFixed(0)}%〜${(capBot / H * 100).toFixed(0)}%、許容は14%〜65%）`);
  for (const t of texts) {
    const size = fs * (t.size || 1.1), lines = t.text.split('\n'), w = Math.max(...lines.map(width)) * size;
    if (w > limit + 1) issues.push(`✗ texts[${t.i}]「${t.text}」が横にはみ出す`);
    const top = (t.at || 'top') === 'top' ? t.marginV - (t.bg ? size * 0.28 : 0) : null;
    if (tall && top != null && top < safe.t - 1) issues.push(`✗ texts[${t.i}] が上14%（媒体UIの下）にかかる`);
    if (tall && top != null && top + lines.length * size * 1.3 > capTop && caps.some((c) => c.s < t.end && c.end > t.s)) issues.push(`✗ texts[${t.i}] とテロップが重なる`);
  }
  for (const o of ovl) {
    if (tall && (o.y < safe.t - 1 || o.y + o.h > safe.b + 1 || o.x < safe.l - 1 || o.x + o.w > safe.r + 1)) issues.push(`⚠ overlays[${o.i}] がセーフゾーン外（上14%・下35%・左右6%）`);
    if (o.y + o.h > capTop && o.y < capBot && caps.some((c) => c.s < o.end && c.end > o.s)) issues.push(`✗ overlays[${o.i}] がテロップと重なる`);
  }
  if (C.enabled !== false && caps.length && caps[0].s > 1.0 && !texts.some((t) => t.s <= 0.5)) issues.push(`⚠ 最初の文字が${caps[0].s.toFixed(1)}秒まで出ない（冒頭1秒以内にフックの文字を）`);
}

function checkOutput(e, ranges, out, norm, issues, report) {
  const st = ff(['-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const I = /Integrated loudness:\s+I:\s+(-?[\d.]+)/.exec(st), TP = /True peak:\s+Peak:\s+(-?[\d.inf]+)/.exec(st);
  const info = probe(out), kbps = (statSync(out).size * 8) / 1000 / info.dur;
  report.push(`長さ ${info.dur.toFixed(2)}秒（${ranges.length}カット）  ${info.w}x${info.h}  ${kbps.toFixed(0)}kbps  音量 ${I ? I[1] : '?'} LUFS / ピーク ${TP ? TP[1] : '?'} dBTP（測定値）`);
  if (I && Math.abs(+I[1] - e.audio.loudness) > 1.5) issues.push(`⚠ 音量 ${I[1]} LUFS（目標 ${e.audio.loudness}）`);
  if (TP && +TP[1] > e.audio.true_peak + 0.5) issues.push(`⚠ ピーク ${TP[1]} dBTP（${e.audio.true_peak} 以下に）`);
  if (!e.ctx.preview && kbps < 600) issues.push(`⚠ ビットレート ${kbps.toFixed(0)}kbps（TikTokは516kbps以上。crf を下げる）`);
  const total = ranges.at(-1).outEnd;
  const sd = ff(['-i', norm, '-af', 'silencedetect=noise=-40dB:d=0.7', '-f', 'null', '-']);
  for (const m of sd.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)) {
    const s = +m[1], en = +m[2], r = ranges.find((r) => s >= r.outStart && s < r.outEnd);
    if (r && r.s.words && r.captions !== false && en < total - 1.0) issues.push(`⚠ ${s.toFixed(1)}〜${en.toFixed(1)}秒に${(en - s).toFixed(1)}秒の無音（広告では間延び。ranges を詰める）`);
  }
}

function sheet(src, times, labels, outPng, work, cols, cellW) {
  const dir = join(work, 'frames'); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  times.forEach((t, i) => {
    const lab = (labels[i] || '').replace(/[:'\\%]/g, ' ');
    ff(['-y', '-ss', String(Math.max(0, t)), '-i', src, '-frames:v', '1', '-vf', `scale=${cellW}:-2,pad=iw:ih+34:0:0:color=0x111111,drawtext=fontfile=${LABEL_FONT}:text='${lab}':x=8:y=h-27:fontsize=20:fontcolor=white`, join(dir, `f_${String(i + 1).padStart(3, '0')}.png`)]);
  });
  const rows = Math.ceil(times.length / cols);
  ff(['-y', '-framerate', '1', '-i', join(dir, 'f_%03d.png'), '-vf', `tile=${cols}x${rows}:padding=6:margin=6:color=white`, '-frames:v', '1', outPng]);
  rmSync(dir, { recursive: true, force: true });
}

function checkImages(e, ranges, caps, out, work, outDir) {
  const name = `${e.ctx.name}_${e.ctx.W}x${e.ctx.H}`, cell = e.ctx.tall ? 240 : 400, imgs = [];
  if (ranges.length > 1) {
    const t = [], l = [];
    ranges.slice(1).forEach((r, k) => { const p = ranges[k]; t.push(r.outStart - 0.1, r.outStart + 0.07); l.push(`cut${k + 1} before ${p.src} ${p.end.toFixed(2)}`, `cut${k + 1} after ${r.src} ${r.start.toFixed(2)}`); });
    sheet(out, t, l, join(outDir, `${name}_cuts.png`), work, e.ctx.tall ? 6 : 4, cell); imgs.push(`${name}_cuts.png（カット前後）`);
  }
  const t = [0.5, ...caps.map((c) => (c.s + c.end) / 2)].slice(0, 24);
  sheet(out, t, t.map((x, i) => (i ? `${x.toFixed(1)}s` : '0.5s HOOK')), join(outDir, `${name}_frames.png`), work, e.ctx.tall ? 6 : 4, cell); imgs.push(`${name}_frames.png（冒頭0.5秒と各テロップ）`);
  return imgs;
}

// ---------- Premiere用 XML（FCP7 xmeml）＋ SRT ----------
function exportXml(e, ranges, caps, outDir) {
  const { W, H } = e.ctx, name = `${e.ctx.name}_${W}x${H}`, fps = e.fps, esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rate = (f) => `<rate><timebase>${Math.round(f)}</timebase><ntsc>${Math.abs(f - Math.round(f)) > 0.01 ? 'TRUE' : 'FALSE'}</ntsc></rate>`;
  const files = new Map();
  const fileEl = (s) => {
    if (files.has(s.key)) return `<file id="file-${s.key}"/>`;
    files.set(s.key, 1);
    return `<file id="file-${s.key}"><name>${esc(basename(s.abs))}</name><pathurl>file://localhost${encodeURI(s.abs)}</pathurl>${rate(s.fps)}<duration>${Math.round(s.dur * s.fps)}</duration><media><video><samplecharacteristics><width>${s.w}</width><height>${s.h}</height></samplecharacteristics></video>${s.audio ? '<audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>2</channelcount></audio>' : ''}</media></file>`;
  };
  const v = [], a = [];
  ranges.forEach((r, i) => {
    const s = r.s, st = Math.round(r.outStart * fps), en = Math.round(r.outEnd * fps), inF = Math.round(r.start * s.fps), outF = inF + Math.round(r.dur * s.fps);
    const scale = (Math.max(W / s.w, H / s.h) * (r.zoom || 1) * 100).toFixed(2);
    const common = `<name>${esc(basename(s.abs))}</name><enabled>TRUE</enabled><duration>${Math.round(s.dur * s.fps)}</duration>${rate(s.fps)}<start>${st}</start><end>${en}</end><in>${inF}</in><out>${outF}</out>`;
    v.push(`<clipitem id="v${i}">${common}${fileEl(s)}<filter><effect><name>Basic Motion</name><effectid>basic</effectid><effectcategory>motion</effectcategory><effecttype>motion</effecttype><mediatype>video</mediatype><parameter><parameterid>scale</parameterid><name>Scale</name><value>${scale}</value></parameter></effect></filter></clipitem>`);
    if (s.audio) a.push(`<clipitem id="a${i}">${common}<file id="file-${s.key}"/><sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack></clipitem>`);
  });
  const total = Math.round(ranges.at(-1).outEnd * fps);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4"><sequence id="seq1"><name>${esc(name)}</name><duration>${total}</duration>${rate(fps)}<media><video><format><samplecharacteristics>${rate(fps)}<width>${W}</width><height>${H}</height><pixelaspectratio>square</pixelaspectratio></samplecharacteristics></format><track>${v.join('')}</track></video><audio><track>${a.join('')}</track></audio></media></sequence></xmeml>\n`;
  writeFileSync(join(outDir, `${name}.xml`), xml);
  writeFileSync(join(outDir, `${name}.srt`), caps.map((c, i) => `${i + 1}\n${srtTime(c.s)} --> ${srtTime(c.end)}\n${c.text.replace(/[{}]/g, '')}\n`).join('\n'));
  return [`${name}.xml（カットと拡大率。テロップ・BGM・効果音・ロゴは入らない）`, `${name}.srt（テロップ。Premiereでキャプションとして読み込む）`];
}

// ---------- 入口 ----------
function framesMode(argv) {
  const src = argv[argv.indexOf('--frames') + 1], at = (argv[argv.indexOf('--at') + 1] || '1,3,5').split(',').map(Number);
  const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : dirname(src);
  const work = join(out, '.work'); mkdirSync(work, { recursive: true });
  const info = probe(src), png = join(out, `${basename(src, extname(src))}_frames.png`);
  sheet(src, at, at.map((t) => `${t}s  ${info.w}x${info.h}  x=0..1`), png, work, Math.min(at.length, 4), info.w >= info.h ? 480 : 270);
  console.log(`✓ ${png}`);
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--frames')) return framesMode(argv);
  await loadTokenizer();
  const file = argv.find((a) => !a.startsWith('--'));
  if (!file) { console.error('使い方: node edit.mjs <edit.json> [--preview] [--recaption] [--xml]   /   node edit.mjs --frames <素材> --at 1,5,10'); process.exit(1); }
  const preview = argv.includes('--preview');
  const fmts = argv.includes('--format') ? argv[argv.indexOf('--format') + 1].split(',') : [null];
  let bad = false;
  for (const f of fmts) bad = run(file, argv, preview, f) || bad;
  process.exit(bad ? 1 : 0);
}

function run(file, argv, preview, fmt) {
  const t0 = Date.now();
  const e = loadEdit(file, preview, fmt), issues = [], report = [];
  const S = loadSources(e);
  for (const [k, s] of Object.entries(S)) if (!s.words && e.ranges.some((r) => r.src === k && r.captions !== false)) issues.push(`⚠ ${k} の文字起こしが無い（transcribe.py を先に。テロップなし・語の境界に寄せない）`);
  const ranges = planRanges(e, S, issues);
  const total = ranges.at(-1).outEnd;
  const outDir = resolve(e.ctx.dir, e.out || '..'), work = join(e.ctx.dir, '.work', e.ctx.name);
  mkdirSync(work, { recursive: true }); mkdirSync(outDir, { recursive: true });

  const { items, created } = buildCaptions(e, ranges, argv.includes('--recaption'));
  const caps = mapCaptions(e, ranges, items, issues);
  const texts = textItems(e, ranges, total), ovl = overlayRects(e, total);
  checkCaptions(e, caps, texts, ovl, issues);

  const cat = renderSegments(e, ranges, work);
  const norm = mixAudio(e, ranges, cat, work, total, issues);
  const suffix = preview ? '_preview' : '';
  const out = join(outDir, `${e.ctx.name}${suffix}_${e.ctx.W}x${e.ctx.H}.mp4`);
  finalEncode(e, cat, norm, buildAss(e, caps, texts), ovl, work, out, preview);
  checkOutput(e, ranges, out, norm, issues, report);
  const imgs = checkImages(e, ranges, caps, out, work, outDir);
  const extra = argv.includes('--xml') ? exportXml(e, ranges, caps, outDir) : [];

  console.log(`${issues.some((i) => i.startsWith('✗')) ? '✗' : '✓'} ${relative(process.cwd(), out)}  （${((Date.now() - t0) / 1000).toFixed(0)}秒）`);
  for (const r of report) console.log('  ' + r);
  console.log('  カット: ' + ranges.map((r) => `${r.src} ${r.start.toFixed(2)}-${r.end.toFixed(2)}${r.zoom > 1.001 ? ` ×${r.zoom}` : ''}`).join(' | '));
  if (created) console.log(`  テロップ案を書いた: ${relative(process.cwd(), captionsFile(e))}（誤字・改行を見て直し、再実行）`);
  console.log('  目視用: ' + [...imgs, ...extra].join('、'));
  for (const i of issues) console.log('  ' + i);
  if (!issues.length) console.log('  検査: 問題なし');
  return issues.some((i) => i.startsWith('✗'));
}
main().catch((err) => { console.error('✗ ' + err.message); process.exit(1); });
