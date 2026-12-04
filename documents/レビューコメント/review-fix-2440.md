# ブランチ fix/2440 レビュー記録

**記載方針**: レビュワーのコメントは原文のまま。該当コードは GitHub API の `diff_hunk` を改変せずに載せる。評価（不変）とステータス（可変）は `/review-comments-evaluate` の共通区分に従う。

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4796513379 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | イベントを書き換え可能な event_id で検索し、保存値の community_id を信用している<br>`namesPrint.ts` の店舗判定と `stores/event.ts` の `getEvent`<br>自コミュニティに偽のイベント文書を作ると、店舗判定を通って他コミュニティの注文を読める<br>パスと保存値が一致する文書だけを候補にし、候補ごとに権限を判定するよう直した |
| [x] | RC-2 | 4796513431 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 新 UI が旧 Functions より先に公開されると問い合わせが失敗する<br>`CommunityContactDialog.vue` の送信項目<br>旧 Functions は community_name と user_* を必須にしており、移行中の問い合わせが落ちる<br>移行期間は従来の項目も送る。新 Functions は読まない。v2.19 で削除するコメントを残した |
| [x] | RC-3 | 4796761142 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 候補を 10 件で打ち切ると、同じ event_id の偽文書で本物が漏れて 404 になる<br>`stores/event.ts` の `getPathConsistentEventsById`<br>マネージャーが偽文書を 10 件作ると、権限のある利用者が名簿・チラシを取れなくなる<br>ページングで全件を見るよう直し、偽文書 100 件の次のページに本物があるケースをテストした |

---

## 評価セッション（2026-12-04 16:09・review-comments-evaluate）

- **評価日時**: 2026-12-04 16:09 JST
- **評価者**: Claude Code（`/review-comments-evaluate`）
- **ブランチ名**: `fix/2440`
- **PR**: #2522
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（Copilot のレビュー概要、Copilot の依頼への返信、Codex の「指摘なし」）
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4796513379 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | イベントを書き換え可能な event_id で検索し、保存値の community_id を信用している<br>`namesPrint.ts` の店舗判定と `stores/event.ts` の `getEvent`<br>自コミュニティに偽のイベント文書を作ると、店舗判定を通って他コミュニティの注文を読める<br>パスと保存値が一致する文書だけを候補にし、候補ごとに権限を判定するよう直した |
| [x] | RC-2 | 4796513431 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 新 UI が旧 Functions より先に公開されると問い合わせが失敗する<br>`CommunityContactDialog.vue` の送信項目<br>旧 Functions は community_name と user_* を必須にしており、移行中の問い合わせが落ちる<br>移行期間は従来の項目も送る。新 Functions は読まない。v2.19 で削除するコメントを残した |

---

**識別子**: RC-1（GitHub id: 4796513379）

**レビュワー**: Copilot

**指摘箇所**: `functions/default/src/namesPrint.ts:55`

**該当コード（レビュー時点の diff）**:

```diff
@@ -53,6 +51,13 @@ export const namesprint = onRequest(
       return
     }
 
+    // 名簿はイベントの店舗・コミュニティのマネージャー・support だけが取得できる（#2440）
+    if (!(await canAccessEventPdf(decodedToken, event, { allowPartner: true }))) {
```

**レビュワーのコメント（原文）**:

[must] `getEvent()` が書き込み可能な `event_id` で検索し、`community_id` も保存値を信用するため、この店舗判定を迂回できます。自分が管理するコミュニティに、検索用の任意の `event_id`、対象イベントと同じドキュメント ID、対象の `community_id`、自分の `partner_id` を持つ文書を作ると、後続の `event.getOrders()` が他コミュニティの注文を読み出します。`stores/event.ts:34–35` で親パス由来のコミュニティ ID を正本にするか不一致を拒否し、認可と注文取得を同じ実在イベントに結び付けてください。

