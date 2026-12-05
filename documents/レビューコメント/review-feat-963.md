# ブランチ feat/963 レビュー記録

**記載方針**: レビュワーのコメントは **原文**のまま（GitHub `body` またはエージェント指摘文）。**該当コード**は `diff_hunk` または `git diff origin/development...HEAD`（長い場合は末尾優先・最大約80行・改変禁止）。

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | SEO 用の店舗読み込みが withConverter を通さず生データを読んでいる<br>`functions/default/src/stores/seoShop.ts`<br>Zod 検証が外れ、Firestore 操作の必須ルールに反する<br>partner store に converter 付きの `getApprovedPartnerShops` を足し、lastmod はドキュメントの updateTime を使う |
| [x] | RC-2 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 管理コミュニティを「読んだ件数 < 総件数」の間 next() し続ける<br>`user/src/pages/manage/newevent.vue`<br>スキーマ不一致で除かれたコミュニティがあると終わらず、クエリを投げ続け画面も読み込み中のまま<br>ページ送りをやめ、上限 100 件の 1 ページだけ読む |
| [x] | RC-3 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | `/s/%E0` のような不正なエンコードで decodeURIComponent が例外を投げる<br>`user/src/router/documentTitleHelpers.ts`、`functions/default/src/shopSeoRequest.ts`<br>画面ではタイトル解決が try の外で失敗し、Functions では 404 にならず noindex の 200 になる<br>デコード失敗を店舗なしとして扱う |
| [x] | RC-4 | 7431251394 | 👌 修正不要 | — | — | — | ➖ 該当なし | — | Copilot の会話返信で「対応が必要な高確度の指摘はない」とのまとめ<br>PR の会話コメント<br>具体的な修正要求はない<br>インライン指摘は RC-6〜RC-13 で個別に評価したため対応不要 |
| [x] | RC-5 | 6200193293 | 👌 修正不要 | — | — | — | ➖ 該当なし | — | Copilot review overview（6 件のインライン指摘の目次）<br>PR のレビュー本文<br>目次自体に修正要求はない<br>リンク先 6 件はすべて RC-6・RC-8〜RC-11・RC-13 で評価済み |
| [x] | RC-6 | 4808808423 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 店舗マスタの読み込み前にステップ 2 へ進むと、初期店舗 ID を消費してしまう<br>`base/src/components/EventEdit.vue` の初期店舗選択の watch<br>実在する店舗でも事前選択されず「現在選べません」と誤表示される<br>`partnerShopListStore.shops` が null の間は処理を保留する |
| [x] | RC-7 | 4808791248 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | RC-6 と同じ不具合（Codex 側の指摘）<br>`base/src/components/EventEdit.vue`<br>店舗一覧の取得待ちを `list == null` で検出できない<br>RC-6 の修正で解消 |
| [x] | RC-8 | 4808808450 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 読み込み済みのとき immediate の watch が unwatch 代入前に走り、購読が残る<br>`base/src/stores/shopList.ts` の `getLoadedShops`<br>店舗ページのタイトル解決のたびに watcher が増える<br>読み込み済みなら watch を作らずに返す |
| [x] | RC-9 | 4808808475 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | — | 🔧 微修正 | S | `/shoplist/` が SEO 用 rewrite に一致せずトップの OGP を返す<br>`firebase.json`<br>末尾スラッシュ付きの URL だけ SEO 情報が出ない<br>`/communitylist/` と同じく `/shoplist` へ 301 リダイレクトする |
| [x] | RC-10 | 4808808382 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | Firestore の一時障害で公開店舗に 200 + noindex を返し 10 分キャッシュする<br>`functions/default/src/shopSeoRequest.ts`<br>障害時に検索エンジンが公開店舗をインデックス対象外と扱うおそれ<br>取得失敗は SPA を 503 + no-store で返す（一覧も同様） |
| [x] | RC-11 | 4808808517 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | array-contains のユーザー参照を `doc(db, 'users', …)` で直接作っている<br>`user/src/pages/manage/newevent.vue`<br>store の converter 付き ref を使う規約に反する<br>`getUserRef` に置き換え、不要な import を削除 |
| [x] | RC-12 | 4808791253 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 店舗一覧の取得失敗を「お店が見つかりません」と表示する（Codex 側の指摘）<br>`user/src/pages/s/[shopId].vue`<br>実在する公開店舗でも不存在に見える<br>RC-13 の修正で解消 |
| [x] | RC-13 | 4808808492 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 店舗一覧の取得失敗（loadError）を店舗不存在と区別していない<br>`user/src/pages/s/[shopId].vue`<br>通信エラー等で公開店舗にも「見つかりませんでした」が出る<br>loadError のときは読み込み失敗の文言と一覧へのボタンを出す |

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

