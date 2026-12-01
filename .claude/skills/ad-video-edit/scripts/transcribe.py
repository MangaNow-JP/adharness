#!/usr/bin/env python3
"""撮影素材を文字起こしして、編集判断用の台本（transcript.md）と単語タイムスタンプ（*.words.json）を作る。

  .venv/bin/python .claude/skills/ad-video-edit/scripts/transcribe.py output/<案件>/assets/raw/take1.mp4 --out output/<案件>/video/edit
  .venv/bin/python ... take1.mp4 take2.mp4 --vocab "ミホン請求,高取" --out ...     # 固有名詞を渡すと聞き間違いが減る

- Apple Silicon 上で mlx-whisper（既定 whisper-large-v3-turbo）を使う。素材ごとに結果をキャッシュし、素材が変わらない限り再実行しない（--force で再実行）。
- 逐語に近づけるため、フィラー入りの文を初期プロンプトに入れる（Whisperはフィラーを省きがち）。
- 出力:
    <stem>.words.json   単語ごとの開始・終了・確信度、無音区間（ffmpeg silencedetect）
    transcript.md       すべての素材を「[開始-終了] 文」の行にしたもの。Claudeが読んでカット範囲を決める
"""
import argparse, hashlib, json, os, re, subprocess, sys, wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FFMPEG = ROOT / 'node_modules' / 'ffmpeg-static' / 'ffmpeg'
DEFAULT_MODEL = 'mlx-community/whisper-large-v3-turbo'
FILLER_PROMPT = 'えーと、あのー、まあ、そうですね。えー、それでは始めます。'
FILLERS = ['えーと', 'えっと', 'えー', 'ええと', 'あのー', 'あの', 'あー', 'うーん', 'うん', 'まあ', 'まぁ', 'なんか', 'その', 'こう']
RETAKE = ['もう一回', 'もう一度', 'すみません', 'ごめんなさい', '言い直', '撮り直', 'やり直', 'あれ']


def ffmpeg():
    if FFMPEG.exists():
        return str(FFMPEG)
    return 'ffmpeg'


def fingerprint(p: Path, model: str) -> str:
    st = p.stat()
    return hashlib.sha1(f'{p.resolve()}|{st.st_size}|{int(st.st_mtime)}|{model}'.encode()).hexdigest()[:16]


def extract_wav(src: Path, dst: Path):
    subprocess.run([ffmpeg(), '-v', 'error', '-y', '-i', str(src), '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', str(dst)], check=True)


def load_wav(path: Path):
    import numpy as np
    with wave.open(str(path)) as w:
        data = w.readframes(w.getnframes())
    return np.frombuffer(data, np.int16).astype(np.float32) / 32768.0


def silences(src: Path, noise_db: float, min_dur: float):
    r = subprocess.run([ffmpeg(), '-hide_banner', '-nostats', '-i', str(src), '-vn', '-af', f'silencedetect=noise={noise_db}dB:d={min_dur}', '-f', 'null', '-'], capture_output=True, text=True)
    out, cur = [], None
    for line in r.stderr.splitlines():
        m = re.search(r'silence_start: ([\d.]+)', line)
        if m:
            cur = float(m.group(1))
        m = re.search(r'silence_end: ([\d.]+)', line)
        if m and cur is not None:
            out.append({'s': round(cur, 3), 'e': round(float(m.group(1)), 3)})
            cur = None
    dur = None
    m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', r.stderr)
    if m:
        dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    if cur is not None and dur:
        out.append({'s': round(cur, 3), 'e': round(dur, 3)})
    return out, dur


def refine(w, sil):
    """Whisperの語の時刻は無音側へはみ出すことが多い（語頭が早すぎる・語尾が遅すぎる）。無音区間と重なった分を削る。"""
    for z in sil:
        if z['s'] <= w['s'] < z['e'] - 0.02 and z['e'] < w['e'] - 0.04:
            w['s'] = z['e']
        if z['s'] + 0.02 < w['e'] <= z['e'] and z['s'] > w['s'] + 0.04:
            w['e'] = z['s']
    return w


