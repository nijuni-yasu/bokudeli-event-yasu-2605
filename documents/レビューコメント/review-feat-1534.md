# ブランチ feat/1534 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 店舗一覧の戻り値を `as` でキャストしている<br>`base/src/components/EventEdit.vue` の `shops` computed<br>型の不一致を検出できない（既存の書き方を引き継いだもの）<br>`getPartnerShopsWithAvailability` をジェネリクスにしてキャストを削除 |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | `displayShops` が `props.shops` を中継するだけの computed<br>`base/src/components/eventcreate/EventShop.vue`<br>不要な中継で読みにくい<br>テンプレートで `props.shops` を直接使い、computed を削除 |
| [x] | RC-3 | 6188884286 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot review overview（指摘 1 件の要約と変更ファイルの一覧）<br>実体のインライン指摘 #discussion_r4799770628 は RC-4 で評価済み<br>overview 自体に追加の修正要求はない |
| [x] | RC-4 | 4799770628 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 🐛 実害 | 🔧 微修正 | S | メニューから店舗選択へ戻ったとき、選択した店舗の位置に戻らないことがある<br>`base/src/components/EventEdit.vue` のスクロール復元（`nextTick` 後に `scrollIntoView`）<br>店舗一覧がメニューより長いと、画面切り替え中の短い高さでスクロールが止まる<br>切り替え完了（コンテナの高さ指定が外れる）まで待ち、まだステップ 2 のときだけ復元する |
| [x] | RC-5 | 4799751544 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 🐛 実害 | 🔧 微修正 | S | RC-4 と同じ不具合（Codex 側の指摘）<br>`base/src/components/EventEdit.vue` のスクロール復元<br>下の方の店舗を選んで戻ると、その店舗の位置まで戻れない<br>RC-4 と同じ修正で解消 |
| [x] | RC-6 | 4808449511 | 🟡 修正提案 | 📤 #2546 別Issue化 | 📤 スコープ外 | 👤 UX | 📋 仕様追加 | — | Codex のインライン指摘。イベントコピー側も受取枠の判定に揃えてほしい<br>`CopyEventDialog.vue`・`functions/default/src/eventCopy.ts`・`eventCopyRepeat.ts` が開始時刻の判定（`isInShopTime`）のまま<br>編集画面で作れる時刻（例: 営業 14:00 まで・14:15 開始）のイベントをコピーできない<br>#1534 の仕様の 4 か所の外なので #2546 に切り出した |

---

## 評価セッション（2026-12-04 21:08・shokujii-code-review）

