# TikTok広告の根拠と出典（2026-11-15 確認）

種類: **公式**＝TikTok社のヘルプ・ブログ・ニュースルーム・API文書／**公**＝官公庁／**実務**＝代理店・調査会社のデータや運用経験／**報道**＝報道記事／**意見**＝根拠を示していない記事。
確認: **開**＝本文を開いて確かめた、**ス**＝検索結果の抜粋だけ（SKILL.md では使わないか、出典の弱さを書いている）。
ヘルプのURLは `https://ads.tiktok.com/help/article/<名前>`。`?lang=ja` で日本語版が開く。プログラムからの取得で中身が出ないページ（API文書など）は、内蔵ブラウザかChromeで開く。

## 規則（守らないと止まる・落ちる）

| 内容 | 種類 | 確認 | 出典（更新） |
|---|---|---|---|
| Sparkでない広告の本文はリンク・@・#不可。表示名は1行に全角10字・ほか20字 | 公式 | 開 | `tiktok-auction-in-feed-ads`（2026-06） |
| 本文は100字・絵文字不可（API）。全角は2で数え、全角50字・ほか100字を超えると「もっと見る」。{ } 不可（予約型インフィード）。表示名はAPIで全角1〜20字 | 公式 | 開 | API `create-ads` v1.3 ・ ヘルプの予約型インフィード仕様（2025-07） |
| 2026年1月から新しいキャンペーンはTikTokアカウント連携が必須。対象外: ブランデッドミッション、Sales-TikTok Shop、Smart Creativeオン、カタログの手動キャンペーン、Pangle/Global App Bundleのみ | 公式 | 開 | `about-changes-coming-to-custom-identity`（2026-03） |
| 誤解を招く表現: 絶対表現（例「TikTokでNo.1の曲」）、ビフォーアフター、偽のボタン、LPと価格の不一致。AI生成・大きく加工した素材はAIGCラベルか注記が必須 | 公式 | 開 | `tiktok-ads-policy-misleading-and-false-content`（2026-11） |
| 「AI生成コンテンツを含む」トグルはSparkでない広告のみ。提出後は固定、複製でリセット | 公式 | 開 | `add-disclaimers-to-ads`（2025-09） |
| 審査落ちの主な理由: 誇大表現、記号崩し（S@le）、無音・不鮮明な音声、LPとの価格不一致、LPに連絡先・プライバシーポリシー・返品ポリシーが無い、TikTokの名前・ロゴの無断使用、性的・衝撃的な表現 | 公式 | 開 | `common-reasons-ads-fail-review?lang=ja`（2025-07） |
| 審査は約24時間。クリエイティブ・地域の変更で再審査。LPは広告と言語・地域が一致すること | 公式 | 開 | `ad-review-faq`（2025-02） |
| 医療・健康の日本の扱い（処方薬・医療機器・薬局不可、一般用医薬品は承認の証明、医療機関18歳以上、「医療関連の製品・サービス」不可でサプリが例示） | 公式 | 開 | 医療・健康ポリシーの日本の表（2026-09） |
| 体重管理: 18歳以上、「商品だけで痩せる」不可、外見で幸福・成功が決まる主張は不可。減量サプリを許可する市場に日本は無い | 公式 | 開 | `tiktok-ads-policy-weight-management?lang=ja`（2026-09） |
| 酒類（日本）: 20歳以上、酒類広告審査委員会の基準 | 公式 | 開 | 酒類ポリシー（2026-09） |
| 金融（日本）: 免許・18歳以上、投資・暗号資産は20歳以上、暗号資産は金融庁登録と担当営業。海外金融機関・P2P・ファクタリング・給与前払い・クレカ現金化・マイニング・金/先物は不可 | 公式 | 開 | 金融サービスポリシー（2026-09） |
| 海外不動産の仲介は日本で不可 | 公式 | 開 | その他製品ポリシー（2026-10） |
| ブランドコンテンツの日本の要件（宗教、18禁作品の予告は不可） | 公式 | 開 | ブランドコンテンツの市場別ルール（2025-11） |
| 商用コンテンツの公開設定（「有償パートナーシップ」等のラベル）。TikTok One外の案件は動画ごとに手動 | 公式 | 開 | 商用コンテンツの開示（2025-09） |
| 2026年のポリシー変更（体重管理5月、酒類6〜8月、金融6〜7月、減量・増量7月ほか） | 公式 | 開 | `tiktok-ad-policy-change-log-2026`（2026-10） |
| ステマ: 動画は画面上に常に表示するなど全体を通して（Q15）、リプライ欄だけは不十分（Q14）、インフルエンサー投稿を「お客様の声」に転用しない（Q16）、「Z社から依頼を受けて投稿」（Q19） | 公 | 開 | https://www.caa.go.jp/policies/policy/representation/fair_labeling/faq/stealth_marketing/ |
| 健康食品は「栄養補助食品」と明示、身体のコンプレックス表現は不可、情報商材・在宅ワーク商法は不可、5秒未満・静止画が半分超の動画は落ちやすい、オーガニック投稿のBGMは商用音楽ライブラリに差し替え | 実務（キーワードマーケティング、2025-01-06） | 開 | https://www.kwm.co.jp/blog/tiktok-ads-policy/ |

