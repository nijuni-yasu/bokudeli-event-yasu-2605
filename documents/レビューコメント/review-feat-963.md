# ブランチ feat/963 レビュー記録

**記載方針**: レビュワーのコメントは **原文**のまま（GitHub `body` またはエージェント指摘文）。**該当コード**は `diff_hunk` または `git diff origin/development...HEAD`（長い場合は末尾優先・最大約80行・改変禁止）。

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | SEO 用の店舗読み込みが withConverter を通さず生データを読んでいる<br>`functions/default/src/stores/seoShop.ts`<br>Zod 検証が外れ、Firestore 操作の必須ルールに反する<br>partner store に converter 付きの `getApprovedPartnerShops` を足し、lastmod はドキュメントの updateTime を使う |
| [x] | RC-2 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 管理コミュニティを「読んだ件数 < 総件数」の間 next() し続ける<br>`user/src/pages/manage/newevent.vue`<br>スキーマ不一致で除かれたコミュニティがあると終わらず、クエリを投げ続け画面も読み込み中のまま<br>ページ送りをやめ、上限 100 件の 1 ページだけ読む |
| [x] | RC-3 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | `/s/%E0` のような不正なエンコードで decodeURIComponent が例外を投げる<br>`user/src/router/documentTitleHelpers.ts`、`functions/default/src/shopSeoRequest.ts`<br>画面ではタイトル解決が try の外で失敗し、Functions では 404 にならず noindex の 200 になる<br>デコード失敗を店舗なしとして扱う |

---

## 評価セッション（2026-12-05 12:25・shokujii-code-review）

- **評価日時**: 2026-12-05 12:25 JST
- **評価者**: Claude Code（`/shokujii-code-review`）
- **ブランチ名**: `feat/963`
- **PR**: 未作成
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | SEO 用の店舗読み込みが withConverter を通さず生データを読んでいる<br>`functions/default/src/stores/seoShop.ts`<br>Zod 検証が外れ、Firestore 操作の必須ルールに反する<br>partner store に converter 付きの `getApprovedPartnerShops` を足し、lastmod はドキュメントの updateTime を使う |
| [x] | RC-2 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 管理コミュニティを「読んだ件数 < 総件数」の間 next() し続ける<br>`user/src/pages/manage/newevent.vue`<br>スキーマ不一致で除かれたコミュニティがあると終わらず、クエリを投げ続け画面も読み込み中のまま<br>ページ送りをやめ、上限 100 件の 1 ページだけ読む |
| [x] | RC-3 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | `/s/%E0` のような不正なエンコードで decodeURIComponent が例外を投げる<br>`user/src/router/documentTitleHelpers.ts`、`functions/default/src/shopSeoRequest.ts`<br>画面ではタイトル解決が try の外で失敗し、Functions では 404 にならず noindex の 200 になる<br>デコード失敗を店舗なしとして扱う |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `functions/default/src/stores/seoShop.ts:32`

**該当コード（レビュー時点の diff）**:

```diff
+export const getPublicShopsForSeo = async (): Promise<SeoShopEntry[]> => {
+  const snapshot = await getFirestore().collectionGroup('shops').where('is_approved', '==', true).get()
+
+  return snapshot.docs
+    .flatMap((doc) => {
+      const data = doc.data()
+      const shopId = toStringOrEmpty(data.shop_id)
+      const partnerId = toStringOrEmpty(data.partner_id)
+      const shopName = toStringOrEmpty(data.shop_name)
+      if (data.is_open !== true || shopId === '' || partnerId === '' || shopName === '') {
+        return []
+      }
```

**レビュワーのコメント（原文）**:

🚨 必須修正: `collectionGroup('shops')` を withConverter なしで読み、`doc.data()` の生データを型ガードで拾っています。AGENTS.md の「xxxRef は必ず withConverter 付き」に反し、Zod 検証が外れます。`functions/default/src/stores/partner.ts` の `PartnerShopConverter` を使う関数を partner store に追加してください。なお `PartnerShop` のコンストラクタは `updatedAt` を読み込み時刻で上書きするため、sitemap の lastmod にはドキュメントの `updateTime` を使う必要があります。