def transcribe(src: Path, outdir: Path, model: str, vocab: str, force: bool, noise_db: float):
    import mlx_whisper
    stem = src.stem
    jpath = outdir / f'{stem}.words.json'
    fp = fingerprint(src, model)
    if jpath.exists() and not force:
        try:
            old = json.loads(jpath.read_text())
            if old.get('fingerprint') == fp:
                print(f'・{src.name}: キャッシュを使う（--force で再実行）')
                return old
        except Exception:
            pass
    tmp = outdir / f'.{stem}.16k.wav'
    extract_wav(src, tmp)
    sil, dur = silences(src, noise_db, 0.25)
    prompt = FILLER_PROMPT + (f' {vocab}' if vocab else '')
    print(f'・{src.name}: 文字起こし中（{model}）…', flush=True)
    res = mlx_whisper.transcribe(load_wav(tmp), path_or_hf_repo=model, language='ja', word_timestamps=True,
                                 initial_prompt=prompt, condition_on_previous_text=False,
                                 hallucination_silence_threshold=2.0, temperature=(0.0, 0.2, 0.4))
    tmp.unlink(missing_ok=True)
    segs = []
    for s in res.get('segments', []):
        words = [refine({'w': w['word'].strip(), 's': round(w['start'], 3), 'e': round(w['end'], 3), 'p': round(w.get('probability', 1.0), 3)}, sil)
                 for w in s.get('words', []) if w['word'].strip()]
        if words:
            segs.append({'s': words[0]['s'], 'e': words[-1]['e'], 'text': ''.join(w['w'] for w in words), 'words': words})
    data = {'source': str(src.resolve()), 'fingerprint': fp, 'model': model, 'duration': dur, 'vocab': vocab,
            'segments': segs, 'silences': sil}
    jpath.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    return data


def phrases(words, gap=0.45):
    """単語を、間（gap秒以上）か文末記号で区切ったフレーズにする。"""
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        if nxt is None or nxt['s'] - w['e'] >= gap or re.search(r'[。！？!?]$', w['w']):
            out.append(cur)
            cur = []
    return out


def flags(text, ws):
    f = []
    for x in FILLERS:
        if re.match(rf'^{x}[、,ー〜]?', text) or f'、{x}、' in text:
            f.append(f'フィラー「{x}」')
            break
    for x in RETAKE:
        if x in text:
            f.append(f'言い直しの合図「{x}」')
            break
    low = [w['w'] for w in ws if w['p'] < 0.5]
    if low:
        f.append('聞き取り不確か: ' + ' '.join(low))
    return f


def write_transcript(items, outdir: Path):
    lines = ['# transcript', '',
             '各行は `[開始-終了] 文`（秒、素材の時刻）。`(間 x.x秒)` は無音。〔〕はスクリプトの指摘で、カット候補・要確認の目安。',
             'カット範囲は edit.json の ranges に素材の時刻で書く（語の途中は edit.mjs が語の境界へ寄せる）。', '']
    for key, d in items:
        words = [w for s in d['segments'] for w in s['words']]
        lines.append(f'## {key}  `{Path(d["source"]).name}`  長さ {d["duration"]:.2f}秒  モデル {d["model"].split("/")[-1]}')
        lines.append('')
        prev_end = 0.0
        for ph in phrases(words):
            s, e = ph[0]['s'], ph[-1]['e']
            if s - prev_end >= 0.7:
                lines.append(f'(間 {s - prev_end:.1f}秒)')
            text = ''.join(w['w'] for w in ph)
            fl = flags(text, ph)
            lines.append(f'[{s:07.2f}-{e:07.2f}] {text}' + (f'  〔{" / ".join(fl)}〕' if fl else ''))
            prev_end = e
        if d['duration'] and d['duration'] - prev_end >= 0.7:
            lines.append(f'(間 {d["duration"] - prev_end:.1f}秒・末尾)')
        lines.append('')
    (outdir / 'transcript.md').write_text('\n'.join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sources', nargs='+')
    ap.add_argument('--out', required=True, help='編集用フォルダ（例 output/<案件>/video/edit）')
    ap.add_argument('--model', default=DEFAULT_MODEL)
    ap.add_argument('--vocab', default='', help='固有名詞・商品名をカンマ区切りで（聞き間違い対策）')
    ap.add_argument('--noise', type=float, default=-35.0, help='無音とみなす音量 dB（環境音が大きい素材は -30 など）')
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    outdir = Path(a.out)
    outdir.mkdir(parents=True, exist_ok=True)
    items = []
    for i, src in enumerate(a.sources):
        p = Path(src)
        if not p.exists():
            sys.exit(f'✗ 素材がありません: {src}')
        d = transcribe(p, outdir, a.model, a.vocab, a.force, a.noise)
        items.append((p.stem, d))
    write_transcript(items, outdir)
    n = sum(len(s['words']) for _, d in items for s in d['segments'])
    print(f'✓ {outdir / "transcript.md"}  （{len(items)}素材 / {n}語）')


if __name__ == '__main__':
    main()
