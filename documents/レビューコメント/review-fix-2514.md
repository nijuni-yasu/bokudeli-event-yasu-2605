# ブランチ fix/2514 レビュー記録

**記載方針**: レビュワーのコメントは **原文**のまま（GitHub `body`。先頭の `>` 引用は依頼文のエコーなので除く）。**該当コード**は GitHub の `diff_hunk`。評価・ステータス・PRスコープ・ラベル・変更種別・想定工数は `/review-comments-evaluate` と同じ語彙を使う。

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 6168383453 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot overview。未解決 1 件として RC-2 のインライン指摘へのリンクを載せている<br>リンク先 `#discussion_r4783630465` は RC-2 として評価・対応済み<br>目次自体に追加の修正要求は無い<br>コード変更は不要 |
| [x] | RC-2 | 4783630465 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 💾 データ | 🔧 微修正 | S | 並列コピーの `Promise.all` は 1 件の失敗で先に返り、残りのコピーを待たない<br>`functions/default/src/backup/storageCopy.ts` の `copyFilesInParallel`（指摘は `scheduled.ts:15`）<br>残りのコピーが、60 秒後の Scheduler の再試行（同じ prefix の削除と再コピー）と重なり得る<br>`Promise.allSettled` で全件の終了を待ってから最初のエラーを投げる `waitAllThenThrow` に替え、テストを足した |

---

## 評価セッション（2026-12-03 20:02・review-comments-evaluate）

- **評価日時**: 2026-12-03 20:02 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `fix/2514`
- **PR**: https://github.com/nijuniinc/bokudeli-event-new/pull/2515
- **対象**: `REVIEW_REQUEST_SINCE` = 2026-12-03T10:51:38Z 以降のコメント
- **partial**: true（watcher の判定。Codex は「Didn't find any major issues」のみで具体指摘なし）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（7375875529 レビュー依頼の定型文 / 7375876482 Codex Review Summary の状態表のみ / 7375906357 Codex 問題なしのみ）
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 6168383453 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot overview。未解決 1 件として RC-2 のインライン指摘へのリンクを載せている<br>リンク先 `#discussion_r4783630465` は RC-2 として評価・対応済み<br>目次自体に追加の修正要求は無い<br>コード変更は不要 |
| [x] | RC-2 | 4783630465 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 💾 データ | 🔧 微修正 | S | 並列コピーの `Promise.all` は 1 件の失敗で先に返り、残りのコピーを待たない<br>`functions/default/src/backup/storageCopy.ts` の `copyFilesInParallel`（指摘は `scheduled.ts:15`）<br>残りのコピーが、60 秒後の Scheduler の再試行（同じ prefix の削除と再コピー）と重なり得る<br>`Promise.allSettled` で全件の終了を待ってから最初のエラーを投げる `waitAllThenThrow` に替え、テストを足した |

---

**識別子**: RC-1（GitHub id: 6168383453）

**レビュワー**: Copilot（copilot-pull-request-reviewer）

**指摘箇所**: PR トップレベル（review overview）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

<!-- ccr-overview-v2 -->

### 🟡 Changes recommended

`Promise.all` can fail before remaining copies finish, allowing delayed writes to race with the next scheduled run’s deletion and re-copying of the same backup prefix.

<details open>
<summary><strong>1 open issue</strong></summary>

- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/high-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/high-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/high-v2-light.png" alt="High severity" width="62" height="18" align="texttop"></picture> [コピー失敗時も全リクエストの完了を待つ](https://github.com/nijuniinc/bokudeli-event-new/pull/2515#discussion_r4783630465) · New
</details>

<details>
<summary><strong>What changed in this PR</strong></summary>

一時的な GCS エラーによるバックアップ欠落を防ぐため、API 呼び出しと定期実行の両方に再試行を設定する PR です。

**Changes:**
- Storage クライアントに `RetryAlways` を設定します。
- バックアップ用の Scheduled Functions 6本に最大2回の再試行を設定します。
- 設定のテストと運用仕様を追加します。

