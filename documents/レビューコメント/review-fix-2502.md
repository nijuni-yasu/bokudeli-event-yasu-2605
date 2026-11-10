# ブランチ fix/2502 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 先に消えていたファイルの 404 も削除失敗に数える<br>Firestore export のフォルダ削除（`deleteFirestoreExportFolder`）<br>lifecycle rule と重なるとメタデータが残り ERROR になる<br>`file.delete({ ignoreNotFound: true })` で 404 を無視する |
| [x] | RC-2 | 6765211706 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | — | 📄 ドキュメントのみ | S | フォルダ内の一覧取得の失敗も削除失敗として続行している<br>`deleteFirestoreExportFolder` の `bucket.getFiles({ prefix })`<br>PR 本文の「削除以外の失敗は全体を止める」と食い違う<br>挙動は維持し、PR 本文・コメント・仕様書の記述を実態に合わせた |
| [x] | RC-3 | 5840508023 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot review overview（指摘 1 件の目次と変更概要）<br>リンク先 `#discussion_r4523877958` は RC-4 で評価<br>目次自体に追加の修正要求はない |
| [x] | RC-4 | 4523877958 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 削除失敗のログが全フォルダの処理後にまとめて出る<br>`deleteAndRecordFailures` / `deletePrefixesContinuingOnFailure`<br>途中で 1800 秒のタイムアウトに達すると先の失敗が記録されない<br>`onFailure` で失敗の直後にログを出すようにした |

---

## 評価セッション（2026-11-10 19:33・shokujii-code-review）

- **評価日時**: 2026-11-10 19:33 JST
- **ブランチ名**: fix/2502
- **PR**: 未作成
- **レビュー範囲**: 作業ツリーの差分（`functions/default/src/backup/retention.ts`、`backup.test.ts`、自動バックアップ仕様書）
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **手順 3a / 3b 自動修正**: RC-1（🟡 1 件）

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 先に消えていたファイルの 404 も削除失敗に数える<br>Firestore export のフォルダ削除（`deleteFirestoreExportFolder`）<br>lifecycle rule と重なるとメタデータが残り ERROR になる<br>`file.delete({ ignoreNotFound: true })` で 404 を無視する |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Agent（shokujii-code-review）

**指摘箇所**: `functions/default/src/backup/retention.ts:276`

**該当コード（レビュー時点の diff）**:

```diff
+  const bucket = new Storage().bucket(bucketName)
+  const [files] = await bucket.getFiles({ prefix })
+  await deleteFilesWithMarkerLast(
+    prefix,
+    files.map((file) => file.name),
+    buildFirestoreExportMetadataPath(prefix),
+    (fileName) => bucket.file(fileName).delete(),
+  )
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: 一覧取得から削除までの間に、lifecycle rule（Firestore `daily/` の `age: 15` 日削除）などでファイルが先に消えていると、`delete()` が 404 で失敗し、そのフォルダが削除失敗として数えられる。メタデータが残り、その回は ERROR になる → `bucket.file(fileName).delete({ ignoreNotFound: true })` として、既に無いファイルは成功扱いにする。Storage 側の `deleteFiles` は型（`DeleteFilesOptions`）に `ignoreNotFound` が無いため対象外とする。

**コメント要約**: 先に消えていたファイルの 404 も削除失敗に数える。<br>Firestore export のフォルダ削除（`deleteFirestoreExportFolder`）。<br>lifecycle rule と重なるとメタデータが残り ERROR になる。<br>`file.delete({ ignoreNotFound: true })` で 404 を無視する。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 既に無いファイルを失敗扱いにする理由は無く、修正方針が一意。`@google-cloud/storage` の `File.delete` は `ignoreNotFound` を型で受け付ける。

---

## 評価セッション（2026-11-10 19:44・review-comments-evaluate）

- **評価日時**: 2026-11-10 19:44 JST
- **ブランチ名**: fix/2502
- **PR**: #2503
- **REVIEW_REQUEST_SINCE**: 2026-11-10T10:36:43Z
- **partial**: true（watcher の判定。Codex は `Didn't find any major issues` を返却済み）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（6765154125 レビュー依頼の定型文、6765180515 Codex 問題なしのみ、6765151746 Codex Review Summary（SINCE より前・接続案内））
- **重複除外**: なし
- **手順 4a 自動修正**: RC-2（📄）、RC-4（🔧）

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-2 | 6765211706 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | — | 📄 ドキュメントのみ | S | フォルダ内の一覧取得の失敗も削除失敗として続行している<br>`deleteFirestoreExportFolder` の `bucket.getFiles({ prefix })`<br>PR 本文の「削除以外の失敗は全体を止める」と食い違う<br>挙動は維持し、PR 本文・コメント・仕様書の記述を実態に合わせた |
| [x] | RC-3 | 5840508023 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot review overview（指摘 1 件の目次と変更概要）<br>リンク先 `#discussion_r4523877958` は RC-4 で評価<br>目次自体に追加の修正要求はない |
| [x] | RC-4 | 4523877958 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 削除失敗のログが全フォルダの処理後にまとめて出る<br>`deleteAndRecordFailures` / `deletePrefixesContinuingOnFailure`<br>途中で 1800 秒のタイムアウトに達すると先の失敗が記録されない<br>`onFailure` で失敗の直後にログを出すようにした |

