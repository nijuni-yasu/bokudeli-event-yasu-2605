# ブランチ feat/820 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 新規の非同期関数に戻り値の型が無い<br>`storageImageCopy.ts` の `copyStorageImageWithOriginal` と `storageImageResize.ts` の `markOnly`<br>チェックリスト「関数の戻り値の型が明示されているか」に反する<br>`Promise<void>` を明示した |
| [x] | RC-2 | なし | 👌 修正不要 | — | — | — | 👀 確認のみ | — | 固定パスに上書きする画像の URL にバージョンが付いていない<br>`imageResizeTargets.ts` の `PUBLIC_CACHE_CONTROL`（`max-age=3600`）<br>差し替え後、最大 1 時間は古い画像がキャッシュから表示されうる<br>設計で max-age を 1 時間に抑えると決定済み。URL のバージョン付与は #2303 で扱う |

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
