#!/usr/bin/env node
// 広告文の文字数・本数・表記ルールを媒体フォーマットごとに機械チェックする。依存パッケージなし。
//
//   node count.mjs --format google-rsa copy.json        # {"headlines":[...],"descriptions":[...],"paths":[...]}
//   node count.mjs --format meta-feed copy.json
//   node count.mjs --list                               # フォーマットと必要なキーの一覧
//   node count.mjs --width 30 "見出しの文字数だけ確認"      # その場で1行だけ数える（--chars N なら全角も1字、--x 280 ならXの数え方）
//
// unit: 'w' = 半角1・全角2（Google / Yahoo!検索 / TikTok）、'x' = Xの公式の数え方（twitter-text v3: U+0000-10FF等は1、それ以外2、
//       絵文字は1つ2、URLは長さに関係なく23）、'c' = 1文字1（Meta / LINE ほか）
// soft: true は「推奨（超えると切れる）」で ⚠、false は「上限」で ✗。
import { readFileSync } from 'node:fs';

const F = (max, unit, min = 0, cap = Infinity, extra = {}) => ({ max, unit, min, cap, ...extra });
export const FORMATS = {
  'google-rsa': { headlines: F(30, 'w', 3, 15), descriptions: F(90, 'w', 2, 4), paths: F(15, 'w', 0, 2) },
  'google-pmax': { headlines: F(30, 'w', 3, 15, { needShort: 15 }), long_headlines: F(90, 'w', 1, 5), descriptions: F(90, 'w', 2, 5), business_name: F(25, 'w', 1, 1) },
  'google-demandgen': { headlines: F(40, 'w', 1, 5, { needShort: 30 }), descriptions: F(90, 'w', 1, 5), business_name: F(25, 'w', 1, 1) },
  'google-rda': { headlines: F(30, 'w', 1, 5), long_headline: F(90, 'w', 1, 1), descriptions: F(90, 'w', 1, 5), business_name: F(25, 'w', 1, 1) },
  'google-assets': { sitelinks: F(25, 'w', 2), callouts: F(25, 'w'), snippets: F(25, 'w', 3) },
  'youtube-infeed': { headlines: F(80, 'w', 1), descriptions: F(70, 'w', 1) },
  'yahoo-rsa': { titles: F(30, 'w', 3, 15), descriptions: F(90, 'w', 2, 4), directories: F(15, 'w', 0, 2) },
  'yahoo-display': { titles: F(20, 'c', 1, 5), descriptions: F(90, 'c', 1, 5), advertiser: F(20, 'c', 1, 1) },
  'meta-feed': { primary: F(150, 'c', 1, 5, { soft: true }), headlines: F(27, 'c', 1, 5, { soft: true }) },
  'meta-stories': { primary: F(125, 'c', 1, 5, { soft: true }) },
  'meta-reels': { primary: F(44, 'c', 1, 5, { soft: true }) },
  'meta-carousel': { primary: F(80, 'c', 1, 5, { soft: true }), headlines: F(20, 'c', 2, 10, { soft: true }), descriptions: F(18, 'c', 0, 10, { soft: true }) },
  // x = 広告（プロモ）ポスト。本文に # とURLを入れると止まる（品質ポリシー・2025-06-27〜）。x-organic = 広告にしない通常投稿（懸賞の告知など）
  x: { posts: F(280, 'x', 1), headlines: F(70, 'w', 0, Infinity, { softMax: 50 }), polls: F(25, 'x', 0, 4) },
  'x-organic': { posts: F(280, 'x', 1) },
  line: { titles: F(20, 'c', 1), descriptions: F(75, 'c', 1) },
  'line-carousel': { titles: F(20, 'c', 1), descriptions: F(40, 'c', 1) },
  'line-small': { titles: F(20, 'c', 1, Infinity, { softMax: 17 }) },
  // tiktok = Sparkでない広告の本文。全角2で100まで（全角50字）、絵文字・#・{}・@・リンク不可。表示名は1行に全角10字まで表示（APIは全角20字まで）
  tiktok: { texts: F(100, 'w', 1, Infinity, { noEmoji: true }), display_name: F(40, 'w', 0, 1, { softMax: 20, noEmoji: true }) },
  pinterest: { titles: F(100, 'c', 1, Infinity, { softMax: 30 }), descriptions: F(800, 'c') },
  linkedin: { intros: F(150, 'c', 1, Infinity, { soft: true }), headlines: F(70, 'c', 1, Infinity, { soft: true }) },
};