---

**識別子**: RC-2（GitHub id: 6765211706）

**レビュワー**: Copilot

**指摘箇所**: `functions/default/src/backup/retention.ts:270`（PR トップレベル）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

🚨 **必須修正** [🔧微修正/S] — `functions/default/src/backup/retention.ts:270` の `bucket.getFiles({ prefix })` は `deleteAndRecordFailures` の catch 範囲内にあるため、一覧取得 API の失敗も削除失敗として記録され、後続 prefix の削除を続けます。PR の説明にある「一覧取得など削除以外の API 失敗は実行全体を止める」と一致しません。一覧取得と削除のエラーを分離し、一覧取得失敗は再 throw してください。

**コメント要約**: フォルダ内の一覧取得の失敗も削除失敗として続行している。<br>`deleteFirestoreExportFolder` の `bucket.getFiles({ prefix })`。<br>PR 本文の「削除以外の失敗は全体を止める」と食い違う。<br>挙動は維持し、PR 本文・コメント・仕様書の記述を実態に合わせた。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: —

**変更種別**: 📄 ドキュメントのみ

**想定工数**: S

**判断理由**: フォルダ内の一覧取得は、そのフォルダを消す処理の一部である。失敗してもメタデータは残るため翌日に再試行され、他フォルダの削除を止める理由はない。食い違いは PR 本文の書き方（全体を止めるのは tier 単位の一覧とメタデータ確認）にあるため、コードは変えずに記述を直した。ラベルは、コードの不具合ではなく記述の不一致のため `—`。

---

**識別子**: RC-3（GitHub id: 5840508023）

**レビュワー**: Copilot

**指摘箇所**: PR トップレベル（レビュー本文）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

<!-- ccr-overview-v2 -->

### 🟡 Changes recommended

Deletion failures are not logged until all folders finish processing, so a timeout during subsequent deletions or retries can leave earlier failures without the prefix, message, and code needed for diagnosis.

<details open>
<summary><strong>1 open issue</strong></summary>

- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [削除失敗を捕捉時点でログに記録する](https://github.com/nijuniinc/bokudeli-event-new/pull/2503#discussion_r4523877958) · New
</details>

<details>
<summary><strong>What changed in this PR</strong></summary>

バックアップ保持削除で、1 フォルダの削除失敗後も残りの処理を続け、原因を記録する修正です。大量の旧形式バックアップを削除する際の障害対応と、翌日の再削除を支援します。

**変更内容:**
- フォルダ単位で削除失敗を収集し、エラー詳細と失敗件数を記録します。
- Firestore export のメタデータを最後に削除し、途中失敗時の再処理を可能にします。
- 削除順序・失敗時の継続処理のテストと、運用仕様・レビュー記録を追加します。

| File | Description |
| ---- | ----------- |
| `functions/​default/​src/​backup/​retention.ts` | 削除失敗時の継続・ログ記録と、メタデータの最終削除を実装 |
| `functions/​default/​src/​backup/​backup.test.ts` | 削除順序・失敗時の継続・エラー展開のテストを追加 |
| `documents/​レビューコメント/​review-fix-2502.md` | 削除済みファイルの 404 対応に関するレビュー記録を追加 |
| `documents/​09_運営向け機能/​02_firestoreとstorageの自動バックアップ.md` | 削除失敗時の継続・ログ・再処理の仕様を追記 |
</details>

<sub>Review effort: Balanced</sub>

**コメント要約**: Copilot review overview（指摘 1 件の目次と変更概要）。<br>リンク先 `#discussion_r4523877958` は RC-4 で評価。<br>目次自体に追加の修正要求はない。

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**: リンク先のインライン指摘はインライン取得結果にあり、RC-4 で評価した。

---

**識別子**: RC-4（GitHub id: 4523877958）

**レビュワー**: Copilot

**指摘箇所**: `functions/default/src/backup/retention.ts:306`

**該当コード（レビュー時点の diff）**:

```diff
…（diff 先頭省略）
+
+/** Storage バックアップのフォルダを削除する。ファイル数が多いため deleteFiles のストリーム削除を使う */
+const deleteStorageBackupFolder = async (bucketName: string, prefix: string, dryRun: boolean): Promise<void> => {
+  if (dryRun) {
+    logger.info('Retention dry-run: would delete prefix', { bucketName, prefix })
+    return
+  }
+  try {
+    await new Storage().bucket(bucketName).deleteFiles({ prefix, force: true })
+  } catch (error) {
+    throw new PrefixDeleteError(prefix, Array.isArray(error) ? error : [error])
+  }
   logger.info('Deleted backup prefix', { bucketName, prefix })
 }
 
-const cleanupFirestoreTier = async (bucketName: string, tier: BackupTier, dryRun: boolean): Promise<void> => {
+/** 失敗したフォルダをログに残し、件数を数える */
+const deleteAndRecordFailures = async (
+  bucketName: string,
+  prefixes: string[],
+  deletePrefix: (prefix: string) => Promise<void>,
+  failedPrefixes: string[],
+): Promise<void> => {
+  const failures = await deletePrefixesContinuingOnFailure(prefixes, deletePrefix)
+  for (const { prefix, error } of failures) {
+    logger.error('Failed to delete backup prefix', { bucketName, prefix, errors: describeDeleteErrors(error) })
+    failedPrefixes.push(`${bucketName}/${prefix}`)
+  }
```

**レビュワーのコメント（原文）**:

[must] `deletePrefixesContinuingOnFailure` が対象フォルダをすべて処理するまで、捕捉した削除失敗がログに出ません。後続フォルダの大量削除やリトライ中に実行上限の 1800 秒に達すると、先に失敗した prefix・message・code が記録されず、原因を追跡できません。削除コールバック内で失敗を捕捉した時点でログを出し、再 throw して既存の継続処理と失敗件数の集計を維持してください。

**コメント要約**: 削除失敗のログが全フォルダの処理後にまとめて出る。<br>`deleteAndRecordFailures` / `deletePrefixesContinuingOnFailure`。<br>途中で 1800 秒のタイムアウトに達すると先の失敗が記録されない。<br>`onFailure` で失敗の直後にログを出すようにした。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 本 PR の目的は失敗の原因を残すことであり、本番の初回は旧形式約 870 件と Storage の削除が重なるため、タイムアウトであとから記録が失われる可能性は無視できない。`deletePrefixesContinuingOnFailure` に `onFailure` を追加し、失敗の直後に ERROR を出すようにした。テストで「失敗の通知が次のフォルダの削除より前」であることを確認する。評価は Copilot の [must] に対し、通常の実行では記録されるため 🟡 とした。
