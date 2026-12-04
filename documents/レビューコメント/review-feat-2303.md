# ブランチ feat/2303 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4796757410 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Functions が Hosting より先に反映されると、旧クライアントがアルバムをバージョンなし URL で 1 年キャッシュする<br>functions/default/src/utils/imageResizeTargets.ts の communityAlbumItem<br>影響はデプロイの間の旧クライアントと開きっぱなしの旧タブだけ。新クライアントは &v=updated_at 付きの別 URL を使い、旧キャッシュを参照しない<br>アルバム画像を出す経路はすべてバージョン付きであることを確認したため修正不要 |
| [x] | RC-2 | 6185053764 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot の overview。指摘は RC-1 の 1 件だけ<br>imageResizeTargets.ts のアルバムの cacheControl<br>内容は RC-1 と同じ<br>RC-1 と同じ理由で修正不要 |

---

## 評価セッション（2026-12-04 16:42・review-comments-evaluate）

- **評価日時**: 2026-12-04 16:42 JST
- **評価者**: Claude Code（`/review-comments-evaluate`）
- **ブランチ名**: `feat/2303`
- **PR**: #2528
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（Codex の問題なしサマリ 2 件、レビュー依頼の定型文 1 件）
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4796757410 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Functions が Hosting より先に反映されると、旧クライアントがアルバムをバージョンなし URL で 1 年キャッシュする<br>functions/default/src/utils/imageResizeTargets.ts の communityAlbumItem<br>影響はデプロイの間の旧クライアントと開きっぱなしの旧タブだけ。新クライアントは &v=updated_at 付きの別 URL を使い、旧キャッシュを参照しない<br>アルバム画像を出す経路はすべてバージョン付きであることを確認したため修正不要 |
| [x] | RC-2 | 6185053764 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot の overview。指摘は RC-1 の 1 件だけ<br>imageResizeTargets.ts のアルバムの cacheControl<br>内容は RC-1 と同じ<br>RC-1 と同じ理由で修正不要 |

---

**識別子**: RC-1（GitHub id: 4796757410）

**レビュワー**: Copilot

**指摘箇所**: `functions/default/src/utils/imageResizeTargets.ts:82`

**該当コード（レビュー時点の diff）**:

```diff
@@ -49,49 +54,50 @@ const IMAGE_RESIZE_TARGETS: readonly (ImageResizeTarget & { pattern: RegExp })[]
     kind: 'eventCover',
     pattern: new RegExp(`^communities/${SEGMENT}/events/${SEGMENT}/cover$`),
     maxSize: 1600,
-    cacheControl: PUBLIC_CACHE_CONTROL,
+    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
   },
   {
     kind: 'eventMenuImage',
     pattern: new RegExp(`^communities/${SEGMENT}/events/${SEGMENT}/menus/${SEGMENT}/image$`),
     maxSize: 800,
-    cacheControl: PUBLIC_CACHE_CONTROL,
+    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
   },
   {
     kind: 'communityIcon',
     pattern: new RegExp(`^communities/${SEGMENT}/community/icon$`),
     maxSize: 400,
-    cacheControl: PUBLIC_CACHE_CONTROL,
+    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
   },
   {
     kind: 'communityCover',
     pattern: new RegExp(`^communities/${SEGMENT}/community/cover$`),
     maxSize: 1600,
-    cacheControl: PUBLIC_CACHE_CONTROL,
+    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
   },
   {
     kind: 'communityAlbumItem',
     pattern: new RegExp(`^communities/${SEGMENT}/album_items/${SEGMENT}$`),
     maxSize: 1600,
-    cacheControl: PUBLIC_CACHE_CONTROL,
+    // replaceAlbumImage で同じパスに上書きされるが、表示 URL に保存値の updated_at を付けているため 1 年にできる
+    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_LONG,
```

**レビュワーのコメント（原文）**:

