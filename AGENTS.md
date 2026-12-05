# AGENTS.md

AIエージェント向けプロジェクトガイド。

**出力は必ず日本語で行ってください。**

## Skills スキル（定型タスクの手順書）

**プロジェクトオリジナル**のスキル。以下のタスクを依頼された場合、対応するスキルファイルを読み込んで手順に従うこと。

| タスク                                                                                                              | スキル                       |
| :------------------------------------------------------------------------------------------------------------------ | :--------------------------- |
| コミットして（確認不要。fixup / squash / 分割 / 新規 / amend を自律判断し、同じターンで実行）                     | `/git-commit-workflow`       |
| コミット整理（fixup / squash / 分割 / 新規 / amend の自律判断。確認せず実行）                                     | `/git-commit-workflow`       |
| コミットメッセージ生成（一致する Issue があれば `#`、無ければ番号なし）       | `/git-commit-message`        |
| GitHub イシュー作成                                                             | `/git-create-issue`          |
| PR 本文生成                                                                     | `/git-create-pull-request`   |
| AI レビュー完了待ち → evaluate（watcher 起動時 Shell に notify_on_output 必須） | `/wait-ai-pr-review`         |
| コードレビュー（実装完了時は必ずセルフレビュー）                                 | `/shokujii-code-review`      |
| lint・format・型・test チェック（PR / reflect 前。PR verify 相当）               | `/lint-and-format`           |
| fixup（追修正の統合・メッセージ維持。明示依頼時）                               | `/git-fixup`                 |
| squash（統合＋メッセージ更新。明示依頼時）                                      | `/git-squash`                |
| レビューコメント検討                                                            | `/review-comments-evaluate`  |
| レビューコメント返信                                                            | `/review-comments-reply`     |
| コードレビュードキュメント更新                                                  | `/review-doc-update`         |
| 分割コミット（「して」「分けて」は確認せず実行。「検討して」「案を出して」は案まで）                              | `/git-split-commit`          |
| スキル提案                                                                      | `/skill-propose`             |
| sandbox へ push + Actions デプロイ                                              | `/github-actions-deploy`     |
| sandbox WIP デプロイ                                                            | `/github-sandbox-wip-deploy` |
| コミット後の反映（PR + sandbox）                                                | `/git-reflect-after-commit`  |
| GCP Cloud Logging ERROR 取得・解析（gcloud / JSON 添付）                        | `/gcp-logging-error-analysis` |
| サービスセキュリティ診断（CVE・Rules・認可・秘密情報。報告のみ）                | `/shokujii-security-audit`   |
| 日本語の推敲（UI文言・仕様・PR説明。意味と条件は変えない）                     | `/yomiyasu`                   |

## 推奨スキル（技術スタック別）

**外部からインストールした**スキル。以下のタスク時は、該当スキルを `/スキル名` で参照して利用すること。

| タスク                                 | スキル                               | タイミング                                                                                           |
| :------------------------------------- | :----------------------------------- | :--------------------------------------------------------------------------------------------------- |
| Vue コンポーネント実装                 | `/vue-best-practices`                | 実装時、レビュー時                                                                                   |
| ルーティング・ナビゲーション           | `/vue-router-best-practices`         | 実装時                                                                                               |
| Vue のデバッグ                         | `/vue-debug-guides`                  | デバッグ時                                                                                           |
| Firestore の読み書き・ルール           | `/firebase-firestore-standard`       | 実装時                                                                                               |
| Firestore store 操作（base/functions） | `/shokujii-firestore`                | store 追加・修正時、Firestore 読み書き時、仕様書に従った実装で Firestore を触る場合                  |
| common の Zod スキーマ設計             | `/shokujii-common-schemas`           | 新規スキーマ追加時、既存スキーマのフィールド追加時、common/src/schemas や common/src/apis を触る場合 |
| Firebase Functions 実装                | `/shokujii-functions-implementation` | Callable / Scheduled / メール送信の Function 追加・修正時、functions/default を触る場合              |
| Stripe 決済実装                        | `/stripe-integration`                | 実装時                                                                                               |
| UI の設計・実装                        | `/frontend-design`                   | 新規ページ・コンポーネント作成時、スタイリング・ビジュアル改善時                                     |
| UI のレビュー・品質チェック            | `/web-design-guidelines`             | ユーザーが明示依頼したときのみ（通常の PR レビューでは使わない。a11y 監査も Phase 1 対象外）         |
| スキル作成・改善                       | `/skill-creator`                     | 新規スキル作成時、既存スキルの編集・最適化時                                                         |
| ユニットテスト (Vitest)                | `/vitest`                            | テスト作成時、common/functions のロジックテスト時                                                    |
| 実装前の設計インタビュー（要件明確化） | `/grill-me`                          | 実装前の設計フェーズ、要件が固まっていない時、設計の壁打ち時                                         |

