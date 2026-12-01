# X広告の根拠と出典（2026-11-15 確認）

種類: **公式**＝X社のヘルプ・製品ページ・ブログ／**公**＝官公庁／**実務**＝代理店・調査会社のデータや運用経験／**報道**＝報道・講演の記事／**意見**＝根拠を示していない記事。
help.x.com・business.x.com・blog.x.com はプログラムからの取得が403になる。**確かめるときは内蔵ブラウザかChromeで開く。** help.x.com のほぼ全ページの更新日が 2026-09-28 になっているのはサイト移行のためで、内容が見直された印ではない。

## 規則（守らないと止まる・落ちる）

| 内容 | 種類 | 出典 |
|---|---|---|
| 広告本文にハッシュタグとURLを入れてはいけない。絵文字は日本・韓国だけに配信する広告を除き1個まで。記号・スペースの多用、誤字も不可 | 公式 | https://help.x.com/en/business-and-advertising/quality-policy ・ /ja/ 版 |
| 2025-06-27 から、ハッシュタグを含む広告を順次配信停止。ブランド絵文字・ブランドいいねは広告で使えなくなった | 報道（X公式アカウントの告知） | https://www.watch.impress.co.jp/docs/news/2026579.html |
| 判定は「#」の後に文字が続くか。数字だけでも止まる。画像内は対象外。PRは平文で | 実務（2025-07-02） | https://www.comnico.jp/we-love-social/xhash-ad |
| 文字数の数え方（日本語・絵文字2、URLは23） | 公式 | https://docs.x.com/resources/fundamentals/counting-characters ・ https://github.com/twitter/twitter-text/blob/master/config/v3.json |
| 懸賞のルール（複数アカウント応募は無効と明記、連投を促さない、@主催者を含める） | 公式 | https://help.x.com/ja/rules-and-policies/twitter-contest-rules |
| 有償タイアップ投稿は「Paid Partnership」表示。健康・サプリ・ダイエット・酒類・医薬品はタイアップ投稿自体が禁止 | 公式 | https://help.x.com/en/rules-and-policies/paid-partnerships-policy |
| 業種ポリシー（ヘルスケア・金融・ギャンブル・酒類・政治）の日本の扱い | 公式 | https://help.x.com/en/business-and-advertising/ads-policies から各ページ。内容は `sns.md` のX節 |
| 景品規制の上限、SNS懸賞のQ&A（Q18〜Q20、Q88） | 公 | https://www.caa.go.jp/policies/policy/representation/fair_labeling/premium_regulation/ ・ https://www.caa.go.jp/policies/policy/representation/fair_labeling/faq/premium/lotteries |
| ステマ規制の明瞭な表示・不明瞭な表示 | 公 | https://www.caa.go.jp/policies/policy/representation/fair_labeling/stealth_marketing/ |

## 公式の推奨と数字

| 内容 | 出典 |
|---|---|
| 成績の良い広告は50〜100文字。1メッセージ、出口1つ、@は避ける、見出しに明確なCTA | https://business.x.com/en/advertising/creative-best-practices |
| 97%がビジュアルに注目、80%がモバイル。3〜5種類の広告フォーマットでブランドリフト。動画は15秒未満、冒頭に動き、字幕、3秒以内にブランド | 同上 |
| 素材は常に3〜5本。6〜15秒・字幕・ブランドを目立たせた動画が最も成績が良い | https://help.x.com/en/business-and-advertising/campaigns-101 |
| 広告グループ内で成績の良い素材を自動で優先 | https://help.x.com/en/business-and-advertising/x-ads-manager |
| 動画付きポストは画像付きよりリポストされる可能性が6倍。動画再生＝50%表示で10秒か95% | https://help.x.com/en/business-and-advertising/create-a-video-views-campaign |
| 縦型動画広告: メディアビューアー、9:16・15秒、音声オン標準、CTAは1秒後、UIは2秒で消える、3秒時点に最重要の絵、目的は動画再生・配置はメディアビューアーのみ。統計（総利用時間の約20%、毎日1億人以上）は2023年の社内データ | https://business.x.com/en/products/vertical-video-ads |
| 4:5・2:3に対応（2026-03-03） | https://blog.x.com/en/business/x-expands-aspect-ratio-support-for-ad-creatives-replacement |
| 広告スコア＝入札×品質スコア。品質＝Resonance（反応）・Relevance（関連性）・Recency（新しさ）。セカンドプライス、最低入札$0.01 | https://help.x.com/en/business-and-advertising/bidding-and-auctions-faqs |
| 最初の反応にだけ課金し、その後のオーガニックな反応は無料。リーチはCPMのみ | https://help.x.com/en/business-and-advertising/x-ads-glossary |
| キーワード25個以上推奨。興味関心82カテゴリ、フォロワー類似は約30アカウント推奨 | https://help.x.com/en/business-and-advertising/keyword-targeting ・ /interest-and-follower-targeting |
| 最適化ターゲティングは初期オン・オン推奨（性別・地域・言語・除外は守られる） | https://help.x.com/en/business-and-advertising/optimized-targeting |
| カスタムオーディエンスは一致100人から、照合に最大48時間。反応者の再配信期間（広告反応90日など） | https://help.x.com/en/business-and-advertising/lists ・ /post-engager-targeting |
| 計測: Pixel推奨、重複は conversion_id、twclid、アトリビューション初期値 反応後30日・表示後1日 | https://help.x.com/en/business-and-advertising/conversion-tracking-for-websites ・ /create-website-conversions-campaign |
| 広告にもコミュニティノートが付く。ノートを読んだ人は同意が平均30%下がる（2023-08-29） | https://blog.x.com/en/company/supporting-peoples-right-to-accurate-and-safe-political-discourse-on-x |
| 返信の制御は広告でも使える。非表示も可。除外キーワード4,000・除外アカウント2,000、隣は上下1投稿 | https://help.x.com/en/business-and-advertising/brand-safety/products-that-protect |
| プロモ専用ポストはターゲットにだけ表示、ただしメンション相手に通知 | https://help.x.com/en/business-and-advertising/what-are-promoted-ads |
| X Ads MCP（74ツール、キャンペーンは一時停止状態で作成） | https://docs.x.com/x-ads-api/mcp |
| 動画は冒頭にロゴ・商品、音声オフでも伝わる、原則15秒以内（GroupM 2018年調査の和訳。古い） | https://marketing.x.com/ja/insights/twitter-video-creative-best-practice-tvcm |
| 「#拡散の科学」: 1,300リツイートが「世の中ごと」の入口（全リツイートの0.1%）、リツイートの動機16個を6つの型に整理、日本で最も拡散しやすいカテゴリは「クラフト」（2023-04） | https://marketing.x.com/ja/insights/kakusan |