const isHalf = (cp) => cp <= 0x7e || (cp >= 0xff61 && cp <= 0xff9f);
export const width = (s) => [...s].reduce((n, ch) => n + (isHalf(ch.codePointAt(0)) ? 1 : 2), 0);
export const chars = (s) => [...s].length;

// X（旧Twitter）の重み付き文字数。https://github.com/twitter/twitter-text/blob/master/config/v3.json と parseTweet.js に合わせる。
const X_ONE = [[0, 4351], [8192, 8205], [8208, 8223], [8242, 8247]];
const X_URL = /(?<![\w@.\-])(?:https?:\/\/)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|net|org|jp|io|co|info|biz|me|app|dev|ai|tv|xyz|shop|store|site|online|tokyo|link|ly|gl|gle|be|us|uk)(?![a-z0-9-])(?::\d+)?(?:\/[!#$%&'()*+,\-./0-9:;=?@A-Z\[\]_a-z~]*)?/gi;
const isEmojiCluster = (g) => /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(g);
export const xUrls = (s) => s.normalize('NFC').match(X_URL) || [];
export const xWeight = (s) => {
  const t = s.normalize('NFC');
  let n = 0;
  for (const part of t.split(X_URL)) {
    for (const { segment } of new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(part)) {
      if (isEmojiCluster(segment)) { n += 2; continue; }
      for (const ch of segment) {
        const cp = ch.codePointAt(0);
        n += X_ONE.some(([a, b]) => cp >= a && cp <= b) ? 1 : 2;
      }
    }
  }
  return n + xUrls(t).length * 23;
};

const EMOJI = /\p{Extended_Pictographic}/u;
const SUPERLATIVE = /(No\.?\s?1|ナンバーワン|ナンバー1|日本一|世界一|業界一|業界初|日本初|世界初|最安|最高|最大|最強|最速|唯一|絶対|必ず|確実|完全|100%|１００％|永久|誰でも)/i;
const MEDICAL = /(治る|治す|完治|効く|改善|予防|若返|アンチエイジング|デトックス|痩せ|やせ|脂肪燃焼|免疫力|美白|シミが消|シワが消)/;

function lint(text, fmt) {
  const out = [];
  const google = fmt.startsWith('google') || fmt.startsWith('youtube'), yahoo = fmt.startsWith('yahoo');
  if (/【要確認/.test(text)) out.push(['NG', '【要確認】が残っている（事実を確認して埋めるまで入稿不可）']);
  if (/[!！?？]\s*[!！?？]/.test(text)) out.push(['NG', '感嘆符・疑問符の連続']);
  if (/[★☆♪◆◇■□●○◎▲△▼▽※]{2,}|[★☆♪]/.test(text) && (google || yahoo)) out.push(['NG', '装飾記号（★♪など）は不承認になりやすい']);
  if (/[①-⑳㈱㈲㍉㌔㎡℡№]/.test(text)) out.push(['NG', '機種依存文字']);
  if (google && /0\d{1,4}[-ー‐]\d{1,4}[-ー‐]\d{3,4}/.test(text)) out.push(['NG', '広告文中の電話番号（Google不可。電話番号アセットを使う）']);
  if (google && EMOJI.test(text)) out.push(['NG', '絵文字（Google検索広告は不可）']);
  if (yahoo) {
    const marks = (text.match(/[!！?？]/g) || []).length;
    if (marks > 2) out.push(['NG', `「！」「？」が合計${marks}個（Yahoo!は同種記号2つまで）`]);
    const br = (text.match(/[（(「『【［\[]/g) || []).length;
    if (br > 1) out.push(['NG', `括弧が${br}組（Yahoo!は1組まで）`]);
  }
  if (fmt.startsWith('line') && /(お友だち|友達)/.test(text)) out.push(['NG', 'LINEの表記は「友だち」（友達・お友だちは不可）']);
  if (fmt === 'x') {
    if (/[#＃][^\s#＃]/.test(text)) out.push(['NG', 'ハッシュタグ。本文に「#＋文字」がある広告は配信停止（2025-06-27〜。数字だけでも止まる。画像の中は対象外）。PR表記は平文の「PR」で']);
    if (xUrls(text).length) out.push(['NG', 'URL。品質ポリシーで広告本文に入れられない。遷移はウェブサイトカード・ボタンで']);
    const emo = [...new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(text)].filter((g) => isEmojiCluster(g.segment)).length;
    if (emo > 1) out.push(['注意', `絵文字${emo}個。日本・韓国だけに配信するなら可、ほかの国にも出すなら1個まで（品質ポリシー）`]);
    if (/(^|[^\w])@\w/.test(text)) out.push(['注意', '@メンション。公式は避けるよう推奨（相手に通知が届き、出口が2つになる）']);
    if (/[ 　]{2,}/.test(text)) out.push(['注意', 'スペースの連続。品質ポリシーで不要なスペースの多用は不可（改行は可）']);
  }
  if (fmt === 'tiktok') {
    if (xUrls(text).length) out.push(['NG', 'URL。Sparkでない広告の本文にリンクは入れられない。遷移はCTAボタンで']);
    if (/(^|[^\w])[@＠]\w/.test(text)) out.push(['NG', '@メンション。Sparkでない広告の本文では使えない']);
    if (/TikTok|ティックトック/i.test(text)) out.push(['注意', 'TikTokの名前。「TikTokで話題」「TikTokベストセラー」など、TikTokの名前・ロゴを使った無許可の表示は審査落ちの理由']);
    if (/[A-Za-z][@$€¥][A-Za-z]/.test(text)) out.push(['注意', '記号や数字で崩した表記（S@le など）は審査落ちの理由']);
  }
  const sup = SUPERLATIVE.exec(text);
  if (sup) out.push(['注意', `「${sup[0]}」: 最上級・断定表現。客観的な根拠と出典（調査主体・時点・範囲）が無ければ削る`]);
  const med = MEDICAL.exec(text);
  if (med) out.push(['注意', `「${med[0]}」: 効能効果の表現。化粧品・健康食品では薬機法/健康増進法に抵触しうる（ad-compliance を確認）`]);
  return out;
}

function checkField(fmt, key, spec, items) {
  let bad = 0;
  const n = items.length;
  const range = spec.cap === Infinity ? `${spec.min}本以上` : spec.min === spec.cap ? `${spec.min}本` : `${spec.min}〜${spec.cap}本`;
  const countBad = n < spec.min || n > spec.cap;
  if (countBad) bad++;
  console.log(`\n■ ${key}  ${n}本（規定 ${range}）${countBad ? '  ✗ 本数が規定外' : ''}`);
  const count = spec.unit === 'w' ? width : spec.unit === 'x' ? xWeight : chars;
  const unitLabel = spec.unit === 'w' ? '半角換算' : spec.unit === 'x' ? '（X換算）' : '文字';
  const seen = new Map();
  for (const [i, t] of items.entries()) {
    const c = count(t);
    const over = c > spec.max;
    const softOver = !over && spec.softMax && c > spec.softMax;
    const issues = lint(t, fmt);
    if (spec.noEmoji && (EMOJI.test(t) || /[#{}]/.test(t))) issues.push(['NG', '絵文字・#・{} は使えない']);
    if (seen.has(t)) issues.push(['NG', `${seen.get(t) + 1}本目と重複`]); else seen.set(t, i);
    const hard = (over && !spec.soft) || issues.some((x) => x[0] === 'NG');
    const warn = (over && spec.soft) || softOver || issues.length > 0;
    if (hard) bad++;
    const mark = hard ? '✗' : warn ? '⚠' : '✓';
    const tail = over ? `  ← ${c - spec.max}${unitLabel}超過${spec.soft ? '（推奨値。超えた分は「もっと見る」で隠れる）' : ''}` : softOver ? `  ← ${spec.softMax}を超えると端末によって切れる` : '';
    console.log(`  ${mark} ${String(c).padStart(3)}/${spec.max}  ${t.replace(/\n/g, "⏎")}${tail}`);
    for (const [lv, msg] of issues) console.log(`        ${lv}: ${msg}`);
  }
  if (spec.needShort && n && !items.some((t) => count(t) <= spec.needShort)) {
    console.log(`  ✗ ${spec.needShort}（${unitLabel}）以内の短いものが1本必要`); bad++;
  }
  // 書き出しが同じ見出しは組み合わせ表示で冗長になり「広告の有効性」を下げる
  if (/headlines|titles/.test(key) && n >= 3) {
    const heads = new Map();
    for (const t of items) { const h = [...t].slice(0, 4).join(''); heads.set(h, (heads.get(h) || 0) + 1); }
    for (const [h, k] of heads) if (k >= 3) console.log(`  ⚠ 「${h}」で始まるものが${k}本。書き出しを散らす`);
  }
  return bad;
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--list') || !argv.length) {
    for (const [name, fields] of Object.entries(FORMATS)) {
      console.log(name.padEnd(18) + Object.entries(fields).map(([k, s]) => `${k}(${s.max}${s.unit === 'w' ? '半角換算' : s.unit === 'x' ? 'X換算' : '字'}${s.soft ? '推奨' : ''})`).join('  '));
    }
    return;
  }
  for (const [flag, fn, label] of [['--width', width, '半角換算'], ['--chars', chars, '文字'], ['--x', xWeight, 'X換算']]) {
    const i = argv.indexOf(flag);
    if (i >= 0) {
      const max = Number(argv[i + 1]);
      let bad = 0;
      for (const t of argv.slice(i + 2)) { const c = fn(t); if (c > max) bad++; console.log(`${c > max ? '✗' : '✓'} ${String(c).padStart(3)}/${max} ${label}  ${t}`); }
      process.exit(bad ? 1 : 0);
    }
  }
  const fi = argv.indexOf('--format');
  const fmt = argv[fi + 1], file = argv.find((a, i) => i !== fi && i !== fi + 1 && !a.startsWith('--'));
  if (fi < 0 || !FORMATS[fmt] || !file) { console.error(`使い方: node count.mjs --format <${Object.keys(FORMATS).join('|')}> copy.json`); process.exit(2); }
  const data = JSON.parse(readFileSync(file, 'utf8'));
  let bad = 0;
  console.log(`# ${fmt}  ${file}`);
  for (const [key, spec] of Object.entries(FORMATS[fmt])) {
    const v = data[key];
    const items = v == null ? [] : Array.isArray(v) ? v : [v];
    if (!items.length && spec.min === 0) continue;
    bad += checkField(fmt, key, spec, items);
  }
  const unknown = Object.keys(data).filter((k) => !FORMATS[fmt][k] && !k.startsWith('_'));
  if (unknown.length) console.log(`\n（未検査のキー: ${unknown.join(', ')}。このフォーマットのキーは ${Object.keys(FORMATS[fmt]).join(', ')}）`);
  console.log(bad ? `\n✗ ${bad}件の規定違反。直してから納品する。` : '\n✓ 規定違反なし（⚠ は内容を読んで判断）');
  process.exit(bad ? 1 : 0);
}
main();