**コメント要約**: SEO 用の店舗読み込みが withConverter を通さず生データを読んでいる。場所は `functions/default/src/stores/seoShop.ts`。Zod 検証が外れ、Firestore 操作の必須ルールに反する。partner store に converter 付きの `getApprovedPartnerShops` を足し、lastmod はドキュメントの updateTime を使う。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: AGENTS.md「Firestore 操作の必須ルール（厳守）」に該当する。既存の `seoSitemap.ts` は converter なしだが、新規コードで前例に合わせる理由はない。スキーマ不一致の店舗は警告ログを出して除き、1 店舗の不備で sitemap 全体を失敗させない。

---

**識別子**: RC-2（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `user/src/pages/manage/newevent.vue:35`

**該当コード（レビュー時点の diff）**:

```diff
+/** 管理しているコミュニティ（全件読み終わるまで null） */
+const communities = computed(() => {
+  const loaded = communityListStore.communities
+  const total = communityListStore.totalCount
+  if (loaded == null || total == null || loaded.length < total) {
+    return null
+  }
+  return loaded
+})
+const approvedCommunities = computed(() => communities.value?.filter((c) => c.is_approved) ?? [])
+const hasPendingCommunity = computed(() => (communities.value ?? []).some((c) => !c.is_approved))
+
+watch(
+  () => [communityListStore.communities?.length ?? 0, communityListStore.totalCount] as const,
+  ([loadedCount, total]) => {
+    if (communityListStore.communities != null && total != null && loadedCount < total) {
+      communityListStore.next()
+    }
+  },
+  { immediate: true },
+)
```

**レビュワーのコメント（原文）**:

🚨 必須修正: `useCommunityListStore` はスキーマに合わないコミュニティを `communities` から除くため、1 件でも不一致があると `loaded.length < total` が解消しません。watch の getter は毎回新しいタプルを返すので、`communities` の再代入のたびに `next()` が呼ばれ、空ページのクエリを投げ続けます。画面も読み込み中のままです。1 人が管理するコミュニティ数は少ないので、ページ送りをやめて十分な上限で 1 ページだけ読む形にしてください。

**コメント要約**: 管理コミュニティを「読んだ件数 < 総件数」の間 next() し続ける。場所は `user/src/pages/manage/newevent.vue`。スキーマ不一致で除かれたコミュニティがあると終わらず、クエリを投げ続け画面も読み込み中のままになる。ページ送りをやめ、上限 100 件の 1 ページだけ読む。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 条件はまれだが、起きると Firestore への読み取りが止まらず費用と画面の両方に影響する。管理コミュニティが 100 件を超える利用者は想定しない。

---

**識別子**: RC-3（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `user/src/router/documentTitleHelpers.ts:18`

**該当コード（レビュー時点の diff）**:

```diff
+export const parseShopIdFromPath = (path: string): string | null => {
+  const match = path.match(SHOP_PATH_PATTERN)
+  return match?.[1] == null ? null : decodeURIComponent(match[1])
+}
```

**レビュワーのコメント（原文）**:

🟡 修正提案: `/s/%E0` のような不正なパーセントエンコードで `decodeURIComponent` が URIError を投げます。`resolveDocumentTitle` は try の外でこの関数を呼ぶため、タイトル解決が失敗します。`functions/default/src/shopSeoRequest.ts` でも同じ式が catch に落ち、存在しない店舗なのに 404 ではなく noindex の 200 を返します。デコード失敗は「店舗なし」として扱ってください。

**コメント要約**: `/s/%E0` のような不正なエンコードで decodeURIComponent が例外を投げる。場所は `user/src/router/documentTitleHelpers.ts` と `functions/default/src/shopSeoRequest.ts`。画面ではタイトル解決が try の外で失敗し、Functions では 404 にならず noindex の 200 になる。デコード失敗を店舗なしとして扱う。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 公開 URL で誰でも踏めるため、条件付き自動修正の対象（📌・S・🔧・方針が一意）として直した。

---