| File | Description |
| ---- | ----------- |
| `functions/​default/​src/​backup/​storageCopy.ts` | 再試行設定付き Storage クライアントを導入 |
| `functions/​default/​src/​backup/​scheduled.ts` | バックアップ実行の再試行回数・待機時間を設定 |
| `functions/​default/​src/​backup/​backupRetry.test.ts` | クライアントと6関数の再試行設定を検証 |
| `documents/​09_運営向け機能/​02_firestoreとstorageの自動バックアップ.md` | 障害の経緯と再試行方針を追記 |
</details>

<sub>Review effort: Balanced</sub>

**コメント要約**: Copilot overview で、未解決 1 件として RC-2 のインライン指摘へのリンクを載せている。リンク先 `#discussion_r4783630465` は RC-2 として評価・対応済みである。目次自体に追加の修正要求は無く、コード変更は不要。

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**: リンク先はインライン取得結果にあり、RC-2 で評価・対応した。目次自体に修正要求は無い。

---

**識別子**: RC-2（GitHub id: 4783630465）

**レビュワー**: Copilot

**指摘箇所**: `functions/default/src/backup/scheduled.ts:15`（修正対象は `functions/default/src/backup/storageCopy.ts` の `copyFilesInParallel`）

**該当コード（レビュー時点の diff）**:

```diff
@@ -3,11 +3,16 @@ import { exportFirestore } from './firestoreExport.js'
 import { runBackupRetentionCleanup } from './retention.js'
 import { copyDefaultStorageBucket } from './storageCopy.js'
 
+// GCS / Firestore の一時的なエラーで失敗した日は、Cloud Scheduler が 2 回までやり直す（#2514）。
+// Scheduler の応答待ち上限は timeoutSeconds と同じ 1800 秒なので、前の実行と重ならない。
+// 保持期間の削除は当日分の未完了の実行を飛ばすため、再試行中のコピーは消されない。
 const BACKUP_SCHEDULE_OPTIONS = {
   region: 'asia-northeast1' as const,
   timeZone: 'Asia/Tokyo',
   memory: '2GiB' as const,
   timeoutSeconds: 1800,
+  retryCount: 2,
+  minBackoffSeconds: 60,
```

**レビュワーのコメント（原文）**:

[must] `copyFilesInParallel()` の `Promise.all` は、1件が失敗すると残りのコピーを待たずに失敗を返します。残りのリクエストや再試行が60秒以上続く場合、Scheduler の次の実行による同じ prefix の削除・再コピーと競合し、完了済みのバックアップへ遅延書き込みが起き得ます。`storageCopy.ts:47–52` を `Promise.allSettled` に変更し、全コピーの終了を待ってからエラーを伝播してください（`attemptDeadline` の一致では早期失敗時の競合を防げません）。

**コメント要約**: 並列コピーの `Promise.all` は 1 件の失敗で先に返り、残りのコピーを待たない。修正対象は `storageCopy.ts` の `copyFilesInParallel` で、指摘は `scheduled.ts:15` に付いている。残りのコピーが、60 秒後の Scheduler の再試行（同じ prefix の削除と再コピー）と重なり得る。`Promise.allSettled` で全件の終了を待ってから最初のエラーを投げる `waitAllThenThrow` に替え、テストを足した。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 💾 データ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 指摘どおり、`Promise.all` は 1 件目の失敗で返る。`RetryAlways` にしたことで、残りのコピーは関数が失敗を返した後も再試行を続け得る。その書き込みが、60 秒後に始まる Scheduler の再試行（`runPrefix` の削除とコピーのやり直し）と重なる。`scheduled.ts` のコメント「前の実行と重ならない」も、この場合は成り立たない。ただ、書き込まれるのは同じ元ファイルの同じパスへのコピーなので、中身が壊れるおそれは小さい。起き得るのは、削除後に残ったファイルや、元で消えたファイルが戻る程度である。そのため評価は 🚨 ではなく 🟡 とした。修正は 1 ファイル数行で方針も一つに決まるので、自動修正の対象とした。`waitAllThenThrow` を追加し、先に失敗しても残りの完了を待つことをテストで確かめる。`scheduled.ts` のコメントと仕様書 §5.6.7 も合わせて直した。
