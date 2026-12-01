---
name: ad-video-edit
description: 撮影した素材（人が話す動画、UGC風、インタビュー、商品デモ、長いYouTube本編）を広告用に編集するときに読む。Whisperで文字起こし→言い直し・フィラー・間を切る→日本語テロップ（文節で改行）→タイトル・ロゴ・BGM・効果音→音量-14LUFS→縦/正方形/横で書き出し→カット境界の画像で検品。Premiere用XMLも出せる。「動画編集」「カット編集」「テロップ入れ」「字幕」「素材を編集」「切り抜き」「撮った動画を広告に」「UGC」「リール用に編集」で起動。
---

# 撮影素材を広告に編集する

ゼロから動きを作るのは `ad-video`（HTMLのモーショングラフィックス）。**撮った素材を切ってつなぐのはこのスキル**。両方を組み合わせてよい（実写の後に `ad-video` で作ったエンドカードをつなぐ）。

仕組み: Claudeは映像を「見て」切るのではなく、**文字起こしを読んで切る**。語ごとの時刻があるので、どの文を残すかを決めればカット位置は機械的に決まる。映像はカット境界と各テロップの静止画で確かめる。

## 手順

### 0. 準備（初回だけ）
```bash
ls .venv/bin/python node_modules/kuromoji >/dev/null && echo OK   # 無ければ下を実行
python3 -m venv .venv && .venv/bin/pip install mlx-whisper && npm install
```
文字起こしモデル（whisper-large-v3-turbo、約1.6GB）は初回の実行時に自動で落ちる。Apple Silicon の Mac が前提。

### 1. 素材と好みを確認
- 素材は `output/<案件>/assets/raw/` に置いてもらう。**素材の音が悪い（環境音・遠いマイク）と、字幕もカットも精度が落ちる**。ひどい場合は先に伝える。
- `prefs/<ブランド>.json` があれば読む（前回までの直しの好み）。無ければ `prefs/_template.json` を複製して作る。
- 何を言わせる広告か（訴求軸・尺・媒体）を `ad-copy-influence` と `ad-video` の構成表で決めておく。

### 2. 文字起こし
```bash
.venv/bin/python .claude/skills/ad-video-edit/scripts/transcribe.py output/<案件>/assets/raw/*.mp4 --vocab "商品名,社名,人名" --out output/<案件>/video/edit
```
`transcript.md` を読む。各行は `[開始-終了] 文`（素材の時刻）。〔フィラー〕〔言い直しの合図〕〔聞き取り不確か〕は判断の目安で、決めるのはClaude。1素材数秒〜数十秒。2回目以降はキャッシュ。

### 3. カット表（edit.json）を書く
`templates/edit.example.json` を `output/<案件>/video/edit/<案名>.edit.json` に複製して書く。

- `ranges`: 残す文を、使う順に `{ "src", "start", "end" }`（transcript の時刻をそのまま写してよい。語の境界へは自動で寄る）。順番は入れ替えてよい（結論や一番強い一言を冒頭に持ってくる）。
- 捨てる: 言い直しの失敗側、フィラーだけの部分、「えー」で始まる文頭、広告の訴求に関係ない話。
- `tighten`（既定0.5秒）: 範囲内の間を自動で切る。切った所は拡大率が 1.0↔1.1 で交互になる。
- 横長素材を縦にするなら、まず `node .claude/skills/ad-video-edit/scripts/edit.mjs --frames <素材> --at 1,10,20` で画を見て、被写体の横位置を `cx`（0〜1）に。
- `texts`: 冒頭のフック（縦型は上に箱付きで）、`overlays`: ロゴ、`se`: 効果音、`bgm`: BGM。`ranges` の最後に `ad-video` のエンドカード（`"captions": false`）。
- 書式の全項目は下の「edit.json の項目」。

### 4. プレビューを書き出して検品
```bash
node .claude/skills/ad-video-edit/scripts/edit.mjs output/<案件>/video/edit/<案名>.edit.json --preview
```
- 初回は `<案名>.captions.json`（テロップ案）ができる。**全行を読んで**誤字・固有名詞・数字・改行を直す。誤字は edit.json の `captions.replace` に入れる（作り直しても残る）。
- `✗` は直す。`⚠` は理由を確かめて直すか、残す理由を納品書に書く。
- `_cuts.png`（カット前後）と `_frames.png`（冒頭0.5秒と各テロップ）を **Readで開いて** [references/edit-rules.md](references/edit-rules.md) の検品表を当てる。
- 直して再実行、を最大3周。3周で直らないものはユーザーに報告する。