## 実務・報道

| 内容 | 種類・日付 | 出典 |
|---|---|---|
| 日本はMAU 6,800万・DAU 4,000万、米国に次ぐ市場。滞在時間の55%が動画、その21%が縦型 | 報道（X Japan代表の講演）2025-07 | https://webtan.impress.co.jp/n/2025/07/10/49596 |
| 新広告マネージャー: 予算は広告グループ単位、入札は自動と上限（目標は順次）、映画とTV・会話トピック・イベント廃止、リード獲得広告（2026-08） | 実務 2026-11-09 | https://www.kwm.co.jp/blog/examples-and-updates-for-x-ads/ |
| 同: キーワード20〜30個から、フォロワー類似10〜20アカウント（競合＋周辺）、予算は1広告グループに集中、最適化ターゲティングは主要ターゲティングの後でオン、カスタムオーディエンスは数千〜数万件、向く・向かない商材 | 実務 2026-11-09 | 同上 |
| 同: 刷新前後の事例 ToCエンタメ CPC 30→20円・CVR 0.60→0.70%・CPA 4,900→2,800円／店舗型 CPC 100→30円・CVR 0.40→0.10%・CPA 24,000→29,000円（2社のみ。相場ではない） | 実務 2026-11-09 | 同上 |
| 新広告マネージャーへの移行（2026-03-27、旧画面に入れない、旧キャンペーンは停止・作り直し）、DPA停止 | 実務 2026 | https://anagrams.jp/blog/twitter-ads-manager/ ・ https://anagrams.jp/blog/update-summary-2026-03/ |
| キーワードは口語で、X検索で確かめる。除外は類義語に広がらない | 実務 | https://anagrams.jp/blog/twitter-all-of-keyword-targeting/ |
| 二次拡散は課金されないが、管理画面の数値は合算。「課金対象結果」列で見る | 実務 2026更新 | https://anagrams.jp/blog/what-happens-to-retweet-of-twitter-ads/ |
| 140字すべては読まれない。結論と対象者を一目で | 実務 | https://anagrams.jp/blog/how-to-write-compelling-posts-for-x-ads/ |
| 第三者ポストの広告利用（許諾、両者の認証、明示、元ポスト削除で停止） | 実務 | https://anagrams.jp/blog/third-party-ads-of-x/ |
| リプ欄の対応（削除不可・非表示可・返信制限は作成時のみ） | 実務 | https://anagrams.jp/blog/how-to-respond-to-malicious-replies-in-x-ads/ |
| フォロワー類似の旧データ（1アカウント10万以下、1,000〜3万規模が良い、合計10万以上、CVは重複計上） | 実務 2020（旧仕様） | https://www.kwm.co.jp/blog/twitter-followers-targeting/ |
| 2025年の企業投稿の勝ち型（大喜利、UIの逆手、中の人、ミーム、保存されるまとめ） | 実務・意見 2025-12 | https://www.comnico.jp/we-love-social/best-x-posted-case-2025 |
| インスタントウィンの仕組みと申請（リプライ型は2週間〜1か月）、X利用者の60%が参加希望（各600名調査） | 実務 2026-10 | https://www.comnico.jp/we-love-social/instantwin_campaign |
| 企業11社のオーガニック投稿がフォロワーに届く率 平均7.94% | 実務（ホットリンク）2026-04 | https://www.commercepick.com/archives/90402 |
| 推し活層のXの利用目的「推しの最新情報チェック」85.7% | 実務 2025-04 | https://webtan.impress.co.jp/n/2025/04/08/48939 |
| 記者のタイムラインの広告100件中42件が情報商材・アダルト系（標本は小さい） | 報道 2024-12 | https://www.itmedia.co.jp/news/spv/2412/02/news163_2.html |
| JARO 2025年度: 苦情12,589件、ネット広告7,664件、電子書籍等1,171件（うち性的表現909件） | 報道 2026-07 | https://www.itmedia.co.jp/news/article/2607/24/1260724076/ |
| 日本のゲーム広告に「実際のゲームと違う」とノートが付いた例 | 報道 2023-07 | https://www.gamespark.jp/article/2023/07/18/132155.html |
| unoの事例（撮影なしの「仕事あるある」短尺シリーズ、対象商品が前年比116%） | 報道（PR記事）2025-12 | https://www.advertimes.com/?p=528038 |
| プロモアカウント（フォロワー獲得）の終了 | 報道 2023-08 | https://www.axios.com/2023/08/15/x-twitter-shuts-100m-promoted-accounts-ad-biz |

