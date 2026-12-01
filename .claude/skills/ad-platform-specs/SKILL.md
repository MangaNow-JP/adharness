---
name: ad-platform-specs
description: 広告の入稿仕様（文字数・本数・画像/動画のサイズ・比率・容量・セーフゾーン）と媒体ポリシーを確認するとき、広告文の文字数を数えるときに読む。Google（検索/P-MAX/デマンドジェネレーション/ディスプレイ/YouTube）、Yahoo!（LINEヤフー広告）、Meta（Facebook/Instagram）、X、TikTok、LINE、Pinterest、LinkedIn。「文字数」「入稿規定」「サイズ」「何本」「審査」で起動。
---

# 媒体仕様と文字数チェック

仕様は記憶で答えない。必ず該当のリファレンスを開いて数値を見る。

| 媒体 | ファイル |
|---|---|
| Google 検索 / P-MAX / デマンドジェネレーション / ディスプレイ / YouTube | [references/google.md](references/google.md) |
| Yahoo!（LINEヤフー広告）検索 / ディスプレイ | [references/yahoo.md](references/yahoo.md) |
| Meta / X / TikTok / LINE / Pinterest / LinkedIn | [references/sns.md](references/sns.md) |

## 鮮度の扱い

リファレンスは**2026年11月**に各社公式ヘルプで確認した値。媒体仕様は年に何度も変わる。

- 「未確認」と書かれた項目は、使う前に出典URLを開いて確かめる。確かめられなければ納品物の「要確認事項」に書く。
- 今日の日付が確認月から3か月以上先なら、その案件で使うフォーマットだけ出典を再確認し、変わっていたらリファレンスを書き換えて確認月を更新する。
- リファレンスに無い媒体・フォーマット（Amazon、SmartNews、Microsoft広告など）を頼まれたら、公式ヘルプを調べ、同じ書式で `references/` に追加してから作る。

## 文字数は必ずスクリプトで数える

日本語の文字数は目視で間違える。特にGoogle・Yahoo!検索・X・TikTokは**全角=2**で数える。Xは公式の数え方（絵文字2、URLは23）で数え、`--format x` は本文の#・URLも ✗ にする（広告にしない投稿は `x-organic`）。

```bash
node .claude/skills/ad-platform-specs/scripts/count.mjs --list                      # フォーマット一覧とキー
node .claude/skills/ad-platform-specs/scripts/count.mjs --format google-rsa copy.json
node .claude/skills/ad-platform-specs/scripts/count.mjs --width 30 "見出し案をその場で数える"
node .claude/skills/ad-platform-specs/scripts/count.mjs --x 280 "Xのポストをその場で数える"
```

`copy.json` はフォーマットのキーに配列を入れる。`_` で始まるキーはメモとして無視される。

```json
{ "_angle": "A 社会的証明", "headlines": ["…", "…", "…"], "descriptions": ["…", "…"], "paths": ["seikyu", "muryo"] }
```

出力の読み方:
- `✗` 規定違反（文字数超過、本数不足、記号の連続、機種依存文字、`【要確認】`の残り）。**1件でもあれば納品しない。**
- `⚠` 推奨値超え、または最上級・効能表現の検知。機械的な一致なので、根拠があるか・業種的に問題ないかを読んで判断し、残すなら理由を納品物に書く。

## 媒体ごとの考え方（早見）

| 媒体 | 相手の状態 | コピーの重心 | クリエイティブ |
|---|---|---|---|
| Google / Yahoo! 検索 | 自分で探している | 検索語の言い換え＋違い＋証拠 | テキスト中心。見出しは役割を散らす |
| P-MAX / デマンドジェネレーション | 面により様々 | 単独で意味が通る短文を多数 | 画像3比率＋動画。どの組み合わせでも成立させる |
| ディスプレイ（GDN/YDA） | 別のことをしている | 1メッセージ＋CTA | バナー。小サイズで読めること |
| YouTube | 見たい動画の前 | 5秒以内にブランドと得 | ABCD。16:9、ショートは9:16 |
| Meta フィード | 流し見 | 1行目のフック | 4:5。写真・人物・UGC |
| Meta ストーリーズ/リール | 没入して連続視聴 | 冒頭1〜3秒 | 9:16、音あり＋字幕、セーフゾーン厳守 |
| TikTok | おすすめを音ありで次々に見る | 広告っぽくない冒頭3秒。本文は全角50字の補足（絵文字・#・@・リンク不可） | 9:16、人が話す・作り込まない、商用音楽ライブラリの音。設計と運用は `ad-tiktok` |
| X | 話題を追い、会話している | 1ポスト1メッセージ、会話の声。本文に#・URLは不可 | 1:1・4:5、6〜15秒の動画。設計と運用は `ad-x` |
| LINE | 生活の合間 | 短いタイトル20字 | 画像は文字少なめ、身近なトーン |
| Pinterest | 探して保存する | 役立つ・美しい | 2:3、縦長 |
| LinkedIn | 仕事モード | 職種への呼びかけ＋数字 | 1.91:1か4:5、落ち着いたトーン |
