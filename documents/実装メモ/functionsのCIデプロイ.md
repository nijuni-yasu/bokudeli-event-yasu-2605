# functions の CI デプロイ

`functions/default`（default codebase）を GitHub Actions からデプロイする際の仕様。

## 方針

1. CI の本体は `firebase --project <PROJECT_ID> deploy --only functions`。**全体デプロイに `--force` は付けない**
2. `retry: true` の初回だけ、ログの関数名を `index.ts` の export と照合し、**名前指定**で `deploy --force --only functions:<name>` してから全体デプロイを再実行する（[`.github/scripts/firebase-deploy-functions.sh`](../../.github/scripts/firebase-deploy-functions.sh)）
3. デプロイ対象の正本は `functions/default/src/index.ts` の export。**yml に関数名リストを書かない**
4. orphan 削除・minInstances・危険なトリガー変更など、failure policy 以外の確認で abort したら CI は赤で止め、**人が対処する**

確認プロンプトによる abort は Firebase CLI が変更を適用する前に起きるため、その時点では **何もデプロイされていない**（cleanup policy エラーのみデプロイ後に発生する）。原因を解消して再実行すれば復旧する。

## なぜ CI で `--force` を使わないか

`--force` は functions デプロイ中の 5 種類の確認をまとめて yes にする単一フラグ。

| 確認 | `--force` あり | `--force` なし・非対話（CI） |
| :-- | :-- | :-- |
| failure policy（`retry: true` の新規エンドポイント） | 警告のみで続行 | abort |
| orphan（`index.ts` に無い既存関数）の削除 | **無確認で削除** | abort |
| minInstances 増加 | 続行 | abort |
| 危険なトリガー種別変更 | 適用 | 警告のみで**その関数をスキップ**（CI は緑） |
| Artifact Registry の cleanup policy 未設定 | 既定値で自動設定 | デプロイ後にエラー |

破壊的なのは orphan 削除のみ。旧 CI（`--only functions:<明示リスト>`）は、Firebase CLI がデプロイ計画を立てる際にフィルタ外の既存関数を削除候補から除外するため、`--force` でも既存関数は消えなかった（そのため旧 Gen1 関数などが残存していた）。一方 `--only functions`（codebase 全体）では **`index.ts` に無い全関数が削除候補**になるため、全体デプロイと `--force` は併用しない。

`--force` は **対象を絞ったデプロイ**（`--only functions:<name>`）でのみ使う。CI が自動で付けるのもこの形だけ。全体デプロイ（`--only functions`）との併用は禁止。

## CI の構成

| 項目 | 内容 |
| :-- | :-- |
| ワークフロー | [`.github/workflows/deploy_functions.yml`](../../.github/workflows/deploy_functions.yml)（1 ジョブ / timeout 30 分） |
| 起動条件 | development / production への push では [`deploy_pipeline.yml`](../../.github/workflows/deploy_pipeline.yml) から workflow_call で呼ばれる（`functions/**` `common/**` `firebase.json` `.github/workflows/deploy_functions.yml` `.github/actions/deploy/**` 等の変更時）。手動・sandbox は workflow_dispatch |
| デプロイ | `./.github/actions/deploy` に `args: '--only functions'` と `named_force_on_failure_policy: 'true'` |
| 静的検証 | `npm run verify:functions-deploy` / `npm run test:verify-functions-deploy`（PR verify・[`/lint-and-format`](../../.agents/skills/lint-and-format/SKILL.md) で実行） |

`verify:functions-deploy`（[verify_functions_deploy_list.py](../../.agents/scripts/verify_functions_deploy_list.py)）の検証内容:

- `deploy_functions.yml` に `--force` / `strategy:` / `--only functions:<name>` が無い（名前指定 `--force` はスクリプト側）
- `./.github/actions/deploy` を使うステップが 1 件で、`args` が `--only functions` 完全一致
- `named_force_on_failure_policy` が `true`
- `index.ts` の export が 1 件以上ある
- `firebase.json` の functions が `codebase: default` / `source: functions/default` 単一

## Functions と Hosting のデプロイ順序（#2202 / #2226）

Hosting（user / partner / enterprise / support）は **Functions のデプロイ成功後**に公開する。新しい Callable を呼ぶ画面や、`firebase.json` の rewrite が参照する Function（例: `handleSitemapRequest`）より先に Hosting が出ると、`not-found` や Hosting の finalize 失敗（`Cloud Run service ... does not exist`）になるため。

### 仕組み

development / production への push は [`deploy_pipeline.yml`](../../.github/workflows/deploy_pipeline.yml) が受ける。個別の `deploy_functions.yml` / `deploy_user.yml` / `deploy_partner.yml` / `deploy_enterprise.yml` / `deploy_support.yml` は push では起動せず、pipeline から workflow_call で呼ばれる。

