# ブランチ feat/820 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 新規の非同期関数に戻り値の型が無い<br>`storageImageCopy.ts` の `copyStorageImageWithOriginal` と `storageImageResize.ts` の `markOnly`<br>チェックリスト「関数の戻り値の型が明示されているか」に反する<br>`Promise<void>` を明示した |
| [x] | RC-2 | なし | 👌 修正不要 | — | — | — | 👀 確認のみ | — | 固定パスに上書きする画像の URL にバージョンが付いていない<br>`imageResizeTargets.ts` の `PUBLIC_CACHE_CONTROL`（`max-age=3600`）<br>差し替え後、最大 1 時間は古い画像がキャッシュから表示されうる<br>設計で max-age を 1 時間に抑えると決定済み。URL のバージョン付与は #2303 で扱う |
| [x] | RC-3 | 6764558098 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ | 🔧 微修正 | S | リサイズ不要の画像に差し替えると、前の世代の元画像が `_originals/` に残る<br>`storageImageResize.ts` の `markOnly` 経路（上限内・非対応形式など）<br>コピー処理で本体と別の画像がセットで複製され、元画像からの再生成で別の画像に戻る<br>`markOnly` で、本体の作成時刻より前に退避された元画像を世代条件付きで削除した |
| [x] | RC-4 | 6764558098 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | 元画像のコピーに世代条件が無く、古い世代の処理が遅れると退避先を上書きしうるという指摘<br>`storageImageResize.ts` の `sourceFile.copy`<br>実際は `sourceFile` を世代固定で読んでおり、上書きされた世代はバケットから消えるため、遅れたコピーは 404 で失敗する<br>退避先が古い世代で上書きされることはないため修正不要。理由をコードコメントに追記した |
| [x] | RC-5 | 6764558098 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 再エンコード後の保存でアップロード時の contentType を優先している<br>`storageImageResize.ts` の `file.save`。`uploadAlbumImage` は空の type で `application/octet-stream` を付ける<br>画像バイト列と MIME type が食い違いうる<br>出力形式から決めた MIME type（`getImageMimeType`）で保存するようにした |
| [x] | RC-6 | 4523530273 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ | 🔧 微修正 | S | リサイズ済み画像をリサイズ不要の画像に差し替えると、旧元画像が残る<br>`storageImageResize.ts:94` の `markOnly` 分岐。削除トリガーも本体が存在するため消さない<br>イベント複製やメニュースナップショットで本体と別の元画像がコピーされる<br>RC-3 と同じ修正（`markOnly` で古い世代の退避を削除）で解消した |
| [x] | RC-7 | 4523530260 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 元画像の退避コピーで Firebase のダウンロードトークンも引き継がれる<br>`storageImageResize.ts:110` の `sourceFile.copy`<br>公開画像のメタデータから得たトークンで、Rules 上は非公開の `_originals/`（EXIF・位置情報が残る）を読める<br>退避コピー時に customMetadata から `firebaseStorageDownloadTokens` を除いた |
| [x] | RC-8 | 4523530280 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📑 仕様書, 🐛 実害 | 🔧 微修正 | S | `image/png` としてアップロードされた APNG を静止画として扱い、縮小でアニメーションが失われる<br>`utils/image.ts:56` の `inspectImage`。sharp の `pages` は APNG に対応しない<br>チャット添付等の APNG が通常の PNG に上書きされる（仕様では APNG は対象外）<br>PNG のチャンクを走査し、IDAT より前に acTL があれば APNG と判定するようにした |

---

## 評価セッション（2026-11-10 18:57・shokujii-code-review）

- **評価日時**: 2026-11-10 18:57 JST
- **評価者**: Claude Code（`/shokujii-code-review`）
- **ブランチ名**: `feat/820`
- **PR**: 未作成
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 新規の非同期関数に戻り値の型が無い<br>`storageImageCopy.ts` の `copyStorageImageWithOriginal` と `storageImageResize.ts` の `markOnly`<br>チェックリスト「関数の戻り値の型が明示されているか」に反する<br>`Promise<void>` を明示した |
| [x] | RC-2 | なし | 👌 修正不要 | — | — | — | 👀 確認のみ | — | 固定パスに上書きする画像の URL にバージョンが付いていない<br>`imageResizeTargets.ts` の `PUBLIC_CACHE_CONTROL`（`max-age=3600`）<br>差し替え後、最大 1 時間は古い画像がキャッシュから表示されうる<br>設計で max-age を 1 時間に抑えると決定済み。URL のバージョン付与は #2303 で扱う |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `functions/default/src/storageImageResize.ts:48`, `functions/default/src/utils/storageImageCopy.ts:16`