**コメント要約**: イベントを書き換え可能な event_id で検索し、保存値の community_id を信用している。`namesPrint.ts` の店舗判定と `stores/event.ts` の `getEvent`。自コミュニティに偽のイベント文書を作ると、店舗判定を通って他コミュニティの注文を読める。パスと保存値が一致する文書だけを候補にし、候補ごとに権限を判定するよう直した。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: Rules はマネージャーに自コミュニティのイベント作成・更新を許し、`community_id`・`event_id`・`partner_id` の値を親パスと照合していない。`getEvent` は collectionGroup で `event_id` を検索して先頭 1 件を返すため、指摘どおり偽文書で店舗判定を通り、保存値の `community_id` で他コミュニティの注文を読める。この PR で足した認可の穴なので本 PR で直した。`stores/event.ts` に `getPathConsistentEventsById` を足し、ドキュメント ID が eventId で、親が `communities/{community_id}` の文書だけを返す。`utils/eventPdfAccess.ts` の `resolveEventForPdf` は候補ごとに `canAccessEventPdf` を判定し、権限のある候補だけで PDF を作る。同じ ID の文書が別コミュニティにあっても本物の取得を妨げない。`flyer` も同じ解決にした。`getEvent` 自体の挙動は他の呼び出し元に影響するため変えていない。テストは `stores/eventPathConsistent.test.ts`、`utils/eventPdfAccess.test.ts`、`eventPdfHandlers.test.ts`。

---

**識別子**: RC-2（GitHub id: 4796513431）

**レビュワー**: Copilot

**指摘箇所**: `base/src/components/CommunityContactDialog.vue:46`

**該当コード（レビュー時点の diff）**:

```diff
@@ -35,19 +35,14 @@ const replyTo = computed(() => currentUserPersonalInformation.value?.user_email
 const onFormSubmit = async () => {
   state.isSending = true
   try {
-    if (currentUser.value != null && currentUserPersonalInformation.value != null) {
-      const communityContact = httpsCallable(functions, 'communityContact')
-      const user_profile_url = getUrlFromPath(getUserPath(currentUser.value.id))
+    if (currentUser.value != null && props.communityId != null) {
+      // 送信者の名前・メールアドレス・プロフィール URL はサーバーがログインユーザーから解決する（#2441）
+      const communityContact = httpsCallable<CommunityContactRequest>(functions, 'communityContact')
       try {
         await communityContact({
           community_id: props.communityId,
-          community_name: props.communityName,
           mail_title: state.mailTitle,
           mail_message: state.mailMessage,
-          user_id: currentUser.value.id,
-          user_name: currentUser.value.user_name,
-          user_email: currentUserPersonalInformation.value.user_email,
-          user_profile_url,
         })
```

**レビュワーのコメント（原文）**:

[must] 新 UI が旧 Functions より先に公開されると、必須の `community_name` と `user_*` が欠けるため問い合わせが失敗します。`deploy_user.yml` と `deploy_enterprise.yml` は `base/**` の変更で独立起動し、Functions 成功後の再 dispatch も先行配信を防ぎません。サーバー側を先行リリースしてから送信項目を削除するか、Hosting の公開を Functions 成功後に限定してください。

**コメント要約**: 新 UI が旧 Functions より先に公開されると問い合わせが失敗する。`CommunityContactDialog.vue` の送信項目。旧 Functions は community_name と user_* を必須にしており、移行中の問い合わせが落ちる。移行期間は従来の項目も送る。新 Functions は読まない。v2.19 で削除するコメントを残した。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 旧 `CommunityContactRequestSchema` は `community_name` と `user_*` を必須の `z.string()` にしている。Hosting と Functions のデプロイ順は保証されないため、新 UI だけが先に出ると parse に失敗する。デプロイ順の修正は #2226 で別に進めているので、ここでは依存しない。クライアントが従来の項目も送り続ける形で互換を保つ。新 Functions の `communityContactRequestSchema` は余分な項目を捨て、送信者は `request.auth.uid` から解決するので、#2441 の対策は弱まらない（`communityMail.test.ts` で他人の `user_*` を渡しても本人として送ることを固定済み）。削除時期は `LegacyCommunityContactFields` のコメントに v2.19 と書いた。