## 評価セッション（2026-12-05 12:46・review-comments-evaluate）

- **評価日時**: 2026-12-05 12:46 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto）
- **ブランチ名**: `feat/963`
- **PR**: #2547
- **REVIEW_REQUEST_SINCE**: 2026-12-05T03:28:33Z
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 2（7431089280: レビュー依頼の定型文、6200171693: Codex のレビュー本文が接続案内のみ）
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-4 | 7431251394 | 👌 修正不要 | — | — | — | ➖ 該当なし | — | Copilot の会話返信で「対応が必要な高確度の指摘はない」とのまとめ<br>PR の会話コメント<br>具体的な修正要求はない<br>インライン指摘は RC-6〜RC-13 で個別に評価したため対応不要 |
| [x] | RC-5 | 6200193293 | 👌 修正不要 | — | — | — | ➖ 該当なし | — | Copilot review overview（6 件のインライン指摘の目次）<br>PR のレビュー本文<br>目次自体に修正要求はない<br>リンク先 6 件はすべて RC-6・RC-8〜RC-11・RC-13 で評価済み |
| [x] | RC-6 | 4808808423 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 店舗マスタの読み込み前にステップ 2 へ進むと、初期店舗 ID を消費してしまう<br>`base/src/components/EventEdit.vue` の初期店舗選択の watch<br>実在する店舗でも事前選択されず「現在選べません」と誤表示される<br>`partnerShopListStore.shops` が null の間は処理を保留する |
| [x] | RC-7 | 4808791248 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | RC-6 と同じ不具合（Codex 側の指摘）<br>`base/src/components/EventEdit.vue`<br>店舗一覧の取得待ちを `list == null` で検出できない<br>RC-6 の修正で解消 |
| [x] | RC-8 | 4808808450 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 読み込み済みのとき immediate の watch が unwatch 代入前に走り、購読が残る<br>`base/src/stores/shopList.ts` の `getLoadedShops`<br>店舗ページのタイトル解決のたびに watcher が増える<br>読み込み済みなら watch を作らずに返す |
| [x] | RC-9 | 4808808475 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | — | 🔧 微修正 | S | `/shoplist/` が SEO 用 rewrite に一致せずトップの OGP を返す<br>`firebase.json`<br>末尾スラッシュ付きの URL だけ SEO 情報が出ない<br>`/communitylist/` と同じく `/shoplist` へ 301 リダイレクトする |
| [x] | RC-10 | 4808808382 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | Firestore の一時障害で公開店舗に 200 + noindex を返し 10 分キャッシュする<br>`functions/default/src/shopSeoRequest.ts`<br>障害時に検索エンジンが公開店舗をインデックス対象外と扱うおそれ<br>取得失敗は SPA を 503 + no-store で返す（一覧も同様） |
| [x] | RC-11 | 4808808517 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | array-contains のユーザー参照を `doc(db, 'users', …)` で直接作っている<br>`user/src/pages/manage/newevent.vue`<br>store の converter 付き ref を使う規約に反する<br>`getUserRef` に置き換え、不要な import を削除 |
| [x] | RC-12 | 4808791253 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 店舗一覧の取得失敗を「お店が見つかりません」と表示する（Codex 側の指摘）<br>`user/src/pages/s/[shopId].vue`<br>実在する公開店舗でも不存在に見える<br>RC-13 の修正で解消 |
| [x] | RC-13 | 4808808492 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 店舗一覧の取得失敗（loadError）を店舗不存在と区別していない<br>`user/src/pages/s/[shopId].vue`<br>通信エラー等で公開店舗にも「見つかりませんでした」が出る<br>loadError のときは読み込み失敗の文言と一覧へのボタンを出す |

---

**識別子**: RC-4（GitHub id: 7431251394）