## 食い違い・根拠が弱いもの（使うときは断定しない）

- **ハッシュタグ・URL**: 品質ポリシーは禁止。一方、英語版の仕様ページは「リンクを入れると23文字使う」と本文リンク前提の記述を残している。→ 禁止を正とする（2025年に実際に配信停止が始まっている）。
- **日本語版ヘルプが古い**: 仕様ページに4:5・2:3・縦型動画が無い。スポットライトの説明文は英語版30字・日本語版70字。プレロールの推奨比率は英語版1:1・日本語版16:9。
- **目的・入札・ターゲティング**: 公式ヘルプには「目標CPA」「会話ターゲティング」が残り、実務記事（2026年3月以降の画面）では廃止・未提供。→ **管理画面で確かめる。** 興味関心ターゲティングも、廃止とする記事と使える前提の記事がある。
- **最適化ターゲティング**: 公式は常にオン、実務は後からオン。
- **フォロワー類似の数**: 公式約30、実務10〜20。
- **フォロワー獲得目的**: 管理画面からは消えたが、Ads APIには FOLLOWERS（フォロー課金）が残る。
- **有料パートナーシップのラベル**: 義務とする記事と任意とする記事がある。公式のタイアップポリシーはオーガニックの有償投稿に表示を求める。
- **リード獲得広告**: 使えるとする記事（KWM）と、通常の画面からは作れないとする記事（アナグラム、2026-09）。
- **キーワードの上限**: 公式ページ内で 500 と 750 の条件が逆に書かれている。
- **「50〜100文字」**: 英語の文字数。日本語の換算値は無い。
- **「改行が多いほど反応が多い」**: オーガニック投稿の外部分析で、広告では未検証。
- **根拠を開示していない数値（使わない）**: 「広告っぽくないとCTRが大幅に上がる」「数字や【無料】でCTR2.3倍」「漫画でCTR2.8倍」「CTR0.3%で差し替え」、費用相場（CPC 24〜200円、CPM 400〜650円、CPF 100〜400円など）。
- **見つからなかったもの**: 広告にノートが付いた後の配信・課金の扱い、学習期間の日数、推奨の最低予算、素材の入れ替え頻度、配信時間帯の効果、懸賞アカウントの比率と懸賞後のフォロー解除率、漫画広告のX固有の効果、広告でのAI生成表示の義務。

## 再確認するURL（3か月ごと、または案件の前）

1. https://help.x.com/en/business-and-advertising/creative-ad-specifications
2. https://help.x.com/en/business-and-advertising/quality-policy
3. https://business.x.com/en/advertising/creative-best-practices
4. https://business.x.com/en/products/vertical-video-ads
5. https://help.x.com/en/business-and-advertising/bidding-and-auctions-faqs
6. https://help.x.com/en/business-and-advertising/ads-policies
7. https://help.x.com/en/business-and-advertising/brand-safety/products-that-protect
8. https://blog.x.com/en/business （新機能の告知）
9. https://www.kwm.co.jp/blog/examples-and-updates-for-x-ads/ ・ https://anagrams.jp/blog/ （新画面の実際）
10. https://www.caa.go.jp/policies/policy/representation/fair_labeling/faq/premium/lotteries （懸賞）