---

## 評価セッション（2026-12-04 16:47・review-comments-evaluate）

- **評価日時**: 2026-12-04 16:47 JST
- **評価者**: Claude Code（`/review-comments-evaluate`）
- **ブランチ名**: `fix/2440`
- **PR**: #2522
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 2（Copilot の依頼への返信、Codex の「指摘なし」）
- **重複除外**: RC-1・RC-2（評価済み・返信済み）

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-3 | 4796761142 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 候補を 10 件で打ち切ると、同じ event_id の偽文書で本物が漏れて 404 になる<br>`stores/event.ts` の `getPathConsistentEventsById`<br>マネージャーが偽文書を 10 件作ると、権限のある利用者が名簿・チラシを取れなくなる<br>ページングで全件を見るよう直し、偽文書 100 件の次のページに本物があるケースをテストした |

---

**識別子**: RC-3（GitHub id: 4796761142）

**レビュワー**: Copilot

**指摘箇所**: `functions/default/src/stores/event.ts:286`

**該当コード（レビュー時点の diff）**:

```diff
@@ -257,6 +257,35 @@ export const getEvent = async (eventId: string, transaction?: Transaction): Prom
   return eventData.empty ? undefined : eventData.docs[0].data()
 }
 
+/**
+ * event_id で検索した候補のうち、文書のパスと保存値が一致するイベントだけを返す（#2440）。
+ *
+ * event_id・community_id・partner_id はコミュニティの管理者が書ける値である。
+ * 別コミュニティのイベントを名乗る文書で権限判定や注文取得を迂回されないよう、
+ * communities/{community_id}/events/{event_id} のパスにある文書だけを候補にする。
+ * 同じ ID の文書が複数のコミュニティにありうるため、権限判定は呼び出し側で候補ごとに行う。
+ */
+export const getPathConsistentEventsById = async (eventId: string): Promise<ShokujiiEvent[]> => {
+  const db = getFirestore()
+  const snapshot = await db
+    .collectionGroup('events')
+    .where('event_id', '==', eventId)
+    .limit(10)
+    .withConverter(new ShokujiiEventConverter())
+    .get()
+  return snapshot.docs
+    .filter((doc) => {
+      const communityRef = doc.ref.parent.parent
+      return (
+        doc.id === eventId &&
+        communityRef != null &&
+        communityRef.parent.id === 'communities' &&
+        communityRef.id === doc.data().community_id
+      )
+    })
+    .map((doc) => doc.data())
```

**レビュワーのコメント（原文）**:

[must] パス検証より前に10件で打ち切るため、同じ `event_id` の不一致文書が先頭10件を占めると、正規イベントが存在しても権限のある利用者にPDF取得で404を返します。マネージャーは自コミュニティ内に任意の `event_id` を持つ別IDの文書を作成できるため、この状態を発生させられます。ページングで後続候補も取得し、不一致文書10件の後に正規イベントがあるケースをテストしてください。

**コメント要約**: 候補を 10 件で打ち切ると、同じ event_id の偽文書で本物が漏れて 404 になる。`stores/event.ts` の `getPathConsistentEventsById`。マネージャーが偽文書を 10 件作ると、権限のある利用者が名簿・チラシを取れなくなる。ページングで全件を見るよう直し、偽文書 100 件の次のページに本物があるケースをテストした。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-1 の対応で足した `limit(10)` は、パスの照合より前に件数を絞っている。マネージャーは自コミュニティに同じ `event_id` で別 ID の文書を作れるので、指摘どおり本物を候補から外せる。この PR で入れた不具合なので本 PR で直した。`PATH_CONSISTENT_EVENT_PAGE_SIZE`（100 件）ずつ `startAfter` で読み進め、パスと保存値が一致する文書を全件集める。偽文書が多いと読み取りは増えるが、本物は必ず候補に入る。テストは `stores/eventPathConsistent.test.ts` に、偽文書で 1 ページが埋まり次のページに本物があるケースを足した。名簿印刷の仕様にもページングを追記した。

---