| ジョブ | 内容 |
| :-- | :-- |
| `plan` | 変更ファイルから対象を判定する（[`detect-deploy-targets.sh`](../../.github/scripts/detect-deploy-targets.sh)） |
| `functions` | 対象のときだけ `deploy_functions.yml` を呼ぶ |
| `user` / `partner` / `enterprise` / `support` | `needs: functions`。functions が **success または skipped（対象外）** のときだけデプロイする |

| 対象 | 判定に使うパス |
| :-- | :-- |
| functions | `functions/**` `common/**` `firebase.json` `.github/workflows/deploy_functions.yml` `.github/actions/deploy/**` `.github/scripts/firebase-deploy-functions.sh` `.agents/scripts/parse_failure_policy_functions.py` |
| user / partner / enterprise / support | `<アプリ>/**` `base/**` `common/**` `firebase.json` `.github/workflows/deploy_<アプリ>.yml` |

旧構成からの差分:

- user / partner に `common/**` を追加した（common はアプリにバンドルされる。#2373 で追加した「common 変更時に Functions 成功後 user / partner を dispatch する」ステップは、`GITHUB_EVENT_BEFORE` と `ENVIRONMENT` が未定義で一度も発火していなかったため削除し、pipeline に置き換えた）
- Hosting 4 本に `firebase.json` を追加した（rewrite 先 Function の追加・変更で Hosting 側も Functions の後にデプロイされる。以前は `firebase.json` だけの変更では user が起動しなかった）
- `deploy_terms.yml` / `deploy_firestore.yml` / `deploy_storage.yml` は従来どおり単独で push 起動する（Functions を参照しない）

### 挙動

| 状況 | 挙動 |
| :-- | :-- |
| Functions の対象外（例: `user/**` だけ） | Hosting をすぐデプロイする（従来と同じ） |
| Functions と Hosting の両方が対象 | Functions の成功を待ってから Hosting をデプロイする |
| Functions だけが対象（例: `functions/**` だけ） | Functions だけデプロイする。Hosting は再デプロイしない（二重デプロイしない） |
| Functions が失敗・キャンセル | **Hosting はデプロイしない**。pipeline は赤になる。Functions を直して次の push（または失敗ジョブの re-run）で Functions → Hosting の順に出し直す |
| 同じブランチへ続けて push | pipeline は 1 本ずつ実行し、実行中の run は取り消さない。待機中の run は新しい run に置き換わる |

**比較元は「直近に成功した pipeline run の SHA」**（初回だけ push 前の SHA）。失敗・置き換えでデプロイされなかった変更も、次の run の差分に含まれて出し直される。production のロールバック（force push）でも、ツリー同士の差分で対象を決める。

Functions が直せないまま Hosting だけ急いで出す必要がある場合は、`deploy_user.yml` 等を **workflow_dispatch で単体実行**する（順序の保証は外れるため、新 Callable を呼ばない変更か確認してから行う）。

### 手動実行

| 目的 | 方法 |
| :-- | :-- |
| 全対象を順序どおりに出し直す | `deploy_pipeline.yml` を workflow_dispatch（environment を選ぶ。全対象を Functions → Hosting の順に実行）。デフォルトブランチに `deploy_pipeline.yml` があるリポジトリでだけ発火できる（sandbox リポで作業ブランチにしか無い場合は不可） |
| 1 本だけ | `deploy_*.yml` を workflow_dispatch（sandbox の [`/github-actions-deploy`](../../.agents/skills/github-actions-deploy/SKILL.md) もこちら。順序は保証しない） |

### 同時実行の制御

| 対象 | concurrency group | 取り消し |
| :-- | :-- | :-- |
| pipeline | `deploy-pipeline-<ref>` | しない（待機） |
| functions | `deploy-functions-<environment>` | する |
| Hosting | `deploy-hosting-<アプリ>-<environment>` | する |

workflow_call では `github.workflow` が呼び出し元の名前になるため、呼ばれる側の group は固定文字列にしている（`${{ github.workflow }}` のままだと user / partner などが同じ group になり、互いを取り消す）。

## デプロイ成功時の注意（スキップと「CI 緑」）

CI ジョブが **success** でも、**全 Function が GCP に再アップロードされたわけではない**場合がある。ログの `Skipped` / 更新行の内訳を確認する。

### Firebase CLI の差分検出（`Skipped (No changes detected)`）

| 段階 | 挙動 |
| :-- | :-- |
| GitHub Actions | `workflow_dispatch` または paths 条件で **毎回** `firebase deploy --only functions` を実行する |
| Firebase CLI | `index.ts` の全 export についてデプロイ計画を立てる |
| 各 Function | ソースバンドル・Function 設定（memory 等）・deploy 時に生成する `.env`（`FUNCTIONS_ENV` 由来）に **CLI が差分と判断できる変更がなければ** `Skipped (No changes detected)` — Cloud Build も走らず GCP へ再アップロードしない |
| 差分あり | 該当 Function のみ `Successful update operation` 等で更新される |