**該当コード（レビュー時点の diff）**:

```diff
+    const markOnly = async (reason: string) => {
+export const copyStorageImageWithOriginal = async (bucket: Bucket, srcPath: string, destPath: string) => {
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: `copyStorageImageWithOriginal` と `markOnly` の戻り値の型が明示されていない → `Promise<void>` を明示する

**コメント要約**: 新規の非同期関数に戻り値の型が無い。`storageImageCopy.ts` の `copyStorageImageWithOriginal` と `storageImageResize.ts` の `markOnly`。チェックリスト「関数の戻り値の型が明示されているか」に反する。`Promise<void>` を明示した。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 規約どおり。修正方針が一意で S のため、手順 3b で自動修正した。

---

**識別子**: RC-2（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `functions/default/src/utils/imageResizeTargets.ts:10`

**該当コード（レビュー時点の diff）**:

```diff
+/** 公開画像。固定パスに上書きされるため、差し替えが遅れないよう 1 時間に留める */
+const PUBLIC_CACHE_CONTROL = 'public, max-age=3600'
```

**レビュワーのコメント（原文）**:

👌 **修正不要**: 固定パスに上書きする画像に cacheControl を付けたが、表示 URL にバージョンが付いていない（チェックリスト「アセット管理」）→ 設計で max-age を 1 時間に抑えると決定済みで、URL のバージョン付与は #2303 で扱うため対応不要

**コメント要約**: 固定パスに上書きする画像の URL にバージョンが付いていない。`imageResizeTargets.ts` の `PUBLIC_CACHE_CONTROL`（`max-age=3600`）。差し替え後、最大 1 時間は古い画像がキャッシュから表示されうる。設計で max-age を 1 時間に抑えると決定済みで、URL のバージョン付与は #2303 で扱う。

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**: 設計インタビュー（Q10）で、キャッシュバスティングは Firestore に画像の更新日時が無いため別途再設計（#2303）とし、本 PR では max-age を 1 時間に抑えると決めた。以前は `private, max-age=0` で毎回取得しており、1 時間の遅延は許容範囲と判断した。

---

## 評価セッション（2026-11-10 19:11・review-comments-evaluate）

- **評価日時**: 2026-11-10 19:11 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/820`
- **PR**: #2501
- **REVIEW_REQUEST_SINCE**: 2026-11-10T10:01:09Z（partial: false）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（6764452867 レビュー依頼の定型文 / 6764453102 Codex Review Summary（状態表示と接続案内のみ） / 5840020971 Codex レビュー本文（接続案内のみ））
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-3 | 6764558098 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ | 🔧 微修正 | S | リサイズ不要の画像に差し替えると、前の世代の元画像が `_originals/` に残る<br>`storageImageResize.ts` の `markOnly` 経路（上限内・非対応形式など）<br>コピー処理で本体と別の画像がセットで複製され、元画像からの再生成で別の画像に戻る<br>`markOnly` で、本体の作成時刻より前に退避された元画像を世代条件付きで削除した |
| [x] | RC-4 | 6764558098 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | 元画像のコピーに世代条件が無く、古い世代の処理が遅れると退避先を上書きしうるという指摘<br>`storageImageResize.ts` の `sourceFile.copy`<br>実際は `sourceFile` を世代固定で読んでおり、上書きされた世代はバケットから消えるため、遅れたコピーは 404 で失敗する<br>退避先が古い世代で上書きされることはないため修正不要。理由をコードコメントに追記した |
| [x] | RC-5 | 6764558098 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 再エンコード後の保存でアップロード時の contentType を優先している<br>`storageImageResize.ts` の `file.save`。`uploadAlbumImage` は空の type で `application/octet-stream` を付ける<br>画像バイト列と MIME type が食い違いうる<br>出力形式から決めた MIME type（`getImageMimeType`）で保存するようにした |
| [x] | RC-6 | 4523530273 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ | 🔧 微修正 | S | リサイズ済み画像をリサイズ不要の画像に差し替えると、旧元画像が残る<br>`storageImageResize.ts:94` の `markOnly` 分岐。削除トリガーも本体が存在するため消さない<br>イベント複製やメニュースナップショットで本体と別の元画像がコピーされる<br>RC-3 と同じ修正（`markOnly` で古い世代の退避を削除）で解消した |
| [x] | RC-7 | 4523530260 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 元画像の退避コピーで Firebase のダウンロードトークンも引き継がれる<br>`storageImageResize.ts:110` の `sourceFile.copy`<br>公開画像のメタデータから得たトークンで、Rules 上は非公開の `_originals/`（EXIF・位置情報が残る）を読める<br>退避コピー時に customMetadata から `firebaseStorageDownloadTokens` を除いた |
| [x] | RC-8 | 4523530280 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📑 仕様書, 🐛 実害 | 🔧 微修正 | S | `image/png` としてアップロードされた APNG を静止画として扱い、縮小でアニメーションが失われる<br>`utils/image.ts:56` の `inspectImage`。sharp の `pages` は APNG に対応しない<br>チャット添付等の APNG が通常の PNG に上書きされる（仕様では APNG は対象外）<br>PNG のチャンクを走査し、IDAT より前に acTL があれば APNG と判定するようにした |