- **評価日時**: 2026-12-04 21:08 JST
- **評価者**: Claude Code（`/shokujii-code-review`）
- **ブランチ名**: `feat/1534`
- **PR**: 未作成
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 店舗一覧の戻り値を `as` でキャストしている<br>`base/src/components/EventEdit.vue` の `shops` computed<br>型の不一致を検出できない（既存の書き方を引き継いだもの）<br>`getPartnerShopsWithAvailability` をジェネリクスにしてキャストを削除 |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | `displayShops` が `props.shops` を中継するだけの computed<br>`base/src/components/eventcreate/EventShop.vue`<br>不要な中継で読みにくい<br>テンプレートで `props.shops` を直接使い、computed を削除 |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/components/EventEdit.vue:262`

**該当コード（レビュー時点の diff）**:

```diff
-type BokudeliPartnerShopWithExtras = BokudeliPartnerShop & {
-  distance: number
-  min_orders_on_spot: number
-}
-const shops = computed<BokudeliPartnerShopWithExtras[] | undefined>(() => {
+type BokudeliPartnerShopWithAvailability = BokudeliPartnerShop &
+  Pick<PartnerShopWithAvailability, 'distance' | 'min_orders_on_spot' | 'unavailable_reasons'>
+
+/** 承認済み・営業中の全店舗（注文できない店舗も理由付きで含む。注文できる店舗が先） */
+const shops = computed<BokudeliPartnerShopWithAvailability[] | undefined>(() => {
   const selectedLocation = location.value
   if (selectedLocation == null) {
     return undefined
   }
-  const list = getDeliverablePartnerShopsSorted(
+  const list = getPartnerShopsWithAvailability(
     { longitude: selectedLocation.longitude, latitude: selectedLocation.latitude },
     event.value?.event_start_datetime,
     partnerShopListStore.shops ?? [],
   )
-  return list as BokudeliPartnerShopWithExtras[]
+  return list as BokudeliPartnerShopWithAvailability[]
 })
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: `EventEdit.vue` で `getPartnerShopsWithAvailability` の戻り値を `as BokudeliPartnerShopWithAvailability[]` でキャストしている（既存の書き方を引き継いだもの）→ 関数を `T extends PartnerShop` のジェネリクスにして、呼び出し側のキャストをなくす。

**コメント要約**: 店舗一覧の戻り値を `as` でキャストしている<br>`base/src/components/EventEdit.vue` の `shops` computed<br>型の不一致を検出できない（既存の書き方を引き継いだもの）<br>`getPartnerShopsWithAvailability` をジェネリクスにしてキャストを削除

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: チェックリスト「`as` によるキャストを使用していないか」に該当。本 PR で追加した関数の型付けで解消でき、修正方針が一意のため手順 3b で自動修正した。

---

**識別子**: RC-2（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/components/eventcreate/EventShop.vue:30`

**該当コード（レビュー時点の diff）**:

```diff
-const displayShops = computed(() => {
-  return props.shops.map((shop) => {
-    // const addInformation = { week: 'ここ', time: 'どうする？' }
-    // return { ...shop, ...addInformation }
-    return shop
-  })
-})
+const displayShops = computed(() => props.shops)
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: `EventShop.vue` の `displayShops` が `props.shops` を中継するだけの computed になっている → テンプレートで `props.shops` を直接使う。

**コメント要約**: `displayShops` が `props.shops` を中継するだけの computed<br>`base/src/components/eventcreate/EventShop.vue`<br>不要な中継で読みにくい<br>テンプレートで `props.shops` を直接使い、computed を削除

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: チェックリスト「不要な変数への代入を中継していないか」に該当。修正方針が一意のため手順 3b で自動修正した。

---

## 評価セッション（2026-12-04 21:30・review-comments-evaluate）

- **評価日時**: 2026-12-04 21:30 JST
- **ブランチ名**: `feat/1534`
- **PR**: [#2538](https://github.com/nijuniinc/bokudeli-event-new/pull/2538)
- **Outdated 除外件数**: 0 件
- **レビュー非該当スキップ件数**: 4 件（7411351431 Codex 状態サマリの定型、7411352896 レビュー依頼の定型文、7411355744 Copilot のエラー通知（コードへの言及なし）、6188860501 Codex レビュー本文の接続案内のみ）
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-3 | 6188884286 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot review overview（指摘 1 件の要約と変更ファイルの一覧）<br>実体のインライン指摘 #discussion_r4799770628 は RC-4 で評価済み<br>overview 自体に追加の修正要求はない |
| [x] | RC-4 | 4799770628 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 🐛 実害 | 🔧 微修正 | S | メニューから店舗選択へ戻ったとき、選択した店舗の位置に戻らないことがある<br>`base/src/components/EventEdit.vue` のスクロール復元（`nextTick` 後に `scrollIntoView`）<br>店舗一覧がメニューより長いと、画面切り替え中の短い高さでスクロールが止まる<br>切り替え完了（コンテナの高さ指定が外れる）まで待ち、まだステップ 2 のときだけ復元する |
| [x] | RC-5 | 4799751544 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 🐛 実害 | 🔧 微修正 | S | RC-4 と同じ不具合（Codex 側の指摘）<br>`base/src/components/EventEdit.vue` のスクロール復元<br>下の方の店舗を選んで戻ると、その店舗の位置まで戻れない<br>RC-4 と同じ修正で解消 |

---

**識別子**: RC-3（GitHub id: 6188884286）

**レビュワー**: Copilot（copilot-pull-request-reviewer[bot]）

**指摘箇所**: PR トップレベル（レビュー本文）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

<!-- ccr-overview-v2 -->

### 🟡 Changes recommended

ステッパーの遷移完了前にスクロールを復元しているため、店舗一覧がメニューより長い場合、戻った際に選択店舗が画面外になる可能性があります。

<details open>
<summary><strong>1 open issue</strong></summary>

- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [店舗パネルの遷移完了後に選択店舗へのスクロールを復元する](https://github.com/nijuniinc/bokudeli-event-new/pull/2538#discussion_r4799770628) · New
</details>

<details>
<summary><strong>What changed in this PR</strong></summary>

イベント編集の店舗選択を改善し、注文できない店舗も理由付きで表示する変更です。user・enterprise の共通画面に反映されます。

**変更内容:**
- 注文可否と複数の不可理由を共通化し、営業時間判定を30分の受取枠との重なりに統一。
- 店舗カードに詳細情報を追加し、メニューから戻る際のスクロール復元を追加。
- 境界条件・並び順のテストとレビュー記録を追加。

| File | Description |
| ---- | ----------- |
| `documents/​レビューコメント/​review-feat-1534.md` | セルフレビューの対応記録 |
| `common/​src/​utils/​validateReservationRequest.ts` | 予約申請を受取枠判定に変更 |
| `common/​src/​utils/​partnerShopDeliverable.ts` | 注文可否・不可理由・並び順を共通化 |
| `common/​src/​utils/​partnerShopDeliverable.test.ts` | 不可理由と並び順を検証 |
| `common/​src/​utils/​eventPickup.ts` | 受取枠の算出・営業判定を追加 |
| `common/​src/​utils/​eventPickup.test.ts` | 境界・複数営業時間・日またぎを検証 |
| `common/​src/​utils/​datetime.ts` | 営業時間帯と重なり判定を追加 |
| `common/​src/​constants/​eventPickup.ts` | 受取枠30分を定数化 |
| `base/​src/​locales/​messages/​ja.ts` | 店舗情報・不可理由の文言を追加 |
| `base/​src/​components/​EventEdit.vue` | 店舗一覧・自動解除・スクロール復元を更新 |
| `base/​src/​components/​eventcreate/​EventShop.vue` | 店舗情報と不可理由を表示し選択を制御 |
</details>

<sub>Review effort: Balanced</sub>

**コメント要約**: Copilot review overview（指摘 1 件の要約と変更ファイルの一覧）<br>実体のインライン指摘 #discussion_r4799770628 は RC-4 で評価済み<br>overview 自体に追加の修正要求はない

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**: リンク先の #discussion_r4799770628 はインライン取得結果にあり、RC-4 で評価・修正した。overview の要約文も同じ不具合の説明で、overview 自体に追加の修正要求はない。

---

**識別子**: RC-4（GitHub id: 4799770628）

**レビュワー**: Copilot

**指摘箇所**: `base/src/components/EventEdit.vue:363`

**該当コード（レビュー時点の diff）**:

```diff
@@ -347,6 +347,29 @@ watch(
   { immediate: true },
 )
 
+/**
+ * 店舗選択（ステップ 2）→ メニュー（ステップ 3）で離れたときのスクロール位置。
+ * ステップ 3 → 2 で戻ったときに、選択中の店舗カードへスクロールする。カードが見つからなければ位置を復元する（#1534）。
+ */
+const shopStepScrollY = ref<number | null>(null)
+watch(stepper, async (newStep, oldStep) => {
+  if (oldStep === 2 && newStep === 3) {
+    shopStepScrollY.value = window.scrollY
+    return
+  }
+  if (oldStep !== 3 || newStep !== 2) {
+    return
+  }
+  await nextTick()
```

**レビュワーのコメント（原文）**:

[must] `nextTick()` はステッパーの切り替えアニメーション完了を待たないため、店舗一覧がメニューより長い場合、戻った後に選択店舗が画面外になることがあります。[Vuetify の高さ更新処理](https://github.com/vuetifyjs/vuetify/blob/v3.10.11/packages/vuetify/src/components/VWindow/VWindowItem.tsx)が完了する前に `scrollIntoView()` を実行すると、一時的に高さが制限された内側の領域がスクロールされ、最終的な表示位置とずれます。店舗パネルの遷移完了後に、まだステップ 2 であることを確認してスクロールを復元してください。

**コメント要約**: メニューから店舗選択へ戻ったとき、選択した店舗の位置に戻らないことがある<br>`base/src/components/EventEdit.vue` のスクロール復元（`nextTick` 後に `scrollIntoView`）<br>店舗一覧がメニューより長いと、画面切り替え中の短い高さでスクロールが止まる<br>切り替え完了（コンテナの高さ指定が外れる）まで待ち、まだステップ 2 のときだけ復元する

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: `node_modules/vuetify/lib/components/VWindow/VWindowItem.js` で、切り替え開始時に元画面の高さを `.v-window__container` に固定し、遷移完了時（`onAfterEnter` / `onAfterLeave`）に外すことを確認した。本 PR で追加したスクロール復元が、店舗一覧が長い（＝復元が最も必要な）ケースで効かないため必須とした。`waitForStepperTransitionEnd` で高さ指定が外れるまで（最大 1 秒）待ち、待機後もステップ 2 のときだけ復元するよう手順 4a で自動修正した。

---

**識別子**: RC-5（GitHub id: 4799751544）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `base/src/components/EventEdit.vue:367`

**該当コード（レビュー時点の diff）**:

```diff
@@ -347,6 +347,29 @@ watch(
   { immediate: true },
 )
 
+/**
+ * 店舗選択（ステップ 2）→ メニュー（ステップ 3）で離れたときのスクロール位置。
+ * ステップ 3 → 2 で戻ったときに、選択中の店舗カードへスクロールする。カードが見つからなければ位置を復元する（#1534）。
+ */
+const shopStepScrollY = ref<number | null>(null)
+watch(stepper, async (newStep, oldStep) => {
+  if (oldStep === 2 && newStep === 3) {
+    shopStepScrollY.value = window.scrollY
+    return
+  }
+  if (oldStep !== 3 || newStep !== 2) {
+    return
+  }
+  await nextTick()
+  const shopId = event.value?.shop_id ?? ''
+  const card = shopId !== '' ? document.querySelector<HTMLElement>(`[data-shop-id="${CSS.escape(shopId)}"]`) : null
+  if (card != null) {
+    card.scrollIntoView({ block: 'center' })
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  ステッパーの遷移完了後に店舗カードへスクロールしてください**

🟡 修正提案: 店舗一覧がメニュー画面より縦に長く、下方の店舗を選んでからステップ3→2へ戻る場合、`nextTick()` だけではスクロール復元が早すぎます。この画面の `v-stepper` が内部で使う Vuetify の `VWindowItem` は、遷移開始時にコンテナを元画面の高さへ固定し、その後に高さをアニメーションさせます（`node_modules/vuetify/lib/components/VWindow/VWindowItem.js` の `onBeforeTransition` / `onEnterTransition`）。その途中で `scrollIntoView()` を呼ぶと、まだ短いスクロール領域の末尾で位置が制限され、一覧の展開完了後も選択中のカードへ戻れません。遷移完了後にスクロールするか、復元時の遷移を無効にしてください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**: RC-4 と同じ不具合（Codex 側の指摘）<br>`base/src/components/EventEdit.vue` のスクロール復元<br>下の方の店舗を選んで戻ると、その店舗の位置まで戻れない<br>RC-4 と同じ修正で解消

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-4 と同じ不具合で、GitHub id が別のため別 RC とした。評価は指摘内容で判断し、RC-4 と揃えて必須とした（レビュワー側の P2 表記には合わせていない）。修正は「遷移完了後にスクロールする」案を採用し、RC-4 と同じ変更で解消した。

---

## 評価セッション（2026-12-05 11:37・review-comments-evaluate）

- **評価日時**: 2026-12-05 11:37 JST
- **ブランチ名**: `feat/1534`
- **PR**: [#2538](https://github.com/nijuniinc/bokudeli-event-new/pull/2538)
- **対象**: 2026-12-05T02:15:35Z 以降のコメント（並び順・表示調整の push 後の再レビュー依頼）
- **Outdated 除外件数**: 0 件
- **レビュー非該当スキップ件数**: 2 件（7430072358 レビュー依頼の定型文、6199757413 Codex レビュー本文の接続案内のみ）
- **重複除外**: なし
- **備考**: Copilot は監視時間内に新しいコメントなし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-6 | 4808449511 | 🟡 修正提案 | 📤 #2546 別Issue化 | 📤 スコープ外 | 👤 UX | 📋 仕様追加 | — | Codex のインライン指摘。イベントコピー側も受取枠の判定に揃えてほしい<br>`CopyEventDialog.vue`・`functions/default/src/eventCopy.ts`・`eventCopyRepeat.ts` が開始時刻の判定（`isInShopTime`）のまま<br>編集画面で作れる時刻（例: 営業 14:00 まで・14:15 開始）のイベントをコピーできない<br>#1534 の仕様の 4 か所の外なので #2546 に切り出した |

---

**識別子**: RC-6（GitHub id: 4808449511）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `common/src/utils/eventPickup.ts:19`

**該当コード（レビュー時点の diff）**:

```diff
@@ -0,0 +1,40 @@
+import { PICKUP_WINDOW_MILLIS } from '../constants/eventPickup.js'
+import type { PartnerShop } from '../schemas/PartnerShop.js'
+import { getShopOpenRangesOnDay, isTimeRangeOverlappingShopTime, type ShopOpenRange } from './datetime.js'
+
+/**
+ * イベント開始時刻から受取枠（開始 30 分前〜開始時刻）を返す。
+ * 主催者による受取時刻の指定（#1427）が入るまでは、受取時刻 = 開始時刻として扱う。
+ */
+export function getPickupWindowFromEventStart(eventStartMillis: number): ShopOpenRange {
+  return { start: eventStartMillis - PICKUP_WINDOW_MILLIS, end: eventStartMillis }
+}
+
+/**
+ * 受取枠が店舗の営業時間に少しでも重なるか。
+ * 店舗選択画面・下書きの自動解除・保存前チェック・予約申請チェックで共通に使う（#1534）。
+ */
+export function isPickupWindowInShopTime(eventStartMillis: number, shop: PartnerShop): boolean {
+  const window = getPickupWindowFromEventStart(eventStartMillis)
+  return isTimeRangeOverlappingShopTime(window.start, window.end, shop)
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  イベントコピー側も受取枠による営業時間判定に統一してください**

🚨 必須修正: 例えば営業時間が14:00までの店舗で14:15開始のイベントは、今回の変更で作成・予約申請できるようになりますが、そのイベントを同じ開始時刻でコピーできません。`base/src/components/manage/community/CopyEventDialog.vue` の候補日探索・`allowedDates`・繰り返しプレビューは依然として `isInShopTime` を使うため、毎日14:00閉店の店舗ではコピー先の候補日がすべて除外されます。また、サーバー側も `functions/default/src/eventCopy.ts:61` と `eventCopyRepeat.ts:87` で同じ日時を拒否します。新しく許可するイベントをコピー経路でも扱えるよう、これらの判定も受取枠ベースに揃えてください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**: Codex のインライン指摘。イベントコピー側も受取枠の判定に揃えてほしい<br>`CopyEventDialog.vue`・`functions/default/src/eventCopy.ts`・`eventCopyRepeat.ts` が開始時刻の判定（`isInShopTime`）のまま<br>編集画面で作れる時刻（例: 営業 14:00 まで・14:15 開始）のイベントをコピーできない<br>#1534 の仕様の 4 か所の外なので #2546 に切り出した

**評価**: 🟡 修正提案

**ステータス**: 📤 #2546 別Issue化

**PRスコープ**: 📤 スコープ外

**ラベル**: 👤 UX

**変更種別**: 📋 仕様追加

**想定工数**: —

**判断理由**: 指摘の食い違い（編集画面で作れる時刻のイベントをコピーできない）は事実で、PR 本文の「レビューしてほしい観点」と残課題にも挙げていた。ただし #1534 の仕様（2026-12-04 確定）が受取枠の判定に変えると定めたのは、店舗一覧・下書きの自動解除・保存前チェック・予約申請チェックの 4 か所で、イベントコピーは含まない。コピーは本 PR の前と同じ挙動（開始時刻の判定）のままで、新たに壊れた処理はないため、P2 の表記どおり 🟡 とした。Functions（`eventCopy.ts` / `eventCopyRepeat.ts`）と画面の両方を変えてテストを足す作業（別 Issue 側の見積もりは M）になるため、#2546 に切り出した。