## 公式の推奨と数字

| 内容 | 確認 | 出典（更新） |
|---|---|---|
| 訴求点は最初の3秒、つかみは最初の6秒。テキストは1秒10〜20字（日本語版。英語版は5〜10語）。9:16・720p以上、サウンド。広告セットに3〜5本、キャンペーンに広告セット3〜5。成果の減少・新規ユーザーの減少で差し替え | 開 | `creative-best-practices?lang=ja`（2025-06） |
| 予算: 深いCVはCPAの10倍（下限200ドル相当）、インストール20倍（200ドル）、浅いCV・その他50倍（100ドル）。日単位予算、変更後は最低2日、学習後の変更は以前の予算の50%以内 | 開 | `budget-best-practices?lang=ja`（2026-08） |
| 最低予算: キャンペーン日50ドル、広告セット日20ドル。増額は学習中40%・学習後30%まで、2日に1回まで。予算の種類は後から変えられない | 開 | `budget`（2026-07） |
| 最大配信は過去7日の平均CPAの10倍の日予算、目標単価は入札額の10倍以上 | 開 | `best-practices-for-bidding-strategies`（2026-08） |
| 入札名「Maximum Results」「Target cost per result」 | 開 | `bidding-strategies`（2026-09） |
| 広告セットに3〜5本、アカウントで広告セット3〜5、広く始める、新規は最大配信、キャンペーン予算でなく広告セットの日予算 | 開 | `auction-ads-best-practices?lang=ja`（2026-08） |
| CPAが急騰したら止めずにハイブリッド入札で目標単価へ（Shop目的は非対応） | 開 | 英語ヘルプ（2026-08） |
| 学習期間: 約25件の成果か7日で変動が落ち着く／避ける操作は一時停止・学習が再発生する編集 | 開 | `learning-phase?lang=ja`（2026-06） |
| 学習期間: 「50件が最も重要な指標」（FAQ、2025-02）、「7日で50件に届くよう」（配信のトラブル対応、2026-08） | 開 | `learning-phase-faq` ・ `troubleshooting-auction-ad-delivery-solutions` |
| Smart+ Web: 予算は過去CPAの10倍以上、目標CPAなら約30倍（最低10倍）、素材6本以上、最初の7日は大きく編集しない、入札は2日ごとに±15%、日予算の90%以上消化時だけ+30% | 開 | `best-practices-for-smart-plus-web-campaigns`（2025-04） |
| Smart+の刷新: 手動とSmart+を1つのフローに（全自動・一部自動・手動）、トラフィック・売上・リード・アプリ、最大50アセットグループ。「まだ使えない場合あり」 | 開 | `about-updates-to-smart-plus`（2026-10）・ニュースルーム（2025-10-07） |
| Smart+のターゲティングは既定で自動。地域・最低年齢・言語・除外を指定でき、カスタムへの切り替えは配信が絞られると警告 | 開 | `about-targeting-for-your-upgraded-smart-experience`（2026-07） |
| ターゲティングの種類（興味・購買意向・行動・直近7日のハッシュタグ・カスタム・類似）。カスタムは一致1,000人から | 開 | `ad-targeting`（2026-10） |
| 類似オーディエンスの元データは100人以上 | ス | ヘルプの抜粋 |
| 自動検索配置（旧 検索広告トグル）は既定オン、日本はTikTok Lite（日本・韓国）の検索フィードにも | 開 | `about-search-ads-toggle`（2026-09） |
| 検索広告キャンペーンの提供状況: 日本はトラフィックのみ | 開 | `search-ads-campaign-availability`（2026-04） |
| 検索広告のキーワード: 必須、広告セットに最大1,000、部分・フレーズ・完全一致 | 開 | `search-ads-keywords?lang=ja`（2025-07） |
| 検索広告の動画: 最初のフレームにテキスト・ビジュアル・価値の3つのフック、キーワードとの一致が品質を決める | 開 | `search-ads-creative?lang=ja`（2026-01） |
| TikTok Lite（日本・韓国）は対象キャンペーンに自動で含まれ、配置を選べず、成果は分けて出ない | 開 | `about-tiktok-lite-japan-and-korea`（2025-11） |
| TikTok Liteを日本のブランドオークション広告の配信面にデフォルトで追加（2025年7月）。Lite利用者は30代以上が多い | 開 | https://ads.tiktok.com/business/ja/blog/tiktoklite-brand-auction （2025-07-17） |
| Spark Ads: 自社・許諾を得たクリエイターの投稿、キャプションは許諾後に編集不可、非公開動画は使うと公開、再生などは元投稿に帰属、キャプションは最大4行表示 | 開 | `spark-ads` ・ `spark-ads-creation-guide`（2026-06） |
| Spark Adsの許諾期間 7・30・60・365日／APIでは180日も | ス | ヘルプ（2025-07）・API文書 |
| カルーセル: 2〜35枚アップロード・2〜20枚表示、1200×628・640×640・720×1280、JPG/PNG、100KB以下推奨、音楽必須 | 開 | `specifications-for-carousel-ads`（2026-09） |
| TopView: 5〜60秒（9〜15秒推奨）、2,500kbps以上、本文100字まで、音声必須、事前承認 | 開 | `/resources/help/article/tiktok-reservation-topview`（2026-10） |
| 動画の仕様（9:16は540×960以上、16:9、1:1は640以上、mp4/mov/mpeg/3gp/avi、500MB以下、516kbps以上、10分まで）。セーフゾーンは数値でなくテンプレートを配布、本文や追加機能で狭まる | 開 | `video-ads-specifications`（2026-06） |
| CTAは固定22種・ダイナミック10種 | 開 | `ad-set-up`（2026-06） |
| 広告の注記は90字まで、リンク付き注記は3つ・タイトル合計40字 | 開 | `about-ad-disclaimers-in-tiktok-ads-manager`（2025-09） |
| Symphonyのアバター動画には書き出した全動画にAI生成ラベル | 開 | `how-to-create-avatar-videos-with-symphony-creative-studio`（2026-10） |
| Pangleは「TikTok Ad Network」に改名 | 開 | `specifications-for-pangle-ad-assets`（2026-09） |
| 中小企業向けガイド: 多くの広告は21〜34秒、冒頭3秒にフック、1080×1920以上、2〜4週ごとに更新 | 開 | https://ads.tiktok.com/business/en/guides/video-advertising-guide （日付なし） |
| テストガイド: 1回に1変数、オーディエンス固定、冒頭3秒が重要、高成果広告の21%がトレンドや音楽を使用 | 開 | https://ads.tiktok.com/business/ja/guides/ad-testing-guide （日付なし） |
| 計測: ピクセルとイベントAPIで同じevent_id、5分以内は統合・48時間以内は重複排除 | 開 | `/resources/help/article/event-deduplication`（2025-05） |
| ttclidはクリックの計測期間と同じ長さ有効 | 開 | `tiktok-click-id`（2025-09） |
| アトリビューション: クリック1/7/14/28日、ビュー なし/1/7日、公開後は変更不可 | 開 | `attribution-settings-at-the-ad-group-level`（2025-11） |
| 初期値はクリック7日・ビュー1日（ピクセル・イベントAPI） | 開 | 2022年の公式ブログ（現行の初期値は未確認） |
| エンゲージドビュー: 6秒以上（短い動画は最後まで）視聴後の成果 | 開 | `about-engaged-view-through-attribution`（2026-11） |
| コメントは広告グループ単位でオフにできる、ブロックワードは500語まで | ス | ヘルプの抜粋 |
| 商用音楽ライブラリは広告に使える、一般ライブラリは商用不可 | ス | 公式ブログの抜粋 |