### 5. 本書き出し
```bash
node .claude/skills/ad-video-edit/scripts/edit.mjs output/<案件>/video/edit/<案名>.edit.json --format vertical,square,landscape
```
- `--format` を付けると比率ごとにテロップ案（`<案名>.<比率>.captions.json`）を作るので、それぞれ読んで直す。
- 人がPremiereで仕上げるなら `--xml`（カットと拡大率のXML＋テロップのSRT。テロップの見た目・BGM・効果音・ロゴは入らない。**Premiereでの読み込みは未確認**なので、初回は読み込めたかをユーザーに聞く）。

### 6. 直しを好みとして残す
ユーザーの直し（「もっと間を詰めて」「テロップ大きく」など）は、edit-rules.md の対応表で設定に直して `prefs/<ブランド>.json` に書く。数値にできない好みは `_notes` に1行。次の動画は最初からそれで作る。

### 7. 法規
実写の発言はそのまま広告表示になる。**話者が言った数字・効果・体験談**も、ブリーフの事実と照合し `ad-compliance` を通す。社員・モデルが「利用者」のように話す場合はステマ・優良誤認に注意。体験談は実在の利用者の本人の言葉だけ。

## edit.json の項目

| 項目 | 既定 | 意味 |
|---|---|---|
| `format` | `vertical` | `vertical` 1080×1920 / `square` / `portrait` 1080×1350 / `landscape` 1920×1080 / `{"w":..,"h":..}` |
| `sources` | — | `{"A": "素材のパス"}`（edit.json からの相対） |
| `ranges[]` | — | `src` `start` `end`（素材の時刻）。任意: `cx` `cy`（切り出し位置0〜1）、`zoom`（1.1など）、`reframe`、`fy`、`captions:false`、`snap:false`（語に寄せない。B-roll用）、`tighten`、`pad`、`beat`（メモ） |
| `reframe` | `crop` | `crop` / `blur` / `fit` |
| `pad` | `[0.06, 0.1]` | 語の前・後に残す秒 |
| `tighten` | `0.5` | この秒数以上の間を切る。`0` で切らない |
| `zoom` | `{"auto":"alternate","amount":1.1}` | ジャンプカットの拡大。`"auto":"none"` で無し |
| `captions` | — | `style`（`bold`/`box`/`minimal`）、`max_chars`、`lines`、`color` `accent` `outline` `box`、`y`、`replace`、`emphasize_numbers`、`pop`、`font`、`fontsdir`、`enabled` |
| `texts[]` | — | `text` `start` `end`（出力の秒。負数は末尾から。`{"src":"A","t":12.3}` で素材の時刻）、`at`（top/middle/bottom）、`bg`（箱の色）、`color` `size` `y` |
| `overlays[]` | — | `image` `x` `y`（`"6%"`）`w`（短辺に対する割合）`align`（right/center）`valign`（bottom）`start` `end` |
| `se[]` | — | `file` `at`（出力の秒 or `{"src","t"}`）`gain_db`（-8） |
| `bgm` | なし | `file` `gain_db`（-18）`duck`（true）`fade_out` |
| `audio` | — | `loudness`（-14）`true_peak`（-1）`denoise`（false）`highpass`（80） |
| `out` | `..` | 書き出し先（edit.json からの相対） |
| `prefs` | なし | `prefs/<ブランド>.json` へのパス |

テロップ文の `{ }` は強調色、`\n` は改行。

## 成果物

```
output/<案件>/video/
  <案名>_1080x1920.mp4 ほか    本書き出し（H.264 + AAC 48kHz、-14 LUFS）
  <案名>_<WxH>_cuts.png         カット前後の静止画（検品用）
  <案名>_<WxH>_frames.png       冒頭0.5秒と各テロップの静止画
  <案名>_<WxH>.xml / .srt       --xml のとき
  edit/
    transcript.md, *.words.json 文字起こし
    <案名>.edit.json            カット表
    <案名>[.<比率>].captions.json  テロップ（素材の時刻）
    .work/                      中間ファイル（消してよい）
```

納品書（`campaign.md`）には、使った素材、残した発言（引用）、捨てた理由が要る発言、話者の発言に含まれる数字・効能の照合結果、音量の測定値、音源のライセンス、を書く。

## できないこと・弱いこと

- 音は聞けない。音の確認は測定値まで。仕上がりの耳での確認はユーザーに頼む。
- 固有名詞・専門用語は聞き間違える。`--vocab` と `replace` で潰し、最後は目で確認。
- 話者が2人以上の素材で、誰が話しているかは区別しない（話者分離なし）。カメラの切り替えは `ranges` で素材を替えて手で組む。
- 被写体の自動追尾はしない（`cx` は固定）。動き回る密着型の素材は `blur` か `fit` にする。
- 効果音・BGMのファイルは付属しない。ユーザーが規約を確かめて保存したものだけを使う。