## pstack（会話単位）

`/poteto-mode` は対象会話の先頭だけ使う。全チャットの Custom Mode 固定はしない。同梱 Playbook は編集しない。衝突時は本ファイルと [導入計画§6](documents/AIエージェント/02_pstack/01_pstack導入計画.md#6-既存ルールが優先される操作) と [適用経路](documents/AIエージェント/02_pstack/07_pstack適用経路.md) を優先する。バグ修正を頼まれたら [適用経路のバグ修正節](documents/AIエージェント/02_pstack/07_pstack適用経路.md#5-バグ修正) を、画面検証より先に読む。user のイベント→カート検証は [shokujii-user-event-cart-verify](.agents/skills/shokujii-user-event-cart-verify/SKILL.md) を Playbook より先に読む。コミット / PR / sandbox は既存 Skill。マージと本番操作は禁止のまま。

**標準フローの実装依頼**（目的・対象・完了条件がある実装。調査・相談・計画だけの依頼ではない）では、スコープ内の Issue 作成、作業ブランチ、コミット、push、PR、Codex レビュー対応（Copilot にはレビューを依頼しない）、空いている sandbox の予約とデプロイまでを一括範囲とする。工程ごとに同じ許可を聞き直さない。実装前に既存 Issue を確認し、なければ `git-create-issue` で作成して Issue に対応する作業ブランチで始める。作業はブランチ専用の worktree（`<メインクローン>-worktree/<ブランチ slug>`）で行い、メインクローンでブランチを切り替えない（[作業 worktree](#作業-worktree標準フロー)）。再開時は重複作成しない。着手したら、対象 Issue（親 Issue と、同じ PR で閉じる・同じ作業で進める子 Issue を含む）の Project（`shokujii-all-task`）の Status を `In Progress` にする。入口は [`git-reflect-after-commit`](.agents/skills/git-reflect-after-commit/SKILL.md)。レビュー待ちとデプロイは並行し、修正後は同じ予約で再デプロイして PR HEAD とデプロイ SHA を揃える。予約正本はメインクローンの `.agents/state/sandbox-reservations.json`（[sandbox-pool.md](documents/AIエージェント/02_pstack/records/sandbox-pool.md)）。人に案内する user の確認 URL は `https://<GCP プロジェクト>.firebaseapp.com` を使う（`web.app` では Google ログインできない。#1965）。候補は selectable な環境だけ（sandbox2603〜2608）。空きが無ければデプロイせず報告する。「調査だけ」「PRまで」「デプロイ不要」「コミットして」などの限定依頼は優先する。仕様・方針の未決、D-15 を超えるスコープ変更、権限・費用の追加、マージ、本番、`tree/` へのコミットは人に残す。

## プロジェクト概要

**プロジェクト名**: Shokujii（食事でつながる）
**概要**: 食事関連のコミュニティイベント管理プラットフォーム。
**アーキテクチャ**: Firebase ベースのモノレポ（`npm workspaces`）。

## 関連リポジトリ

| リポジトリ | 役割 |
| :-- | :-- |
| [`nijuniinc/bokudeli-event-batch`](https://github.com/nijuniinc/bokudeli-event-batch) | Firestore 既存データの backfill / migration など、アプリ本体外で実行するバッチ処理 |

既存 Firestore データへの backfill は、原則として本リポジトリの `functions/default` ではなく `bokudeli-event-batch` 側で実装・実行する。アプリ本体側は schema / converter / store / Rules / index / テストを整備する。エンプラ MVP の enterprise_id null materialize バックフィル手順は [documents/08_エンタープライズ/00_計画/02_developmentマージ.md](documents/08_エンタープライズ/00_計画/02_developmentマージ.md) §2.4 を参照。

## ディレクトリ構造

### アクティブ

| パス                   | 概要                   | 技術スタック                                 |
| :--------------------- | :--------------------- | :------------------------------------------- |
| **/user**              | 一般ユーザー向けアプリ       | Vue 3 + Vite + Vuetify 3                     |
| **/partner**           | 飲食店向け管理画面           | Vue 3 + Vite + Vuetify 3                     |
| **/enterprise**        | エンタープライズ向けアプリ   | Vue 3 + Vite + Vuetify 3                     |
| **/support**           | 運営（サポーター）向け管理画面 | Vue 3 + Vite + Vuetify 3                   |
| **/functions/default** | バックエンドロジック         | Firebase Functions v2 (Node 24) + TypeScript |
| **/common**            | 共有コード             | TypeScript (Schema, Utils)                   |
| **/base**              | 共有UIコンポーネント   | Vue 3 (Materio Template)                     |

レガシー `/manager` は #2482 で削除した。運営画面の正本は `/support`。

Slack / LINE bot および旧 legacy Functions は `functions/default` に統合済み（#2060 Phase 2/3）。

## 外部サービス連携

コードを書く際は各サービスの公式ドキュメントを参照してください。

- **SendGrid** - メールサービス
- **Stripe** - 決済処理
- **Adobe PDF Services** - ドキュメント生成
- **Slack/LINE** - ボット連携

## 技術スタック・ルール

- **パッケージマネージャ**: `npm`（`yarn` 禁止）
- **言語**: TypeScript（`any` 禁止）
- **Zod**: スキーマ定義は `common/src/schemas` と `common/src/apis` に置く。それ以外では新規に Zod スキーマを定義しない（`ZodError` の捕捉のみ可）。`as` 回避は型ガードで行う
- **フォーマッタ**: Prettier (`.prettierrc`)
- **Linter**: ESLint (`eslint.config.mjs`)

### UI 文言・i18n（日本語のみ）

- **表示言語は日本語のみ**（Phase 1）。英語 UI・多言語切替は未対応。
- UI 文字列は **`ja.ts` にのみ**追加する。
  - `base/src/locales/messages/ja.ts`（共通）
  - 各アプリの `src/locales/messages/ja.ts`（例: `user` / `partner`）
- **`src/locales/messages/en.ts` 等の英語 locale ファイルは作らない**（製品として多言語対応を始める明示指示がある場合を除く）。
- i18n 基盤（`vue-i18n`）は日本語用の `$t` 集約のために使う。`base/src/plugins/i18n/index.ts` は `locale` / `fallbackLocale` とも **`ja`**。各アプリの `themeConfig` の `langConfig` も日本語のみとする。
- 日付・時刻の表示は `common/src/utils/datetime.ts` の `convertToXxx` を使う（`vue-i18n` の `datetimeFormats` / `$d` は新規追加しない）。
- ユーザー向け日本語を新しく書くとき、または読みにくさを直すときは `/yomiyasu` に従う。料金・返金・画面の項目名など、仕様で文面が決まっているものは動かさない。

### Materio テンプレート（`base/materio/`）

- **`base/materio/`（`@core` / `@layouts` 含む）は原則変更禁止**。テンプレート更新時の diff 回避・マージ容易性のため。
- レイアウト・スタイルの調整は **`user/src/styles/`**、**`base/src/styles/`**、各 Vue コンポーネントの `<style>` で override する。
- `user/src/@core` / `@layouts` は materio へのシンボリックリンク。不足 util は **`base/src/`** 等のプロジェクト側に追加し、materio 直下に直接足さない。
- 例外: Materio テンプレート本体のアップストリーム取り込み等、明示的なメンテナンス作業時のみ編集可。

### 開発コマンド

`-m <env_file_postfix>` は環境変数ファイルの接尾辞（例: `-m development` → `.env.development`）。

```
npm install
npm -w <pkg> run dev -- -m <env_file_postfix>
npm -w <pkg> run build -- -m <env_file_postfix>
npm -w <pkg> run lint
npm -w <pkg> run format:check
```

## 作業前の確認事項

標準フローの実装開始・再開時は、コード編集より先に `git-commit-workflow` 手順 0 の基点確認を行う。マージ検知時、push・デプロイ前、引き渡し直前にも fetch し直す。祖先判定は `git merge-base --is-ancestor origin/development HEAD`（0:取込済み、1:rebase必要、その他:停止）。調査・レビューだけの依頼では履歴を書き換えない。

1. `documents/` 内の仕様書・各パッケージの `README.md` を読んでプロジェクトの文脈を理解する
2. `common` / `base` にある再利用可能なコードを優先的に使用し、重複実装を避ける
3. Firebase Security Rules (`firestore.rules`, `storage.rules`) へのセキュリティ影響を意識する
4. 仕様書・ドキュメントに基づく実装で、base/functions の store や Firestore の読み書きが含まれる場合は、shokujii-firestore を参照すること
5. 仕様書・ドキュメントに基づく実装で、common のスキーマ（common/src/schemas、common/src/apis）を触る場合は、shokujii-common-schemas を参照すること
6. functions/default で Function を追加・修正する場合は、shokujii-functions-implementation を参照すること
7. セッション開始時、`.agents/state/pr-review-pending-wake.json` に未処理 wake があれば [`wait-ai-pr-review`](.agents/skills/wait-ai-pr-review/SKILL.md) 手順 6 に従い evaluate 未処理をユーザーへ報告する。対象のレビュー記録ファイル（`review-<slug>.md` またはレガシー `pr-<n>.md`）に当該 `since` 以降の評価セッションが無い場合は auto evaluate 未完了として [`review-comments-evaluate`](.agents/skills/review-comments-evaluate/SKILL.md) auto モード（手順 4a・4 まで）の実行を提案する
8. セッション開始時、`.agents/state/deploy-pending-wake.json` に未処理 wake（`consumed: false`）があれば **deploy 結果報告未処理**としてユーザーへ報告する。ユーザーが報告を依頼した場合は [`github-actions-deploy`](.agents/skills/github-actions-deploy/SKILL.md) を **mode=report** で完走する
9. Agent 使用量の確認: Cursor 2.x 以降の stop hook は top-level の `input_tokens` 等を提供する環境では自動計上される。トークン未提供（`aborted`・旧版・CLI 等）の場合は ledger に `null` が記録される（Phase 1 制限）。payload にトークンが無い場合は `transcript_path` から Claude 互換 transcript の usage をフォールバック取得する。チャットへの使用量 followup は出さない。手動確認は `python3 .agents/scripts/agent_usage.py report --last-session` または `.agents/state/agent-usage/reports/` を参照（hook による推定値）

## 作業完了前の必須手順（コード変更）

ソースコードやビルド・lint 対象となる設定を変更したタスクでは、**完了報告の前に必ず** [`/shokujii-code-review`](.agents/skills/shokujii-code-review/SKILL.md) でセルフレビューを実行する（差分レビュー。RC がある場合のみ review doc 記録。lint / test は本段階では実行しない）。

**Stop hook**（Cursor / Claude 共通）:

- 使用量記録は [`.cursor/hooks/stop-gate.sh`](.cursor/hooks/stop-gate.sh) と [`.claude/hooks/stop-gate.sh`](.claude/hooks/stop-gate.sh) が行う
- セルフレビューの自動 followup は無効。[`.agents/hooks/stop-gate-check.sh`](.agents/hooks/stop-gate-check.sh) は常に成功終了し、未完了のセルフレビューで次ターンを差し込まない
- セルフレビューは完了報告前に [`/shokujii-code-review`](.agents/skills/shokujii-code-review/SKILL.md) を実行する（上記の必須手順）。wake と fingerprint の手順はスキル側に従う

### PR verify 相当チェック（push 前）

[`/lint-and-format`](.agents/skills/lint-and-format/SKILL.md) は **push / PR 作成 / sandbox デプロイの準備段階**で必ず実行する。

- [`/git-create-pull-request`](.agents/skills/git-create-pull-request/SKILL.md) 手順 0（単体実行時）
- [`/git-reflect-after-commit`](.agents/skills/git-reflect-after-commit/SKILL.md) 手順 3（push 前）

PR verify（`pr-verify.yml`）と同じ verify:functions-deploy / build / lint / format / 型 / vitest。format 失敗時はローカル自動修正。

### コードレビュー（必須）

ソース変更タスクの完了報告前に **必ず** [`/shokujii-code-review`](.agents/skills/shokujii-code-review/SKILL.md) を実行する。

**自動修正**（[`shokujii-code-review` 手順 3a・3b](.agents/skills/shokujii-code-review/SKILL.md)、[auto-fix-policy.md](.agents/skills/review-comments-evaluate/references/auto-fix-policy.md)）:

- **🚨 必須修正**: 仕様判断・スコープ外設計・セキュリティ影響確認が必要なものを除き、**ユーザー確認なしで修正**
- **🟡 修正提案（条件付き）**: 📌 スコープ内 + 工数 **S** + 種別 **🔧 微修正** / **📄 ドキュメントのみ** + 除外ラベルなし + 修正方針が一意のものを**ユーザー確認なしで修正**
- 手順 1 から**再レビュー**する（同一タスク内・**最大 2 周**・🚨 と 🟡 合算）
- 条件を満たさない 🟡・対象外の指摘は完了報告に列挙する
- 2 周後も自動修正できない指摘は一覧を報告して完了報告する

ユーザーが「レビュー不要」と明示した場合のみスキップしてよい。

### Functions 追加時の CI 連携

`functions/default` で **Cloud Functions として export する**関数を新規追加・削除したら、同 PR で `functions/default/src/index.ts` に import と export を追加すること（deploy yml への手書きは不要。CI は `--only functions` で default codebase 全 export をデプロイ）。export 漏れすると development / production では Trigger・Callable が未デプロイのままになる。詳細は `/shokujii-functions-implementation` を参照。PR verify は `npm run verify:functions-deploy` で deploy 設定を検証する。CI の方針とデプロイ失敗時の対処は [documents/実装メモ/functionsのCIデプロイ.md](documents/実装メモ/functionsのCIデプロイ.md) を参照。

### Firestore 操作の必須ルール（厳守）

- **DB 操作は必ず store 経由**: `db.collection()`、`update`、`set`、`delete` 等を直接呼ばない。`base/src/stores/` または `functions/default/src/stores/` の関数を経由すること。
- **xxxRef は必ず withConverter 付き**: DocumentReference を取得する際は store の `withConverter` 付き ref を使う（Zod バリデーションを維持するため）。
- **Functions の Firestore 操作**: `functions/default` では `documents/実装メモ/functionsにおける store の使い方.md` を参照し、store 関数のみで読み書きすること。

### スキーマの日付・時刻フィールド（common/src/schemas/firebase）

- **DbSchema**: 日付・時刻フィールドには `TimestampSchema` を使う（Firestore に Timestamp 型で保存するため）
- **AppSchema**: 日付・時刻フィールドには `EpochMillisSchema` を使う（Firestore の Timestamp を number に正規化し、アプリ側で扱いやすくするため）

### パッケージ依存関係の注意

`base` は本来 `common` のみに依存すべきだが、現状 `user` 等との依存反転が発生している箇所がある。新規コード作成時はこの依存反転を避けて設計すること。

## セキュリティ（必須）

- `.env`, `.secret`, `.firebaserc` はコミット禁止
- `.secret` をエージェントが読み込むことは禁止
- Firebase Security Rules の既存の権限設定・バリデーションを壊さないこと

## Git ルール

- 「コミットして」「コミットお願い」「コミット整理して」「レビュー修正をコミットに反映して」「fixupして」「squashして」「分割コミットして」「コミットを分けて」は実行依頼である。メッセージ・分割案・吸収先の承認を待たず、`/git-commit-workflow` を同じターンで最後まで実行する。止めるのは `main` / `development` への直コミット、`tree/` 上（先に作業ブランチを切る）、秘密情報、rebase コンフリクトのときだけ。分類が判断不能のとき、およびイシュー候補が一つに決まらないときは、確認せず新規コミット・番号なしで進める
- 「メッセージだけ」「分割案を出して」「分割コミットを検討して」は案の提示までで止める
- コミットメッセージは日本語で記述する
- main ブランチへの直接コミット禁止
- `package-lock.json` は必ずコミットする
- タイトルの接頭辞に、変更したディレクトリのタグを含める。内容が一致する Issue があるときだけ `#イシュー番号` を付ける。一致する Issue が無いときは番号を付けずコミットする（コミットのためだけに Issue を作らない）
  - 例: `[partner] #1777 注文詳細画面の修正`
  - 例: `[base][common] #1799 withConverter の削除を禁止`
  - 例: `[ci] #2084 deploy_user の checkout を v6 に更新`
  - 例: `[firebase] #1901 firestore.indexes.json の重複インデックスを削除`
  - 例: `[ai] #1800 分割コミットスキルに ci と firebase タグを追加`
  - 例: `[enterprise] #2071 カート月次 usage を enterprise 側から注入`
  - 例（一致する Issue が無いとき）: `[ai] rebase 後の force-with-lease を許可する`
  - 使用可能なタグ: `[user]` `[partner]` `[enterprise]` `[support]` `[base]` `[common]` `[functions]` `[doc]` `[ci]` `[terraform]` `[firebase]` `[ai]`
  - [doc]: documents/ 内の更新のみ。[ci]: `.github/workflows/`。[terraform]: `terraform/`。[firebase]: `firebase.json` / `.firebaserc` / `firestore.rules` / `storage.rules` / `firestore.indexes.json`。[ai]: `.cursor` / `.agents` / `.claude` / `CLAUDE.md` / `AGENTS.md` / `.github/copilot-instructions.md` 等の AI エージェント向け指示・設定
  - ルートの `package.json` / `package-lock.json` 等、上記タグに該当しないモノレポ横断設定は**接頭辞なし**（一致する Issue があるとき `#イシュー番号` と要約、無いときは要約のみ）。PR タイトルは Issue 番号を含めない。手順・判定ルール・例は `/git-commit-message` と `/git-create-pull-request` スキルを参照。

### 作業ブランチの命名（プレフィックス）

実装作業・PR・sandbox デプロイ・レビュー記録（`review-<slug>.md`）の正本は、次の **作業ブランチ** とする。新規ブランチは `<prefix>/<issue番号>-<説明>` とする（例: `ui/2551-pickup-datetime-hint`）。番号だけでは作業内容が分からないため、説明を付ける。

- **説明**: 作業内容を表す英単語 2〜4 語程度。英小文字・数字・ハイフンのみ（ケバブケース）。日本語・ローマ字・大文字・`_` は使わない
- **再利用**: 再開時は `<prefix>/<issue番号>` と `<prefix>/<issue番号>-*` の両方をローカルと `origin` で探し、あればそのブランチを使う（説明違いの重複ブランチを作らない）
- **既存ブランチは改名しない**: 説明の無い `feat/1774` 等はそのまま使う。PR・sandbox 予約・レビュー記録がブランチ名に紐づくため

**1 つの作業ブランチに複数 Issue のコミットが混在してもよい**（例: `feat/1774-soldout-realtime` に #1774 の実装と #2342 の `AGENTS.md` 更新）。ブランチ名は主たる Issue の番号と説明でよい。各コミットメッセージは、そのコミットの変更内容に一致する Issue があるときだけ `#イシュー番号` を付ける。無いコミットは番号なし（`/git-commit-message` 参照）。

| プレフィックス | 用途 | 例 |
| :-- | :-- | :-- |
| `feat/` | 機能追加・仕様実装 | `feat/1774-soldout-realtime` |
| `fix/` | バグ修正・不具合対応 | `fix/2306-manager-top-slow` |
| `dev/` | 開発中・実験的作業 | `dev/favorites` |
| `ai/` | エージェント向け設定・スキル・hook（`AGENTS.md` 等） | `ai/2176-dev-loop` |
| `doc/` | 仕様書・ドキュメントのみ | `doc/2500-image-resize` |
| `ui/` | UI 改善・見た目調整 | `ui/2093-mypage-layout` |
| `refactor/` | 挙動不変のリファクタ（Issue スコープが明確な場合） | `refactor/2200-host-allowlist` |

**リリース・同期**（[`03_branch_protection.md`](documents/AIエージェント/01_Loop_Engineering/03_branch_protection.md) 参照。エージェントは通常の feature 系と同様 PR 更新用に push 可）:

| プレフィックス | 用途 |
| :-- | :-- |
| `release/` | リリースブランチ（`npm version` 等は人間作業） |
| `sync/` | ブランチ間同期（例: `sync/main-to-development`） |
| `hotfix/` | 本番 hotfix |

**コミット・push 禁止**（作業ブランチとして使わない）:

| プレフィックス | 用途 |
| :-- | :-- |
| `tree/` | git worktree 専用（下記参照） |
| `backup/` | バックアップ |
| `dependabot/` | Dependabot 自動生成 |

レガシーで `feature/` も残存するが、新規は **`feat/`** を使う。

### 作業 worktree（標準フロー）

同時に複数セッションで作業するため、標準フローの作業は作業ブランチごとの git worktree で行う。操作は [`worktree_manager.py`](.agents/scripts/worktree_manager.py) に統一し、手順の正本は [`git-reflect-after-commit` の標準フローの実装開始前](.agents/skills/git-reflect-after-commit/SKILL.md#標準フローの実装開始前) とする。

- **配置先**: `<メインクローン>-worktree/<ブランチの / を - にした名前>`（例: `bokudeli-event-new-worktree/ui-2551-pickup-datetime-hint`）。`python3 .agents/scripts/worktree_manager.py root` で確認できる
- **作成**: `worktree_manager.py create <ブランチ>`。既にあれば再利用する。gitignored の `.env*` はメインクローンからコピーされる。新規作成時は worktree 内で `npm ci` する
- **削除**: 標準フロー開始時に `worktree_manager.py cleanup` を実行し、PR がマージ済みの worktree とローカルブランチを消す。未コミット変更・マージ済み PR に含まれないコミット・open PR がある worktree と、作業中の worktree は残す。`git worktree remove --force` や `rm -rf` で消さない
- **共有されるもの**: sandbox 予約台帳はメインクローンの `.agents/state/` を正本にする（各 worktree に別台帳を作らない）。`git stash` は全 worktree 共通なので、メッセージ付きで退避し SHA を指定して戻す（`git stash pop` しない）
- 「コミットして」などの限定依頼で、すでにチェックアウト中のブランチで作業しているときは worktree を新しく作らない

### tree/ ブランチ（worktree 用）

`tree/` プレフィックスのブランチ（例: `tree/4`）は **git worktree 用**であり、上表の作業ブランチではない。

- **tree/ ブランチへのコミット・push は禁止**（エージェントは実行しない）
- **tree/ ブランチ上で作業している場合**、コミット前に **対象 Issue 番号と変更内容に応じた作業ブランチ**（上表の `feat/` `fix/` `ai/` 等）を作成し、そちらでコミット・push する
  - 手順例: `git checkout -b feat/<issue番号>-<説明>` → 変更をコミット → `git push -u origin feat/<issue番号>-<説明>`

### エージェント向け Git 操作の禁止（本番・リリース系）

背景: [`documents/AIエージェント/01_Loop_Engineering/03_branch_protection.md`](documents/AIエージェント/01_Loop_Engineering/03_branch_protection.md) §5。

**エージェントは次を実行してはならない**（人間のリリース作業専用）:

- `development` / `main` / `production` / リリースタグ（`v` + 数字）への **直 push**
- `npm version`（引数問わず全バリアント）
- `git branch -f main` / `git branch -f production`

**許可される push**: 現在チェックアウト中の **作業ブランチ**（上表の `feat/` `fix/` `dev/` `ai/` `doc/` `ui/` `refactor/` および `release/` `sync/` `hotfix/`）への `git push origin HEAD:<ref>`（PR 作成・更新用）。`development` の更新はこれらのブランチ + PR 経由のみ。**`tree/` `backup/` `dependabot/` への push は不可**。

**例外**: ユーザーが「本番リリースを実行して」と明示した場合でも、エージェントは **自動実行せず** [`documents/デプロイ手順/デプロイ手順.md`](documents/デプロイ手順/デプロイ手順.md) の手順を提示に留める。

上記は Hook でも機械的にブロックされる（検査正本: `.agents/hooks/protect-git-release-check.sh`、Claude: `.claude/hooks/`、Cursor: `.cursor/hooks/`）。

## コードレビュー

PR・コードレビューのコメントは必ず日本語で行う。
レビュー時はプロジェクト固有のチェックリストに従うこと。

チェックリスト: `.agents/skills/shokujii-code-review/shokujii-code-review.md`

### レビューコメント対応記録（必須）

**新規作業**の RC 記録正本は `documents/レビューコメント/review-<ブランチslug>.md` とする（1 ブランチ = 1 ファイル。slug はブランチ名の `/` を `-` に置換。例: `fix/2500` → `review-fix-2500.md`）。パス解決・記録対象外ブランチ・レガシー `pr-*.md` の扱いは [review-doc-path.md](.agents/skills/review-comments-evaluate/references/review-doc-path.md) を正本とする。

**RC-n の対応を依頼され実装を進めたタスク**では、コード変更と**同一作業内**（コミット前）に当該レビュー記録ファイル（新規は `review-<slug>.md`、既存 `pr-*.md` への追記依頼時はそのファイル）を必ず更新する（[`lint-and-format`](.agents/skills/lint-and-format/SKILL.md) と同様、完了報告の前提）。

| 状況 | 対応列 | 評価 | ステータス | PRスコープ |
| ---- | ------ | ---- | ---------- | ---------- |
| コードで解消した | `[x]` | 変更しない（🚨 / 🟡 のまま） | ✅ 対応済み | 📌 スコープ内（変更なし可） |
| 対応不要と確定 | `[x]` | 👌 修正不要 | — | — または 📤 スコープ外 |
| 本 PR では実装せず別 Issue へ切り出した | `[x]` | 変更しない（🚨 / 🟡 のまま） | 📤 #NNNN 別Issue化 | 📤 スコープ外 |
| 未着手 | `[ ]` | 🟡 修正提案 / 🚨 必須修正 | 未着手 | 評価時のまま |

- **❌ 未対応は使わない**（[`review-comments-evaluate`](.agents/skills/review-comments-evaluate/SKILL.md) と共通）。未着手は `[ ]` + **ステータス** 未着手 + **評価** 🟡 / 🚨 で表す。
- 「別 Issue で対応」「方針検討」等の**文言だけ**で Issue を作らない状態は禁止。切り出す場合は [`git-create-issue`](.agents/skills/git-create-issue/SKILL.md) で Issue を作成し、**ステータス**に **`📤 #NNNN 別Issue化`**、要約列 2 行目に Issue URL または番号を明記する。
- Issue 作成まで完了したら **対応列は `[x]`** とする（本 PR 側の運用対応は完了）。

**更新箇所**（漏れ防止）: ファイル冒頭の通し `### RC 一覧（サマリ）` 表、直近評価セッション内サマリ表（あれば）、該当 RC 記録ブロックの**ステータス**・PRスコープ・判断理由・要約（**評価**は変更しない）。詳細は `/review-comments-evaluate` を参照。

### review-comments-evaluate の自動修正

[`/review-comments-evaluate`](.agents/skills/review-comments-evaluate/SKILL.md) **手順 4a** および [auto-fix-policy.md](.agents/skills/review-comments-evaluate/references/auto-fix-policy.md) に従い、**🚨** および**条件付き 🟡**（📌 + S + 🔧/📄 等）の RC は**ユーザー確認なしで自動修正**する（[`shokujii-code-review` 手順 3a・3b](.agents/skills/shokujii-code-review/SKILL.md) と同一の対象外ルール・最大 2 周）。ソース変更時は `/lint-and-format` を実行する。

- 条件を満たさない 🟡 は**自動修正しない**（未着手のまま記録し、完了報告に列挙）
- ユーザーが「修正しない」「自動修正しない」と明示した場合のみ手順 4a をスキップしてよい

## エージェント用ファイルとシンボリックリンク

実装・修正は **Cursor** と **Claude（Claude Code 等）** のどちらでも行う。どちらの環境でも同じプロジェクトガイドとスキルを参照できるよう、次のように整理している。

- **`AGENTS.md`**: AI 向けプロジェクトガイドの**正本**。
- **`CLAUDE.md`**: `AGENTS.md` への**シンボリックリンク**。Claude 側がプロジェクトルートの `CLAUDE.md` を読む場合でも、常に `AGENTS.md` と同じ内容になる。
- **スキル（`SKILL.md` 等）の正本**: **`.agents/skills/`**。Cursor 用の **`.cursor/skills`** と Claude 用の **`.claude/skills`** は、どちらも **`.agents/skills` へのシンボリックリンク**である。スキルを編集する場合は **`.agents/skills` 側（またはリンク経由で同一ファイル）** を更新すればよい。

`.cursor/` や `.claude/` には、エディタ・ツールごとの設定（例: `.cursor/rules.json`、`.claude/settings.json`、hooks）が置かれることがあり、これらはスキル正本とは別パスとして扱う。