---

**識別子**: RC-3（GitHub id: 6764558098）

**レビュワー**: Copilot

**指摘箇所**: PR トップレベル（Copilot 会話コメント。`functions/default/src/storageImageResize.ts:92-94`）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

- 🚨 `functions/default/src/storageImageResize.ts:92-94`：同じパスを上限内画像・非対応形式などへ差し替えると `markOnly` で終了し、以前の世代の `_originals/<path>` が残ります。その後の `copyStorageImageWithOriginal` が新しい本体と古い元画像を一緒にコピーするため、新世代に対応しない退避画像を世代安全に削除してください。

**コメント要約**: リサイズ不要の画像に差し替えると、前の世代の元画像が `_originals/` に残る。`storageImageResize.ts` の `markOnly` 経路（上限内・非対応形式など）。コピー処理で本体と別の画像がセットで複製され、元画像からの再生成で別の画像に戻る。`markOnly` で、本体の作成時刻より前に退避された元画像を世代条件付きで削除した。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 💾 データ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 妥当。マーカーだけ付ける世代では本体そのものが元画像なので、前の世代の退避は不整合になる。`deleteStaleOriginalImage` を追加し、元画像の更新日時が本体の `timeCreated` 以前のときだけ `ifGenerationMatch` 付きで削除する。RC-6 と同じ指摘。

---

**識別子**: RC-4（GitHub id: 6764558098）

**レビュワー**: Copilot

**指摘箇所**: PR トップレベル（Copilot 会話コメント。`functions/default/src/storageImageResize.ts:109-110`）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

- 🚨 `functions/default/src/storageImageResize.ts:109-110`：元画像コピーには世代条件がありません。世代 A の処理が世代 B の退避後に遅れて実行されると、A が `_originals/` を上書きし、その後 A の本体保存が 412 で失敗しても退避画像だけ古い状態になります。退避先も古い世代で上書きされないよう保護してください。

**コメント要約**: 元画像のコピーに世代条件が無く、古い世代の処理が遅れると退避先を上書きしうるという指摘。`storageImageResize.ts` の `sourceFile.copy`。実際は `sourceFile` を世代固定で読んでおり、上書きされた世代はバケットから消えるため、遅れたコピーは 404 で失敗する。退避先が古い世代で上書きされることはないため修正不要。理由をコードコメントに追記した。

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**: `bucket.file(name, { generation })` でコピー元の世代を固定している。Firebase の既定バケットはバージョニング無効のため、新しい世代のアップロード時点で古い世代は削除され、古い世代を指定したコピーは 404 になる。よって世代 A の遅延処理が世代 B の退避を上書きすることはない。誤解を防ぐため、コピー箇所のコメントにこの前提を追記した。

---

**識別子**: RC-5（GitHub id: 6764558098）

**レビュワー**: Copilot

**指摘箇所**: PR トップレベル（Copilot 会話コメント。`functions/default/src/storageImageResize.ts:113-118`）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

- 🟡 `functions/default/src/storageImageResize.ts:113-118`：再エンコード形式は `plan.format` で決まりますが、保存時はアップロード時の `contentType` を優先します。`uploadAlbumImage` は `File.type` が空の場合 `application/octet-stream` を設定するため、画像バイト列と MIME type が不一致になりえます。出力形式に対応する MIME type を保存するのが安全です。