**レビュワー**: Copilot

**指摘箇所**: （インライン指摘なし）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

Files changedをshokujii-code-reviewのチェックリストに沿って確認しました。現時点で対応が必要な高確度の指摘はありません。

**コメント要約**: Copilot の会話返信で「対応が必要な高確度の指摘はない」とのまとめ。場所は PR の会話コメント。具体的な修正要求はない。インライン指摘は RC-6〜RC-13 で個別に評価したため対応不要。

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: ➖ 該当なし

**想定工数**: —

**判断理由**: 依頼文の引用のあとに問題なしとだけ書かれた返信。同じ Copilot のインライン指摘とは食い違うが、指摘はインライン側で評価する。判定に迷うため保守的に RC 化した。

---

**識別子**: RC-5（GitHub id: 6200193293）

**レビュワー**: copilot-pull-request-reviewer[bot]

**指摘箇所**: （インライン指摘なし）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

<!-- ccr-overview-v2 -->

### 🟡 Changes recommended

Transient Firestore failures return HTTP 200 with noindex for public shops and cache that response for ten minutes, risking search deindexing.

<details open>
<summary><strong>6 open issues</strong></summary>

- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/high-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/high-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/high-v2-light.png" alt="High severity" width="62" height="18" align="texttop"></picture> [Firestore 障害を noindex の成功レスポンスとしてキャッシュする](https://github.com/nijuniinc/bokudeli-event-new/pull/2547#discussion_r4808808382) · New
- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [店舗一覧の取得完了前に事前選択を破棄する](https://github.com/nijuniinc/bokudeli-event-new/pull/2547#discussion_r4808808423) · New
- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [即時実行時に watcher が解除されず蓄積する](https://github.com/nijuniinc/bokudeli-event-new/pull/2547#discussion_r4808808450) · New
- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [末尾スラッシュ付き shoplist が SEO rewrite に一致しない](https://github.com/nijuniinc/bokudeli-event-new/pull/2547#discussion_r4808808475) · New
- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [店舗取得失敗を店舗不存在として表示する](https://github.com/nijuniinc/bokudeli-event-new/pull/2547#discussion_r4808808492) · New
- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/low-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/low-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/low-v2-light.png" alt="Low severity" width="62" height="18" align="texttop"></picture> [ユーザー参照の生成に getUserRef を使用していない](https://github.com/nijuniinc/bokudeli-event-new/pull/2547#discussion_r4808808517) · New
</details>

<details>
<summary><strong>What changed in this PR</strong></summary>

#963 に対応し、未ログインでも閲覧できる飲食店一覧・店舗ページと、店舗を指定したイベント作成導線を追加する PR です。

**変更内容:**
- 郵便番号による配達可否表示と、店舗情報・メニューの公開画面を追加します。
- 管理コミュニティの選択から、店舗を事前選択したイベント作成へつなぎます。
- 店舗ページの SEO 情報、sitemap、Hosting rewrite を整備します。

| File | Description |
| ---- | ----------- |
| `user/​typed-router.d.ts` | 新規ページのルート型を追加 |
| `user/​tests/​router/​documentTitle.test.ts` | 店舗関連タイトルのテストを追加 |
| `user/​src/​router/​utils.ts` | 店舗・イベント作成の遷移先を追加 |
| `user/​src/​router/​documentTitleHelpers.ts` | 店舗 URL の判定・解析を追加 |
| `user/​src/​router/​documentTitle.ts` | 店舗名によるタイトル設定を追加 |
| `user/​src/​pages/​shoplist/​index.vue` | 郵便番号検索付き飲食店一覧を追加 |
| `user/​src/​pages/​s/​[shopId].vue` | 店舗情報・メニューの公開画面を追加 |
| `user/​src/​pages/​manage/​newevent.vue` | 管理コミュニティの選択画面を追加 |
| `user/​src/​pages/​manage/​community/​[communityAccount]/​newevent.vue` | 初期選択店舗を編集画面へ引き継ぎ |
| `user/​src/​navigation/​index.ts` | 飲食店一覧へのナビを追加 |
| `user/​src/​locales/​messages/​ja.ts` | 公開画面・作成導線の文言を追加 |
| `user/​public/​robots.txt` | 店舗関連パスの Allow を追加 |
| `functions/​default/​src/​stores/​seoShop.ts` | SEO 向け公開店舗情報を整形 |
| `functions/​default/​src/​stores/​partner.ts` | converter 経由の承認済み店舗取得を追加 |
| `functions/​default/​src/​sitemapRequest.ts` | 一覧・公開店舗 URL を追加 |
| `functions/​default/​src/​shopSeoRequest.ts` | 店舗関連ページの SEO 応答を追加 |
| `functions/​default/​src/​seo/​prerenderShop.ts` | 店舗 HTML・構造化データを生成 |
| `functions/​default/​src/​seo/​prerenderShop.test.ts` | HTML・構造化データのテストを追加 |
| `functions/​default/​src/​seo/​indexHtml.ts` | HTML 取得・ヘッダー転送処理を共通化 |
| `functions/​default/​src/​index.ts` | 新規 SEO Functions を公開 |
| `functions/​default/​src/​communityListSeoRequest.ts` | 共通 HTML ヘルパーへ移行 |
| `firebase.json` | 店舗関連 URL の rewrite を追加 |
| `documents/​レビューコメント/​review-feat-963.md` | セルフレビューの対応記録を追加 |
| `common/​src/​utils/​shopProfile.ts` | 営業時間・配達範囲・締切の表示用整形を追加 |
| `common/​src/​utils/​shopProfile.test.ts` | 店舗情報の整形テストを追加 |
| `common/​src/​utils/​partnerShopDeliverable.ts` | 公開店舗の配達判定・並べ替えを追加 |
| `common/​src/​utils/​partnerShopDeliverable.test.ts` | 公開条件・距離順のテストを追加 |
| `base/​src/​stores/​shopList.ts` | 店舗一覧の読み込み待機処理を追加 |
| `base/​src/​locales/​messages/​ja.ts` | 店舗カード・事前選択の文言を追加 |
| `base/​src/​components/​shop/​ShopListCard.vue` | 公開一覧用の店舗カードを追加 |
| `base/​src/​components/​EventEdit.vue` | ステップ2での店舗事前選択を追加 |
</details>

<sub>Review effort: Balanced</sub>

**コメント要約**: Copilot review overview（6 件のインライン指摘の目次）。場所は PR のレビュー本文。目次自体に修正要求はない。リンク先 6 件はすべて RC-6・RC-8〜RC-11・RC-13 で評価済み。

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: ➖ 該当なし

**想定工数**: —

**判断理由**: 本文中の discussion_r4808808382 / 423 / 450 / 475 / 492 / 517 はすべてインライン取得結果にあり、各 RC で評価した。

---

**識別子**: RC-6（GitHub id: 4808808423）

**レビュワー**: Copilot

**指摘箇所**: `base/src/components/EventEdit.vue:413`

**該当コード（レビュー時点の diff）**:

```diff
@@ -400,6 +402,36 @@ watch(stepper, async (newStep, oldStep) => {
   }
 })
 
+/**
+ * 店舗ページから来たときの店舗（#963）。ステップ 2 に初めて入り、店舗一覧がそろった時点で一度だけ選ぶ。
+ * 開催地・日時で注文できないときは選ばず、理由付きの店舗カードへスクロールして選び直してもらう。
+ * 初期化時に選ぶと、あとから入る郵便番号の反映で選択が外れるため、ステップ 2 まで待つ。
+ */
+const pendingInitialShopId = ref(props.eventId == null ? (props.initialShopId ?? '') : '')
+watch([stepper, shops], async ([step, list]) => {
+  const shopId = pendingInitialShopId.value
+  if (shopId === '' || step !== 2 || list == null || event.value == null) {
```

**レビュワーのコメント（原文）**:

[must] 店舗取得が終わる前にステップ2へ進むと、`shops` は `partnerShopListStore.shops ?? []` から空配列になります。この条件を通って `pendingInitialShopId` が消費されるため、後から対象店舗を取得しても事前選択されず、誤って「現在選べません」と表示されます。元の店舗一覧が `null` の間は処理を保留してください。

**コメント要約**: 店舗マスタの読み込み前にステップ 2 へ進むと、初期店舗 ID を消費してしまう。場所は `base/src/components/EventEdit.vue` の初期店舗選択の watch。実在する店舗でも事前選択されず「現在選べません」と誤表示される。`partnerShopListStore.shops` が null の間は処理を保留する。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: `shops` は開催地があると `partnerShopListStore.shops ?? []` で空配列を返すため、`list == null` では読み込み待ちを検出できない。郵便番号を復元した再読み込み時などに起きうる。店舗マスタが null の間は return するよう直した（読み込み後に `shops` が再計算され watch が再発火する）。

---

**識別子**: RC-7（GitHub id: 4808791248）

**レビュワー**: chatgpt-codex-connector[bot]

**指摘箇所**: `base/src/components/EventEdit.vue:416`

**該当コード（レビュー時点の diff）**:

```diff
@@ -400,6 +402,36 @@ watch(stepper, async (newStep, oldStep) => {
   }
 })
 
+/**
+ * 店舗ページから来たときの店舗（#963）。ステップ 2 に初めて入り、店舗一覧がそろった時点で一度だけ選ぶ。
+ * 開催地・日時で注文できないときは選ばず、理由付きの店舗カードへスクロールして選び直してもらう。
+ * 初期化時に選ぶと、あとから入る郵便番号の反映で選択が外れるため、ステップ 2 まで待つ。
+ */
+const pendingInitialShopId = ref(props.eventId == null ? (props.initialShopId ?? '') : '')
+watch([stepper, shops], async ([step, list]) => {
+  const shopId = pendingInitialShopId.value
+  if (shopId === '' || step !== 2 || list == null || event.value == null) {
+    return
+  }
+  pendingInitialShopId.value = ''
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  店舗マスタの取得完了を待ってから初期店舗IDを消費してください**

店舗指定付きの新規作成URLを再読み込みするなど、店舗一覧が未取得の状態でステップ2に入ると、実在する店舗でも事前選択されなくなります。`shops` は開催地が取得済みなら `partnerShopListStore.shops ?? []` から空配列を返すため、ここでの `list == null` では取得待ちを検出できません。その状態で `pendingInitialShopId` を空にすると「店舗が見つからない」と通知され、後から店舗一覧が届いても再選択されません。店舗マスタ自体の読み込み完了を確認してからIDを消費してください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**: RC-6 と同じ不具合（Codex 側の指摘）。場所は `base/src/components/EventEdit.vue`。店舗一覧の取得待ちを `list == null` で検出できない。RC-6 の修正で解消。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: Codex の P2 のため評価は 🟡。内容は RC-6 と同じで、同じ修正で解消した。

---

**識別子**: RC-8（GitHub id: 4808808450）

**レビュワー**: Copilot

**指摘箇所**: `base/src/stores/shopList.ts:89`

**該当コード（レビュー時点の diff）**:

```diff
@@ -80,6 +80,32 @@ export const useShopListStore = (filters: QueryConstraint[], pageSize?: number)
       next()
     }
 
+    /**
+     * @param timeout [ms]
+     * @returns 読み込みが終わった店舗一覧（読み込みに失敗したときは空配列）
+     * @throws Error 時間内に読み込みが終わらなかったとき
+     */
+    const getLoadedShops = async (timeout: number = 5000): Promise<BokudeliPartnerShop[]> => {
+      return await new Promise((resolve, reject) => {
```

**レビュワーのコメント（原文）**:

[must] 読み込み済みの場合、`immediate: true` のコールバックは `watch()` が戻る前に実行されるため、この時点の `unwatch` は未設定です。タイマーも解除されるので購読が残り、店舗ページのタイトル解決を繰り返すたびに不要な watcher が増えます。読み込み済みなら watcher を作らず、その配列を返してください。

**コメント要約**: 読み込み済みのとき immediate の watch が unwatch 代入前に走り、購読が残る。場所は `base/src/stores/shopList.ts` の `getLoadedShops`。店舗ページのタイトル解決のたびに watcher が増える。読み込み済みなら watch を作らずに返す。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 指摘どおり、immediate のコールバック内では `unwatch` がまだ undefined。読み込み済みなら即座に配列を返し、未読み込みのときだけ immediate なしの watch とタイマーを張る形にした。

---

**識別子**: RC-9（GitHub id: 4808808475）

**レビュワー**: Copilot

**指摘箇所**: `firebase.json:106`

**該当コード（レビュー時点の diff）**:

```diff
@@ -102,6 +102,16 @@
           "function": "handleCommunityListSeoRequest",
           "region": "asia-northeast1"
         },
+        {
+          "source": "/shoplist",
```

**レビュワーのコメント（原文）**:

[must] `/shoplist/` はこの rewrite に一致せず、末尾の SPA rewrite に落ちるため、飲食店一覧の SEO 情報ではなくトップページの静的 OGP を返します。クライアントと Function は末尾スラッシュ付きも受け付けるので、両方をこの rewrite に含めるか、既存の `/communitylist/` と同様に正規 URL へリダイレクトしてください。

**コメント要約**: `/shoplist/` が SEO 用 rewrite に一致せずトップの OGP を返す。場所は `firebase.json`。末尾スラッシュ付きの URL だけ SEO 情報が出ない。`/communitylist/` と同じく `/shoplist` へ 301 リダイレクトする。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: —

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 実害は末尾スラッシュ付き URL の SEO 情報だけのため 🟡。既存の `/communitylist/` の redirects に合わせ、正規 URL へ 301 で寄せた（条件付き自動修正の対象）。

---

**識別子**: RC-10（GitHub id: 4808808382）

**レビュワー**: Copilot

**指摘箇所**: `functions/default/src/shopSeoRequest.ts:223`

**該当コード（レビュー時点の diff）**:

```diff
…（diff 先頭省略・184 行）
+
+export const handleShopSeoRequest: HttpsFunction = https.onRequest(
+  {
+    region: 'asia-northeast1',
+    memory: '512MiB',
+  },
+  async (req, res) => {
+    const site = resolveRequestSite(req)
+    if (site == null) {
+      res.status(400).send('Bad Request')
+      return
+    }
+
+    let indexResult: Awaited<ReturnType<typeof fetchIndexHtml>>
+    try {
+      indexResult = await fetchIndexHtml()
+      if (indexResult === undefined) {
+        res.status(500).send('Could not retrieve index.html')
+        return
+      }
+
+      const shopId = parseShopId(req.path)
+      const shop = shopId === '' ? undefined : (await getPublicShopsForSeo()).find((s) => s.shopId === shopId)
+      // 店舗が無い・非公開のときも SPA は返し、画面側で「お店が見つかりませんでした」を出す。検索結果には載せない
+      if (shop === undefined) {
+        sendHtml(res, indexResult.response, indexResult.html, { status: 404, noindex: true })
+        return
+      }
+
+      const ogpImage = await resolveShopOgpImage(site, shop)
+      const ogp: OgpMetaContext = { site, url: '', title: '', description: '', ...ogpImage }
+      const html = injectSeoHtml(indexResult.html, buildShopSeoContext(site, shop, ogp))
+      sendHtml(res, indexResult.response, html, { status: 200, noindex: false })
+    } catch (error) {
+      logger.error('Failed to generate shop SEO HTML', { path: req.path, error })
+      if (res.headersSent) {
+        return
+      }
+      if (indexResult !== undefined) {
+        sendHtml(res, indexResult.response, indexResult.html, { status: 200, noindex: true })
```

**レビュワーのコメント（原文）**:

[must] Firestore の一時的な読み込み失敗でも、公開店舗に `200 + noindex` を返しています。さらに `sendHtml()` がこのレスポンスを10分間キャッシュするため、障害時に検索クローラーが公開店舗をインデックス対象外として扱います。取得失敗は非公開・不存在と分け、`503 + Cache-Control: no-store` などで再取得可能な障害として返してください。

**コメント要約**: Firestore の一時障害で公開店舗に 200 + noindex を返し 10 分キャッシュする。場所は `functions/default/src/shopSeoRequest.ts`。障害時に検索エンジンが公開店舗をインデックス対象外と扱うおそれ。取得失敗は SPA を 503 + no-store で返す（一覧も同様）。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 非公開・不存在（404 + noindex）と取得失敗を分けた。取得失敗時は画面が開けるよう SPA の HTML を返しつつ、503 + `Cache-Control: no-store` にして noindex は付けない。`handleShopListSeoRequest` も失敗時に 500 のテキストを返していたため、同じ扱いにそろえた。

---

**識別子**: RC-11（GitHub id: 4808808517）

**レビュワー**: Copilot

**指摘箇所**: `user/src/pages/manage/newevent.vue:30`

**該当コード（レビュー時点の diff）**:

```diff
@@ -0,0 +1,109 @@
+<script setup lang="ts">
+import { getAuth } from 'firebase/auth'
+import { doc, orderBy, where } from 'firebase/firestore'
+import { mdiChevronRight } from '@mdi/js'
+import { db } from '@shokujii/base/firebase.js'
+import { useCommunityListStore, type CommunityListStore } from '@shokujii/base/stores/communityList.js'
+import { useShopListStore } from '@shokujii/base/stores/shopList.js'
+import { getEventCreateWithShopPath, getManageEventListPath, getManageNewCommunityPath } from '@/router/utils'
+
+/**
+ * 店舗ページの「このお店でイベントを作成する」の行き先（#963）。
+ * 管理している承認済みコミュニティが 1 つならそのまま作成画面へ、複数なら選んでもらう。
+ * 無いときはコミュニティ作成へ案内する（承認が必要なため、店舗は引き継がない）。
+ */
+const route = useRoute()
+const router = useRouter()
+
+const shopId = typeof route.query.shop_id === 'string' ? route.query.shop_id : ''
+
+/**
+ * 読み込むコミュニティ数の上限。1 人が管理するコミュニティはこれより十分少ないため、続きのページは読まない
+ * （件数で全件読了を判定すると、スキーマ不一致で除かれたコミュニティがあるとき読み込みが終わらなくなる）
+ */
+const COMMUNITY_PAGE_SIZE = 100
+
+const userId = getAuth().currentUser!.uid
+const communityListStore = useCommunityListStore(
+  [
+    where('enterprise_id', '==', null),
+    where('managers', 'array-contains', doc(db, 'users', userId)),
```

**レビュワーのコメント（原文）**:

[must] `array-contains` に渡すユーザー参照は、`base/src/stores/user.ts:47–52` で定められた converter 付きの `getUserRef(userId)` を使用してください。この直接の `doc()` 生成は、クエリ用の参照も store の xxxRef を使う規約に反しています。`getUserRef` を import し、不要になる `doc` と `db` の import を削除してください。

**コメント要約**: array-contains のユーザー参照を `doc(db, 'users', …)` で直接作っている。場所は `user/src/pages/manage/newevent.vue`。store の converter 付き ref を使う規約に反する。`getUserRef` に置き換え、不要な import を削除。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: Copilot の重大度は Low。既存の `manage/event/index.vue` も同じ書き方だが、`base/src/stores/community.ts` などは `getUserRef` を使っており、新規コードは規約に合わせる。条件付き自動修正の対象。

---

**識別子**: RC-12（GitHub id: 4808791253）

**レビュワー**: chatgpt-codex-connector[bot]

**指摘箇所**: `user/src/pages/s/[shopId].vue:24`

**該当コード（レビュー時点の diff）**:

```diff
@@ -0,0 +1,224 @@
+<script setup lang="ts">
+import { mdiCalendarPlus, mdiChevronLeft } from '@mdi/js'
+import { getShopEventCreatePath, getShopListPath } from '@/router/utils'
+import { useShopListStore } from '@shokujii/base/stores/shopList.js'
+import { usePartnerStore } from '@shokujii/base/stores/partner.js'
+import { convertStoragePathToURL } from '@shokujii/base/utils/storage.js'
+import MenuCard from '@shokujii/base/components/MenuCard.vue'
+import { getShopCoverStoragePath } from '@shokujii/common/utils/storagePaths.js'
+import { getShopDeadlineRule, getShopDeliveryRanges, getShopWeeklyHours } from '@shokujii/common/utils/shopProfile.js'
+
+const route = useRoute()
+const router = useRouter()
+
+const shopId = computed(() => (typeof route.params.shopId === 'string' ? route.params.shopId : ''))
+
+// 一覧と同じ店舗一覧を使う（店舗 ID だけでは partner を引けないため）
+const shopListStore = useShopListStore([])
+
+/** 表示する店舗。読み込み中は undefined、見つからない・非公開なら null */
+const shop = computed(() => {
+  if (shopListStore.shops == null) {
+    return undefined
+  }
+  return shopListStore.shops.find((s) => s.shop_id === shopId.value && s.is_approved && s.is_open) ?? null
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  店舗の取得失敗を店舗不存在と区別してください**

通信エラーや店舗データのスキーマ不一致で店舗一覧の取得に失敗すると、公開中の実在する店舗にも「お店が見つかりませんでした」と表示されます。`useShopListStore` は取得失敗時に `loadError = true` と `shops = []` を設定しますが、この判定は `loadError` を確認せず `null` を返すためです。新設の一覧画面と同様に取得失敗を別状態として扱い、店舗が存在しない場合の表示と分けてください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**: 店舗一覧の取得失敗を「お店が見つかりません」と表示する（Codex 側の指摘）。場所は `user/src/pages/s/[shopId].vue`。実在する公開店舗でも不存在に見える。RC-13 の修正で解消。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: Codex の P2 のため評価は 🟡。内容は RC-13 と同じで、同じ修正で解消した。

---

**識別子**: RC-13（GitHub id: 4808808492）

**レビュワー**: Copilot

**指摘箇所**: `user/src/pages/s/[shopId].vue:56`

**該当コード（レビュー時点の diff）**:

```diff
…（diff 先頭省略・17 行）
+const shopListStore = useShopListStore([])
+
+/** 表示する店舗。読み込み中は undefined、見つからない・非公開なら null */
+const shop = computed(() => {
+  if (shopListStore.shops == null) {
+    return undefined
+  }
+  return shopListStore.shops.find((s) => s.shop_id === shopId.value && s.is_approved && s.is_open) ?? null
+})
+
+const partnerStore = computed(() => (shop.value == null ? null : usePartnerStore(shop.value.partner_id)))
+/** メニュー（読み込み中は null） */
+const menus = computed(() => partnerStore.value?.menus ?? null)
+
+const coverUrl = computed(() =>
+  shop.value == null ? '' : convertStoragePathToURL(getShopCoverStoragePath(shop.value.partner_id, shop.value.shop_id)),
+)
+const weeklyHours = computed(() => (shop.value == null ? [] : getShopWeeklyHours(shop.value)))
+const deliveryRanges = computed(() => (shop.value == null ? [] : getShopDeliveryRanges(shop.value)))
+const maxDeliveryRange = computed(() => deliveryRanges.value[deliveryRanges.value.length - 1]?.range ?? null)
+const deadlineRule = computed(() => (shop.value == null ? null : getShopDeadlineRule(shop.value)))
+const address = computed(() =>
+  shop.value == null ? '' : [shop.value.shop_address_base, shop.value.shop_address_detail].filter(Boolean).join(' '),
+)
+
+/** ログインしていなければ、/manage 配下のガードがログインを求め、ログイン後にこの行き先へ戻す */
+const createEvent = () => {
+  void router.push(getShopEventCreatePath(shopId.value))
+}
+</script>
+
+<template>
+  <v-row v-if="shop === undefined" class="justify-center">
+    <v-col cols="auto" class="my-12">
+      <v-progress-circular indeterminate color="primary" />
+    </v-col>
+  </v-row>
+  <v-row v-else-if="shop === null" class="justify-center">
+    <v-col cols="12" md="10" class="text-center my-12">
+      <p class="text-h6 mb-4">{{ $t('shop_page.not_found') }}</p>
```

**レビュワーのコメント（原文）**:

[must] 店舗取得に失敗すると shopList store は `loadError = true` と `shops = []` を設定するため、存在する公開店舗でもここで「見つかりませんでした」と表示されます。一覧ページでは取得失敗を区別していますが、このページでも `loadError` を確認し、読み込み失敗のメッセージを表示してください。

**コメント要約**: 店舗一覧の取得失敗（loadError）を店舗不存在と区別していない。場所は `user/src/pages/s/[shopId].vue`。通信エラー等で公開店舗にも「見つかりませんでした」が出る。loadError のときは読み込み失敗の文言と一覧へのボタンを出す。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: チェックリスト「対象外・未設定と取得失敗を同一表示にしていないか」に該当。`shopListStore.loadError` の分岐を not_found より前に置き、`shop_page.load_error` を表示する。

---