## 日本の利用者・市場（公式・報道）

| 内容 | 種類 | 確認 | 出典 |
|---|---|---|---|
| MAU 4,200万超（TikTok＋Lite、重複除外）、国内広告主48万超 | 公式 | 開 | https://newsroom.tiktok.com/tiktok-mau-4200?lang=ja-JP （2025-11-27） |
| MAU約4,950万（2026年5月末）、直近1年の視聴者は15〜69歳の32.4%、30代34.1%・40代29.1% | 公式 | 開 | https://newsroom.tiktok.com/tiktok-socio-economic-impact-report-june-2026?lang=ja-JP （2026-06） |
| 総務省調査で全年代の利用率36.7%（YouTube 81.5%） | 公 | 開 | https://www.soumu.go.jp/menu_news/s-news/01iicp01_02000130.html （2026-06-26） |
| TikTok Shop日本開始 2025-06-30、GMV Max（商品・LIVE）2025年7月から | 公式 | 開 | https://newsroom.tiktok.com/tiktok-shop-launch-japan?lang=ja-JP ・ https://ads.tiktok.com/business/ja/blog/tiktokshop-gmv-max |
| GMV MaxがShop広告の既定かつ唯一のキャンペーン（2025年7月〜。市場名の記載なし） | 公式 | 開 | `/resources/help/article/gmv-max-migration-tiktok-shop-ads`（2026-03） |
| Shop 1年目: GMVの70%超が動画・LIVE起点（LIVE約60%）、利用者30倍超、35歳以上が約6割 | 報道（TikTok発表） | 開 | https://ecnomikata.com/ecnews/51251/ （2026-07-28） |
| Shopの売れ筋: 家電・ガジェット23.7%、美容家電・コスメ22.4%、アパレル20.2%（推計） | 報道 | 開 | https://netshop.impress.co.jp/node/15000 （2025-10-24） |