[must] Functions と user / enterprise の Hosting は独立してデプロイされるため、Functions が先に反映された場合や Hosting が失敗した場合、旧クライアントがアルバム画像をバージョンなし URL で最長 1 年キャッシュし、旧クライアント上では差し替えが反映されなくなります。backfill の実行を遅らせても、新規アップロード・差し替えにはこの設定が適用されます。今回はアルバムを 1 時間のままにしてクライアント配信確認後の後続リリースで 1 年に切り替えるか、同等の配信順序を保証するゲートを設けてください。

**コメント要約**: Functions が Hosting より先に反映されると、旧クライアントがアルバムをバージョンなし URL で 1 年キャッシュする。対象は imageResizeTargets.ts の communityAlbumItem。影響はデプロイの間の旧クライアントと開きっぱなしの旧タブだけで、新クライアントは &v=updated_at 付きの別 URL を使うため旧キャッシュを参照しない。アルバム画像を出す経路はすべてバージョン付きであることを確認したため修正不要。

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**:

- 旧クライアントがバージョンなし URL で 1 年キャッシュしても、その URL は新クライアントから参照されない。新クライアントはアルバムを `?alt=media&v=<updated_at>` で取得するため、キャッシュのキーが別になる。旧 URL のキャッシュが残っていても、新クライアントで開けば差し替え後の画像が出る
- 影響が残るのは、デプロイの間に旧クライアントを使った閲覧者と、開きっぱなしの旧タブだけ。user / enterprise の `index.html` は `no-cache, no-store, must-revalidate`、PWA は `registerType: 'autoUpdate'` で、Service Worker は Storage 画像を runtime cache しない。再訪や再読込で新クライアントに切り替わる
- 前提の「アルバム画像を出すすべての経路がバージョン付き URL を使う」を grep で確認した
  - URL を作る箇所は 6 か所だけで、すべて `convertStoragePathToURL(getCommunityAlbumItemStoragePath(cid, item.id), item.updated_at)`: `base/src/components/manage/community/CommunityAlbum.vue`、`base/src/components/eventcreate/EventDetailCard.vue`、`user` / `enterprise` の `pages/c/[communityAccount]/index.vue` と `pages/c/[communityAccount]/e/[eventId]/index.vue`。受け取る `PublicAlbumGallery.vue` / `EventDetailsCard.vue` は URL をそのまま使う
  - partner / support / terms にアルバム画像の表示は無い（partner はプレビューを `:show-album-preview="false"` で無効にしている）
  - Functions（メール・OGP・LINE・フライヤー PDF・サイトマップ）にアルバムの参照は無い。`album_items` を含むのは `imageResizeTargets.ts` のパターンだけ
  - `convertStoragePathToURL` 以外の URL 生成（`getDownloadURL`、`gs://` からの変換、エンコード済みパスの直書き）にアルバムの経路は無い。`gs://` 変換の `buildThumbnailsLinks` はユーザーアイコン専用
  - アルバムの URL を Firestore やメール本文に保存する処理も無い
- 1 時間に戻すと、移行期間の後にもう一度 Functions のリリースが要る。上のとおり移行期間の影響は旧クライアントに限られ、新クライアントには及ばないので、本 PR で 1 年にする

---

**識別子**: RC-2（GitHub id: 6185053764）

**レビュワー**: copilot-pull-request-reviewer[bot]

**指摘箇所**: `functions/default/src/utils/imageResizeTargets.ts:82`（overview のリンク先）

**該当コード（レビュー時点の diff）**:

```diff
（インライン指摘なし。リンク先は RC-1 の diff）
```

**レビュワーのコメント（原文）**:

### 🟡 Changes recommended

Independent Functions and Hosting deployments can leave older clients caching unversioned album images for up to a year, preventing image replacements from appearing.

- High severity [旧クライアント確認前にアルバム画像のキャッシュ期間を1年にしない](https://github.com/nijuniinc/bokudeli-event-new/pull/2528#discussion_r4796757410) · New

（以下、変更内容とファイル一覧の要約）

**コメント要約**: Copilot の overview で、指摘は RC-1 の 1 件だけ。対象は imageResizeTargets.ts のアルバムの cacheControl。内容は RC-1 と同じ。RC-1 と同じ理由で修正不要。

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**: RC-1 と同じ。overview はリンク先の RC-1 を要約しただけで、新しい指摘は無い。