**典型例**: [#2260](https://github.com/nijuniinc/bokudeli-event-new/issues/2260) のように `deploy_functions.yml` や verify スクリプト・ドキュメントだけを変え、`functions/default` の実装に触れていない PR では **全件 Skipped が正常**（Deploy to Firebase が数十秒で終わることもある）。

quota 429 対策として意図的に `--force` 常時再デプロイは廃止している（[デプロイ手順_v2.11 §429](../デプロイ手順/デプロイ手順_v2.11_260716.md)）。

### 「CI 緑」だけでは足りないケース

次は **abort ではなく success のまま**、意図した更新が GCP に入っていないことがある。

| 状況 | ログの目印 | 対処 |
| :-- | :-- | :-- |
| トリガー種別の危険な変更 | `Skipping updates for functions that may be unsafe to update` | 下表「デプロイ失敗時の対処」および [デプロイ手順_v2.11](../デプロイ手順/デプロイ手順_v2.11_260716.md) の unsafe migration 節 |
| GCP 側だけ壊れている（IAM ずれ・インスタンス再起動したい等）でローカルハッシュは同じ | 全件 `Skipped` のまま success | 該当 Function を `--only functions:<name>` で**手動デプロイ**（必要なら `--force`） |
| `FUNCTIONS_ENV`（GitHub vars）だけ変更 | 通常は `.env` 再生成で差分検出され **更新対象になる** | ログに更新行が出るか確認。出なければ手動デプロイ |
| sandbox で CI 設定だけ検証した | 全件 `Skipped` | 新 CI が abort せず完走したことの確認としては十分。実装反映は **functions コード変更後の deploy** で行う |

### 旧 CI との違い

| | 旧 CI（3 ジョブ + 明示 `--only` リスト + `--force`） | 新 CI（1 ジョブ + `--only functions`、`--force` なし） |
| :-- | :-- | :-- |
| 差分なし Function | リスト内は **毎回再デプロイ** | **Skipped**（再デプロイしない） |
| quota / 時間 | 重い | 軽い |
| 「毎回全部載せ直す」 | 暗黙に保証されていた | **保証しない**（差分ベース） |

全件をコード変更なしで載せ直したい運用は、対象 Function を絞った手動 `firebase deploy` に寄せる。

## デプロイ失敗時の対処

| ログのメッセージ | 原因 | 対処 |
| :-- | :-- | :-- |
| `do not exist in your local source code` | `index.ts` に無い関数が GCP 上に残存 | `functions:list` で確認 → `functions:delete` → 再実行 |
| `Pass the --force option to deploy functions with a failure policy` | `retry: true` の新規エンドポイント | CI が名前指定 `--force` のあと全体デプロイを再実行する。関数名が `index.ts` に無い・ログから取れないときだけ手動で `deploy --only functions:<name> --force` |
| `Skipping updates for functions that may be unsafe to update`（CI は緑） | トリガー種別変更が未適用 | 警告対象の関数を手動で更新（新規作成 → 旧削除） |
| `could not set up cleanup policy` | cleanup policy 未設定リージョン | `functions:artifacts:setpolicy` を 1 回実行 |
| `Pass the --force option to deploy functions that increase the minimum bill` | minInstances 増加 | 意図を確認して手動デプロイ |

コマンド例と環境別の残存関数リストは [デプロイ手順_v2.11 のトラブルシュート](../デプロイ手順/デプロイ手順_v2.11_260716.md)を参照。

## 新規 Function 追加時

`index.ts` に import と export を追加するだけでよい（deploy yml への手書きは不要）。詳細は [`/shokujii-functions-implementation`](../../.agents/skills/shokujii-functions-implementation/SKILL.md) を参照。

## 変更履歴

| Issue | 内容 |
| :-- | :-- |
| [#2260](https://github.com/nijuniinc/bokudeli-event-new/issues/2260) | 3 ジョブ並列 + 関数名の明示リスト + `--force` 常時付与を廃止し、1 ジョブ + `--only functions`（全体への `--force` なし）に統一 |
| （本変更） | failure policy 初回はログの関数名を絞った `--force` を CI が実行。全体デプロイへは付けない |
| （本 PR 追記） | 「Skipped (No changes detected)」と CI 緑時の注意を §デプロイ成功時の注意 に明文化 |
| [#2202](https://github.com/nijuniinc/bokudeli-event-new/issues/2202) / [#2226](https://github.com/nijuniinc/bokudeli-event-new/issues/2226) | push 時は `deploy_pipeline.yml` から Functions → Hosting の順に呼ぶ構成に変更（§Functions と Hosting のデプロイ順序） |