## クリエイティブの調査（公式）

| 内容 | 確認 | 出典 |
|---|---|---|
| スキップ理由「作り込みすぎ・リアルでない」が「広告だから」の5倍。日本は明確な結果を重視する割合がAPAC平均より30%高い | 開 | https://ads.tiktok.com/business/ja/blog/tiktok-creator-whitepaper-2026-art （2026-05-18） |
| クリエイターコンテンツは従来のブランド広告比で6秒視聴率2倍・エンゲージメント1.6倍（APAC） | 開 | https://ads.tiktok.com/business/ja/blog/tiktok-creator-whitepaper-2026-science （2026-05-22） |
| 「タイムライン・ノイズキャンセリング」と7つのコンテンツ欲（博報堂×TikTok） | 開 | https://ads.tiktok.com/business/ja/blog/hakuhodo-tiktok-report2026 （2026-03-04） |
| TikTok Ad Awards 2026 Japan: グランプリ 日清「完全メシ」（逆乗っかり）、味の素「YumYum」5秒 | 開（報道） | https://ecnomikata.com/ecnews/51825/ （2026-09-29） |
| Creator MarketplaceはTikTok Oneへ移行（2025-03-10）。TikTok One経由はブランドコンテンツ表示が自動オン | ス／開 | 公式ヘルプ |
| 6秒で広告想起の80%（Creative Codes） | ス | 公式PDFの抜粋（SKILL.mdでは使っていない） |

## 実務・報道

| 内容 | 種類 | 確認 | 出典 |
|---|---|---|---|
| Smart+でCTR 0.69%→5.99%、CPC 25.5円→11.1円、一方でクリック→CV率は2.45%→1.43%に低下（数値は一部改変）。最適化イベント20〜50件で安定、最初の7日は触らない、LPをアプリ内ブラウザで実機確認 | 実務（キーワードマーケティング） | 開 | https://www.kwm.co.jp/?p=92659 （2026-10-07） |
| Smart+は配信面・年齢・性別を絞れない、年齢層が上がる、Pangleは強制視聴なので30秒〜1分の物語設計 | 実務（SideKicks、TikTok公式ブログ掲載） | 開 | TikTok for Business Japan ブログ（2025-06-24） |
| オーガニックで通る表現でも広告では落ちる。広告アカウントが一文の通知で停止された例 | 報道/意見 | 開 | https://hashout.jp/sns/3242/ （2026-07-12） |
| ステマで措置命令: SNOW（X上で依頼を表示せず、2026-08-06） | 報道 | 開 | https://k-tai.watch.impress.co.jp/docs/news/2131330.html |