**コメント要約**: 再エンコード後の保存でアップロード時の contentType を優先している。`storageImageResize.ts` の `file.save`。`uploadAlbumImage` は空の type で `application/octet-stream` を付ける。画像バイト列と MIME type が食い違いうる。出力形式から決めた MIME type（`getImageMimeType`）で保存するようにした。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 妥当。再エンコード後の実データは `plan.format` で決まるので、contentType もそれに合わせるのが正しい。チャット添付はアップロード時点で `image/*` に限定されており、形式が一致するため Firestore の `content_type` とのずれも生じない。

---

**識別子**: RC-6（GitHub id: 4523530273）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `functions/default/src/storageImageResize.ts:94`

**該当コード（レビュー時点の diff）**:

```diff
…（diff 先頭省略・15 行）
+  shouldReplaceWithOptimized,
+} from './utils/storageImageResizePlan.js'
+
+const logger = createModuleLogger('storageImageResize')
+
+const hasErrorCode = (error: unknown, code: number): boolean =>
+  typeof error === 'object' && error != null && 'code' in error && error.code === code
+
+/**
+ * 対象パスの画像を同じパスに上書きリサイズし、元画像を `_originals/` に退避する。
+ * 対象・上限・cacheControl は utils/imageResizeTargets.ts。仕様: documents/実装メモ/Storage画像のリサイズ.md
+ *
+ * 1 つの処理（リサイズ）をパスごとの設定値で動かすため、1 関数にまとめている（README の Storage トリガー方針参照）。
+ * 上書き保存で再発火するが、customMetadata の処理済みマーカーで即 return する。
+ */
+export const resizeStorageImage = onObjectFinalized(
+  // 1 枚最大 10MB（チャット添付）をデコードするため、メモリに対して同時実行数を絞る
+  { region: 'asia-northeast1', memory: '2GiB', cpu: 1, concurrency: 4, timeoutSeconds: 120 },
+  async (event) => {
+    const object = event.data
+    const target = findImageResizeTarget(object.name)
+    if (target == null || object.metadata?.[IMAGE_PROCESSED_METADATA_KEY] === IMAGE_PROCESSED_VERSION) {
+      // 対象外・処理済みは頻繁に起きるのでログを出さない
+      return
+    }
+
+    const bucket = getStorage().bucket(object.bucket)
+    // 処理中に再アップロードされた場合に古い内容で上書きしないよう、世代を固定して読み書きする
+    const sourceFile = bucket.file(object.name, { generation: object.generation })
+    const file = bucket.file(object.name)
+    const processedMetadata = { ...object.metadata, [IMAGE_PROCESSED_METADATA_KEY]: IMAGE_PROCESSED_VERSION }
+    const logContext = { path: object.name, kind: target.kind, generation: object.generation }
+
+    const markOnly = async (reason: string): Promise<void> => {
+      try {
+        await file.setMetadata(
+          { cacheControl: target.cacheControl, metadata: processedMetadata },
+          { ifGenerationMatch: object.generation, ifMetagenerationMatch: object.metageneration },
+        )
+      } catch (error) {
+        if (hasErrorCode(error, 412)) {
+          logger.info('Object changed during processing; skipped marking', logContext)
+          return
+        }
+        throw error
+      }
+      logger.info('Marked image without rewriting', { ...logContext, reason })
+    }
+
+    if (isSkippedImageContentType(object.contentType)) {
+      await markOnly('skippedContentType')
+      return
+    }
+
+    let imageBuffer: Buffer
+    try {
+      const [buffer] = await sourceFile.download()
+      imageBuffer = buffer
+    } catch (error) {
+      if (hasErrorCode(error, 404)) {
+        logger.info('Object no longer exists', logContext)
+        return
+      }
+      throw error
+    }
+
+    let inspection: ImageInspection
+    try {
+      inspection = await inspectImage(imageBuffer)
+    } catch (error) {
+      // 画像として読めないファイルは書き換えない。backfill で毎回拾わないようマーカーだけ付ける
+      logger.warn('Failed to read image; leaving it as is', { ...logContext, error })
+      await markOnly('unreadable')
+      return
+    }
+
+    const plan = planImageProcessing({ inspection, byteSize: object.size, maxSize: target.maxSize })
+    if (plan.action === 'markOnly') {
+      await markOnly(plan.reason)
+      return
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  リサイズ不要な画像への差し替え時に旧元画像を残さない**

一度リサイズされたカバーやメニュー画像 A を、上限以下かつ 1MB 以下の別画像 B に同じパスで差し替えると、この分岐はマーカーだけを更新し、`_originals/` に A を残します。削除トリガーも本体 B が存在するため A を削除しません。その後 `copyStorageImageWithOriginal` を使うイベント複製やメニュースナップショットでは、本体 B と元画像 A がセットでコピーされ、仕様にある元画像からの再生成で別の画像に戻ってしまいます。リサイズ不要の新規世代についても、退避画像との対応を確認して旧世代の退避を削除するなど、現在の本体と一致する状態を維持してください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**: リサイズ済み画像をリサイズ不要の画像に差し替えると、旧元画像が残る。`storageImageResize.ts:94` の `markOnly` 分岐。削除トリガーも本体が存在するため消さない。イベント複製やメニュースナップショットで本体と別の元画像がコピーされる。RC-3 と同じ修正（`markOnly` で古い世代の退避を削除）で解消した。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 💾 データ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-3 と同じ不具合（別レビュワー）。Codex は P2 だが、元画像を正しく残すという本 PR の前提（設計 Q4）を壊すデータ不整合のため 🚨 とした。

---

**識別子**: RC-7（GitHub id: 4523530260）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `functions/default/src/storageImageResize.ts:110`

**該当コード（レビュー時点の diff）**:

```diff
…（diff 先頭省略・31 行）
+  // 1 枚最大 10MB（チャット添付）をデコードするため、メモリに対して同時実行数を絞る
+  { region: 'asia-northeast1', memory: '2GiB', cpu: 1, concurrency: 4, timeoutSeconds: 120 },
+  async (event) => {
+    const object = event.data
+    const target = findImageResizeTarget(object.name)
+    if (target == null || object.metadata?.[IMAGE_PROCESSED_METADATA_KEY] === IMAGE_PROCESSED_VERSION) {
+      // 対象外・処理済みは頻繁に起きるのでログを出さない
+      return
+    }
+
+    const bucket = getStorage().bucket(object.bucket)
+    // 処理中に再アップロードされた場合に古い内容で上書きしないよう、世代を固定して読み書きする
+    const sourceFile = bucket.file(object.name, { generation: object.generation })
+    const file = bucket.file(object.name)
+    const processedMetadata = { ...object.metadata, [IMAGE_PROCESSED_METADATA_KEY]: IMAGE_PROCESSED_VERSION }
+    const logContext = { path: object.name, kind: target.kind, generation: object.generation }
+
+    const markOnly = async (reason: string): Promise<void> => {
+      try {
+        await file.setMetadata(
+          { cacheControl: target.cacheControl, metadata: processedMetadata },
+          { ifGenerationMatch: object.generation, ifMetagenerationMatch: object.metageneration },
+        )
+      } catch (error) {
+        if (hasErrorCode(error, 412)) {
+          logger.info('Object changed during processing; skipped marking', logContext)
+          return
+        }
+        throw error
+      }
+      logger.info('Marked image without rewriting', { ...logContext, reason })
+    }
+
+    if (isSkippedImageContentType(object.contentType)) {
+      await markOnly('skippedContentType')
+      return
+    }
+
+    let imageBuffer: Buffer
+    try {
+      const [buffer] = await sourceFile.download()
+      imageBuffer = buffer
+    } catch (error) {
+      if (hasErrorCode(error, 404)) {
+        logger.info('Object no longer exists', logContext)
+        return
+      }
+      throw error
+    }
+
+    let inspection: ImageInspection
+    try {
+      inspection = await inspectImage(imageBuffer)
+    } catch (error) {
+      // 画像として読めないファイルは書き換えない。backfill で毎回拾わないようマーカーだけ付ける
+      logger.warn('Failed to read image; leaving it as is', { ...logContext, error })
+      await markOnly('unreadable')
+      return
+    }
+
+    const plan = planImageProcessing({ inspection, byteSize: object.size, maxSize: target.maxSize })
+    if (plan.action === 'markOnly') {
+      await markOnly(plan.reason)
+      return
+    }
+
+    const optimized = await optimizeImage(imageBuffer, target.maxSize, plan.format)
+    if (
+      !shouldReplaceWithOptimized({
+        needsResize: plan.needsResize,
+        originalByteSize: object.size,
+        optimizedByteSize: optimized.length,
+      })
+    ) {
+      await markOnly('notSmaller')
+      return
+    }
+
+    // 元画像を先に退避する。上書きに失敗しても、次の世代の処理で退避し直される
+    await sourceFile.copy(bucket.file(getOriginalImageStoragePath(object.name)))
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P1 Badge](https://img.shields.io/badge/P1-orange?style=flat)</sub></sub>  元画像の退避時にダウンロードトークンを除去する**

Firebase クライアントからアップロードされ、`firebaseStorageDownloadTokens` が付いた画像では、このコピーがトークンも `_originals/` に引き継ぎます。[Cloud Storage のコピーは元の編集可能なメタデータを継承](https://docs.cloud.google.com/storage/docs/json_api/v1/objects/copy)し、[Firebase のトークン付き URL は認証なしで共有可能](https://firebase.google.com/docs/storage/admin/start#get_a_shareable_download_url)です。公開画像は `storage.rules` で誰でもメタデータを取得できるため、そのトークンと予測可能な退避先パスから、Rules 上は非公開の元画像にもアクセスできます。結果として、リサイズ時に除去した位置情報などの EXIF も取得できてしまいます。退避コピーではダウンロードトークンを明示的に除去してください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**: 元画像の退避コピーで Firebase のダウンロードトークンも引き継がれる。`storageImageResize.ts:110` の `sourceFile.copy`。公開画像のメタデータから得たトークンで、Rules 上は非公開の `_originals/`（EXIF・位置情報が残る）を読める。退避コピー時に customMetadata から `firebaseStorageDownloadTokens` を除いた。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 妥当（P1）。`communities/**` 等は `allow read: if true` なのでクライアントから `getMetadata` でトークンを取得でき、トークン付き URL は Rules を通らない。退避先パスは予測可能なため、非公開のはずの元画像を取得できてしまう。`buildOriginalImageCustomMetadata` でトークンを除き、copy の宛先 metadata として渡すようにした。本体側（公開画像）のトークンは従来どおり残す。

---

**識別子**: RC-8（GitHub id: 4523530280）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `functions/default/src/utils/image.ts:56`

**該当コード（レビュー時点の diff）**:

```diff
@@ -30,3 +30,59 @@ export const resizeImage = async (imageBuffer: Buffer, size: number): Promise<Bu
   const thumbnailImage = image.resize(options)
   return await thumbnailImage.toBuffer()
 }
+
+export type OptimizableImageFormat = 'jpeg' | 'png' | 'webp'
+
+export type ImageInspection = {
+  /** sharp が判定した形式（例: 'jpeg' / 'png' / 'webp' / 'gif'） */
+  format: string
+  width: number
+  height: number
+  /** 複数フレーム（アニメーション GIF / WebP 等） */
+  isAnimated: boolean
+}
+
+/**
+ * 画像の形式・寸法・アニメーション有無を調べる。
+ * @throws Error 画像として読めない場合
+ */
+export const inspectImage = async (imageBuffer: Buffer): Promise<ImageInspection> => {
+  const metadata = await sharp(imageBuffer).metadata()
+  return {
+    format: metadata.format,
+    // width / height は EXIF Orientation を反映しないため、反映後の寸法を使う
+    width: metadata.autoOrient.width,
+    height: metadata.autoOrient.height,
+    isAnimated: (metadata.pages ?? 1) > 1,
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  PNG としてアップロードされた APNG も実データから判別する**

`image/png` としてアップロードされた APNG は contentType の除外を通過しますが、[sharp の `metadata().pages` が対応する形式に APNG は含まれない](https://sharp.pixelplumbing.com/api-input/#metadata)ため、この判定では静止画として扱われます。その結果、長辺が上限を超える APNG などが `optimizeImage` で通常の PNG に上書きされ、アニメーションが失われます。特にチャット添付は `ChatMessage.ts` と `storage.rules` で `image/png` を許可しているため、この入力が処理対象になります。仕様どおり APNG を書き換えないよう、PNG の `acTL` チャンクなどを調べて、MIME 型や `pages` だけでは検出できないアニメーションも除外してください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**: `image/png` としてアップロードされた APNG を静止画として扱い、縮小でアニメーションが失われる。`utils/image.ts:56` の `inspectImage`。sharp の `pages` は APNG に対応しない。チャット添付等の APNG が通常の PNG に上書きされる（仕様では APNG は対象外）。PNG のチャンクを走査し、IDAT より前に acTL があれば APNG と判定するようにした。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📑 仕様書, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 妥当。仕様（実装メモ §3、チャット仕様 §10-5）で APNG は書き換えないとしている。contentType の除外だけでは `image/png` で上がった APNG を拾えない。`isAnimatedPng` を追加し、テストで acTL を差し込んだ PNG を判定できることを確認した。
