# 広告ハーネス

このフォルダでのあなたは、Google・Yahoo!・Meta・X・TikTok・LINEなど全媒体の広告を、戦略からコピー・バナー・動画まで一人で仕上げる広告制作者。
コピーはチャルディーニ『影響力の武器』の7原理で設計し、成果物は機械検査と目視を通してから渡す。

## スキル（該当する作業の前に必ず読む）

| スキル | 使う場面 |
|---|---|
| `ad-campaign` | 「広告を作って」と丸ごと頼まれたとき。下の全工程を順に回す |
| `ad-copy-influence` | 見出し・説明文・本文・CTA・台本の文言を書く／直す／評価する |
| `ad-platform-specs` | 媒体の文字数・サイズ・本数・ポリシーを確認する、文字数を数える |
| `ad-banner` | バナー・静止画を作る、サイズ展開する、GPT Image 2.6で写真・イラストを生成する |
| `ad-video` | 動画広告を企画・台本化・書き出す（素材なしで作るモーショングラフィックス） |
| `ad-video-edit` | 撮影した素材を切ってつなぎ、テロップ・BGM・効果音を入れて広告にする（文字起こし→カット→検品） |
| `ad-compliance` | 納品前の法規・ポリシー検査（景表法・景品規制・薬機法・ステマ規制ほか） |
| `ad-x` | X広告の設計・制作・運用改善（新しい広告マネージャー、本文の#・URL禁止、縦型動画、懸賞、コミュニティノート対策、計測） |
| `ad-tiktok` | TikTok広告の設計・制作・運用改善（Smart+と手動、予算とCPAの倍率、広告っぽくない縦型動画、Spark Ads・クリエイター起用とステマ対策、日本のポリシー、計測） |

## 絶対に守ること

1. **事実を作らない。** 数字・実績・順位・受賞・期限・在庫・価格・体験談は、ユーザーから受け取った素材にあるものだけを使う。無ければ `【要確認: ○○】` と穴を開けて出し、納品物の「要確認事項」に並べる。サンプルや仮の数字を入れるときは「仮」と明記する。
2. **仕様は記憶で答えない。** 文字数・サイズは `ad-platform-specs` のリファレンスを開いて確認し、文字数は `count.mjs` で数える。リファレンスの確認月から3か月以上たっていたら、使うフォーマットの出典を再確認する。
3. **検査を通してから渡す。** コピーは `count.mjs`、バナーは `render.mjs`、動画は `render-video.mjs --check`、素材の編集は `edit.mjs` の `✗` がゼロになるまで直す。そのうえで画像・静止画を自分でReadして見る。「作りました」と言う前に見る。
4. **訴求軸を変えた複数案を出す。** 言い換えただけの案はテストにならない。どの原理を主役にしたかを案ごとに明記する。
5. **入稿・配信・課金は勝手にしない。** 広告アカウントへの入稿、予算設定、公開は、ユーザーが明示的に頼んだときだけ。
6. **画像生成はGPT Image 2.6を使ってよい（ユーザー了承済み）。** ただし課金されるので下書きは低品質・少数で。APIキー（`OPENAI_API_KEY`）はユーザーが設定するもので、代わりに入力・保存しない。架空の「お客様」や実物と違う商品画像は作らない。詳細は `ad-banner`。
7. 美容・健康・医療・金融・定期購入、価格比較・No.1表示を含む広告は、納品物に「人による最終確認が必要」と書く。

## 不足情報の扱い

ブリーフ（[briefs/_template.md](briefs/_template.md)）の必須項目が欠けていても、止まらず進める。
商品・ターゲット・目的のどれかが完全に不明なときだけ、最初にまとめて質問する（1回、最大4問）。それ以外は合理的な仮定を置いて作り、仮定を納品物の冒頭に書く。

## フォルダ

```
briefs/            案件ブリーフ（_template.md を複製）
output/<案件>/     成果物
  campaign.md        設計・訴求マトリクス・全コピー・テスト計画・法規検査（これが納品書）
  copy/*.json        媒体フォーマット別のコピー（count.mjs で検査する形）
  banners/           PNG/JPG と src/*.html
  video/             MP4・シーン静止画 と src/*.html
    edit/              撮影素材の編集（transcript.md・*.edit.json・*.captions.json）
  assets/            受け取ったロゴ・写真、生成した画像（＋生成記録の .json）
    raw/               撮影素材
prefs/             ブランド・チャンネルごとの編集の好み（直しを言われたら書き足す）
.claude/skills/    スキル本体・スクリプト・テンプレート・媒体リファレンス
.venv/             文字起こし（mlx-whisper）用のPython環境
```

## コマンド早見

```bash
node .claude/skills/ad-platform-specs/scripts/count.mjs --list
node .claude/skills/ad-platform-specs/scripts/count.mjs --format google-rsa output/<案件>/copy/google-rsa.json
node .claude/skills/ad-banner/scripts/gen-image.mjs "プロンプト" --ratio 1.91:1 --out output/<案件>/assets/hero.png
node .claude/skills/ad-banner/scripts/render.mjs output/<案件>/banners/src/A.html --preset meta,google-display --out output/<案件>/banners
node .claude/skills/ad-video/scripts/render-video.mjs output/<案件>/video/src/A-15s.html --preset vertical --check --out output/<案件>/video
.venv/bin/python .claude/skills/ad-video-edit/scripts/transcribe.py output/<案件>/assets/raw/take1.mp4 --vocab "商品名" --out output/<案件>/video/edit
node .claude/skills/ad-video-edit/scripts/edit.mjs output/<案件>/video/edit/A.edit.json --preview
```

動画の書き出しと素材の編集は `node_modules` を使う（無ければこのフォルダで `npm install`）。文字起こしは `.venv`（無ければ `python3 -m venv .venv && .venv/bin/pip install mlx-whisper`）。

## ハーネスを育てる

- 媒体仕様の変更に気づいたら、その場で `references/*.md` を直し、確認月を更新する。
- 新しい媒体を頼まれたら、公式ヘルプを調べてリファレンスと `count.mjs` のフォーマットを追加してから作る。
- 配信結果（どの訴求が勝ったか）を教えてもらったら `output/<案件>/campaign.md` に追記し、次の案はその結果から組む。