## 食い違い（SKILL.md での扱い）

1. **学習期間**: 約25件か7日（2026-06）／50件（2025-02）／7日で50件（2026-08）。実務は20〜50件の体感 → 7日で50件に届く予算を目標に。
2. **予算の倍率**: 10倍・20倍・30倍・50倍が目的と入札で分かれる → 表にして全部載せた。
3. **増額の上限**: 50%（予算のベストプラクティス）、40%/30%（予算のページ）、+30%（Smart+） → 1回30%以内。
4. **尺**: 9〜15秒（予約型）／21〜34秒（中小企業向けガイド）／受賞作5秒／Ad Network 30秒〜1分 → 15秒前後と30秒前後を両方作る。ただし5秒未満は審査で落ちやすい（実務）ので6秒以上。
5. **つかみの秒数**: 「訴求は3秒・つかみは6秒」（ベストプラクティス）と「フックは3秒」（ガイド） → 両方守る（3秒で訴求点、6秒までに引き込む）。
6. **検索広告の日本での目的**: 作成ページは売上・リードも可、提供状況ページは日本はトラフィックのみ → 管理画面で確認。
7. **健康食品**: 現行の表はサプリを例に「医療関連」として不可、以前の日本向けページは「栄養補助食品」と明記すれば可 → 事前に確認。
8. **カスタムアイデンティティ**: 「Sparkでない広告を出す唯一の方法」（identityページ）と、段階廃止（2026-03） → 廃止の方を正とする。
9. **表示名**: 表示は全角10字、APIの入力上限は全角20字 → count.mjs は全角10字（半角20）超で ⚠、全角20字超で ✗。
10. **ビフォーアフター**: TikTokの白書は「変化を明確に示す表現」が日本で効くとし、ポリシーと法規はビフォーアフターを禁じる → 身体の変化は使わず、作業時間・使用感・完成物で見せる。
11. **Smart+で決められる範囲**: 実務は「地域・年齢・言語・除外のみ」、公式の刷新後は手動まで選べる（未提供の場合あり） → 管理画面で確認。

## 見つからなかったもの

円での公式の最低予算／セーフゾーンのピクセル値（テンプレートのみ）／オークション型インフィードの音声の要件／単体の画像広告の仕様／検索広告の見出しの規定／日本語の自動吹き替え・アバターの対応／入札上限（Bid cap）の現行の扱い／エンゲージドビューを含む現行の初期値／公式の素材疲弊の日数／日本の信頼できるCPM・CTR・CVRの相場と業種別CPA／TikTok Oneの日本での料金と二次利用料の相場／Spark Adsでのステマ表示に関するTikTok公式の日本向けの記述。
出典の無い相場（「CPM 100〜1,000円」等の記事）や、海外の数字は使っていない。

## 再確認するURL（3か月ごと）

1. https://ads.tiktok.com/help/article/tiktok-auction-in-feed-ads （本文・表示名）
2. https://ads.tiktok.com/help/article/video-ads-specifications （動画の仕様）
3. https://ads.tiktok.com/help/article/creative-best-practices?lang=ja
4. https://ads.tiktok.com/help/article/budget-best-practices?lang=ja
5. https://ads.tiktok.com/help/article/learning-phase?lang=ja
6. https://ads.tiktok.com/help/article/about-updates-to-smart-plus?lang=ja
7. https://ads.tiktok.com/help/article/about-changes-coming-to-custom-identity
8. https://ads.tiktok.com/help/article/tiktok-ads-policy-misleading-and-false-content
9. https://ads.tiktok.com/help/article/tiktok-ad-policy-change-log-2026 （年が変われば翌年のページ）
10. https://ads.tiktok.com/help/article/search-ads-campaign-availability
11. https://www.caa.go.jp/policies/policy/representation/fair_labeling/faq/stealth_marketing/
