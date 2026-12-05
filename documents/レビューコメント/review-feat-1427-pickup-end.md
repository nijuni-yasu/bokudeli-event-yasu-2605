# ブランチ feat/1427-pickup-end レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 新規の受取時刻欄で `defineModel` と `defineProps` を併用していた<br>`base/src/components/eventcreate/EventPickupEndField.vue`<br>規約「props と model を同時に定義しない」に反する<br>`shop` も `defineModel('shop')` にし、`EventShopNotice.vue` から `v-model:shop` で渡す |
| [x] | RC-2 | 6188897930 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>リンク先の指摘は RC-4〜RC-6 で扱う |
| [x] | RC-3 | 4799768558 | 👌 修正不要 | — | 📤 スコープ外 | 📑 仕様書 | 📋 仕様追加 | M | 店舗の営業判定（候補・選択解除・保存・申請）も指定した受取枠で行うべき<br>`common/src/utils/validateReservationRequest.ts:83`<br>営業判定は既定の受取枠（開始 30 分前〜開始）で行う仕様。営業判定の見直しは #1534 の範囲 |
| [x] | RC-4 | 4799768572 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の受取時刻の変更・削除を Security Rules で拒否し、Rules テストを追加する<br>`common/src/schemas/Event.ts:143`（`firestore.rules` の events 更新条件）<br>セキュリティで影響範囲の確認が必要なため自動修正の対象外 |
| [x] | RC-5 | 4799781760 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | RC-4 と同じ指摘（Copilot）<br>`common/src/schemas/Event.ts:143`<br>下書き以外では受取時刻の変更・削除を Rules で拒否し、テストを追加する |
| [x] | RC-6 | 4799781801 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 申請中にも「お店が承認した受取時刻」と表示される<br>`base/src/locales/messages/ja.ts:590`<br>承認状態に依存しない「※予約申請後は受取時刻を変更できません。」に変更 |
| [x] | RC-7 | 4808561113 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 受取時刻が未指定のときは開始日時を受取時刻に使うので、開始日時も申請後に固定すべき<br>`firestore.rules:188`<br>固定する欄に `event_start_datetime` を追加。コミュマネ画面は下書き以外で readonly 済み |
| [x] | RC-8 | 4808561125 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 承認済みイベントを下書きへ戻すと、次の更新で受取時刻を変えられる（固定の迂回）<br>`firestore.rules:197`<br>下書きへ戻せるのは店舗の予約却下（申請中 → 下書き）だけにし、複数回更新の Rules テストを追加 |
| [x] | RC-9 | 6199891242 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>新規の指摘は RC-7・RC-8、残りの 1 件は対応済みの RC-5 |
| [x] | RC-10 | 4808644503 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 承認済み → 申請中 → 下書きと順に戻すと、固定した欄を変えられる（RC-8 の対応の抜け道）<br>`firestore.rules:212`<br>承認前の状態（下書き・申請中）へ戻す書き込みをまとめて制限し、3 段階の更新の Rules テストを追加 |
| [x] | RC-11 | 4808644544 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | RC-10 と同じ指摘（Copilot）<br>`firestore.rules:212`<br>承認後から申請中へ戻す遷移もコミュマネ・店舗とも拒否する |
| [x] | RC-12 | 6199994240 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>新規の指摘は RC-11、残りの 1 件は対応済みの RC-5 |
| [x] | RC-13 | 4808696367 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 申請後にコミュマネが `partner_id` を自分に差し替えると、店舗の権限で下書きへ戻して固定を外せる<br>`firestore.rules:189`<br>予約申請後に固定する欄に `partner_id` を追加し、差し替えの経路の Rules テストを追加 |
| [x] | RC-14 | 7430821593 | 👌 修正不要 | — | 📤 スコープ外 | 🐛 バグ | 🔧 微修正 | M | 店舗の注文詳細画面を開いたまま却下・再申請されると、古い画面からの承認（イベント全体の書き戻し）が Rules で拒否される<br>`partner/src/pages/order/[eventId].vue:91-98`<br>拒否は古い受取時刻での上書きを防ぐ正しい動作。全体を書き戻す実装は既存のもの |
| [x] | RC-15 | 6200056738 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>新規の指摘は RC-13、残りの 1 件は対応済みの RC-5 |

---

## 評価セッション（2026-12-04 21:21・shokujii-code-review）

- **評価日時**: 2026-12-04 21:21 JST
- **評価者**: Claude Code（`/shokujii-code-review`）
- **ブランチ名**: `feat/1427-pickup-end`
- **PR**: 未作成
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 新規の受取時刻欄で `defineModel` と `defineProps` を併用していた<br>`base/src/components/eventcreate/EventPickupEndField.vue`<br>規約「props と model を同時に定義しない」に反する<br>`shop` も `defineModel('shop')` にし、`EventShopNotice.vue` から `v-model:shop` で渡す |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/components/eventcreate/EventPickupEndField.vue:19`

**該当コード（レビュー時点の diff）**:

```diff
+const event = defineModel<BokudeliEvent>({ required: true })
+const props = defineProps<{
+  shop: BokudeliPartnerShop | null
+}>()
```

**レビュワーのコメント（原文）**:

🟡 `defineModel`（event）と `defineProps`（shop）を同時に定義しています。チェックリスト「`props` と `model` を同時に定義していないか」に反するため、`EventShopNotice.vue` と同じく `shop` も `defineModel('shop')` にそろえてください。

**コメント要約**: 新規の受取時刻欄で `defineModel` と `defineProps` を併用していた<br>`base/src/components/eventcreate/EventPickupEndField.vue`<br>規約「props と model を同時に定義しない」に反する<br>`shop` も `defineModel('shop')` にし、`EventShopNotice.vue` から `v-model:shop` で渡す

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: プロジェクトのレビューチェックリスト（Vue リアクティビティ）に明記された規約違反。修正方針が一意で工数 S のため、手順 3b で自動修正した。

---

## 評価セッション（2026-12-04 21:33・review-comments-evaluate auto）

- **評価日時**: 2026-12-04 21:33 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/1427-pickup-end`
- **PR**: [#2539](https://github.com/nijuniinc/bokudeli-event-new/pull/2539)
- **対象**: 2026-12-04T12:23:23Z 以降のコメント
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 4（Codex のサマリ・依頼コメント・Copilot のエラー返信・Codex のレビュー受付）
- **重複除外**: RC-5 は RC-4 と同じ指摘（別レビュワーのため RC は分けて記録）
- **手順 4a 自動修正**: RC-6（🚨 1件 / 🟡 0件）。RC-4・RC-5 はセキュリティの影響範囲確認が必要なため対象外

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-2 | 6188897930 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>リンク先の指摘は RC-4〜RC-6 で扱う |
| [x] | RC-3 | 4799768558 | 👌 修正不要 | — | 📤 スコープ外 | 📑 仕様書 | 📋 仕様追加 | M | 店舗の営業判定（候補・選択解除・保存・申請）も指定した受取枠で行うべき<br>`common/src/utils/validateReservationRequest.ts:83`<br>営業判定は既定の受取枠（開始 30 分前〜開始）で行う仕様。営業判定の見直しは #1534 の範囲 |
| [x] | RC-4 | 4799768572 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の受取時刻の変更・削除を Security Rules で拒否し、Rules テストを追加する<br>`common/src/schemas/Event.ts:143`（`firestore.rules` の events 更新条件）<br>セキュリティで影響範囲の確認が必要なため自動修正の対象外 |
| [x] | RC-5 | 4799781760 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | RC-4 と同じ指摘（Copilot）<br>`common/src/schemas/Event.ts:143`<br>下書き以外では受取時刻の変更・削除を Rules で拒否し、テストを追加する |
| [x] | RC-6 | 4799781801 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 申請中にも「お店が承認した受取時刻」と表示される<br>`base/src/locales/messages/ja.ts:590`<br>承認状態に依存しない「※予約申請後は受取時刻を変更できません。」に変更 |

---

**識別子**: RC-2（GitHub id: 6188897930）

**レビュワー**: Copilot（レビュー概要）

**指摘箇所**: `PR 全体（レビュー本文）`

**該当コード（レビュー時点の diff）**:

```diff
（レビュー本文のため diff なし）
```

**レビュワーのコメント（原文）**:

### 🟡 Changes recommended

Persistence rules still allow pickup times to be changed or deleted after reservation submission, and pending reservations are misleadingly described as shop-approved.

- 下書き以外では受取時刻の変更・削除をルールで拒否する · New
- 申請中に承認済みと誤認させる受取時刻の案内を修正する · New

**コメント要約**: Copilot のレビュー概要（目次）<br>リンク先の指摘は RC-4〜RC-6 で扱う

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: 📝 その他

**変更種別**: —

**想定工数**: —

**判断理由**: 個別指摘の目次。リンク先は RC-4〜RC-6 で評価する。

---

**識別子**: RC-3（GitHub id: 4799768558）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `common/src/utils/validateReservationRequest.ts:83`

**該当コード（レビュー時点の diff）**:

```diff
   validateEventStart(event.event_start_datetime, nowMillis, reasons)
   validateShop(event.shop_id, event.event_start_datetime, partnerShops, location, reasons)
+  validatePickupEnd(event, partnerShops, reasons)
```

**レビュワーのコメント（原文）**:

**店舗の営業判定にも指定した受取時刻を反映する**

🚨 必須修正: イベント開始時刻が営業時間外でも、指定した受取枠なら営業中に受け取れるケースを処理できません。例えば営業時間11:00〜17:00、イベント18:00〜21:00、受取時刻16:00は新しい選択条件を満たしますが、直前の `validateShop` は引き続きイベント開始時刻で判定して `SHOP_NOT_OPEN` を返します。さらに `base/src/components/EventEdit.vue` の営業時間監視は店舗選択を解除し、`assertCurrentShopDeliverable` も開始時刻基準で保存を拒否します。指定時刻の検証だけを追加するのではなく、店舗候補・選択解除・保存・申請の営業判定も指定した受取枠と整合させてください。

**コメント要約**: 店舗の営業判定（候補・選択解除・保存・申請）も指定した受取枠で行うべき<br>`common/src/utils/validateReservationRequest.ts:83`<br>営業判定は既定の受取枠（開始 30 分前〜開始）で行う仕様。営業判定の見直しは #1534 の範囲

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: 📤 スコープ外

**ラベル**: 📑 仕様書

**変更種別**: 📋 仕様追加

**想定工数**: M

**判断理由**: #1427 の仕様では、店舗を選べるかどうかの営業判定は既定の受取枠（開始 30 分前〜開始）で行い、受取時刻の指定は選んだ店舗の営業枠の中で行う。営業判定の基準の見直しは #1534 の担当範囲で、本 PR では変えない。

---

**識別子**: RC-4（GitHub id: 4799768572）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `common/src/schemas/Event.ts:143`

**該当コード（レビュー時点の diff）**:

```diff
   minimum_participants: optionalDeleteField(MinimumParticipantsDbInnerSchema),
+  /** 主催者が指定した受取時刻（受取枠の終わり）。未指定はイベント開始時刻を使う（#1427） */
+  event_pickup_end_datetime: optionalDeleteField(TimestampSchema),
```

**レビュワーのコメント（原文）**:

**予約申請後の受取時刻変更をSecurity Rulesで禁止する**

🚨 必須修正: 受取時刻を予約申請後に固定する制約が画面の `readonly` にしかなく、Firestore SDKからは申請中・承認済みでもこのフィールドを変更・削除できます。確認した `firestore.rules` の `/communities/{community}/events/{event}` では、マネージャーの更新条件に受取時刻の不変性チェックがありません。変更後の値は店舗の注文詳細や後続メールにそのまま使われる一方、`eventStatusChangeMail.ts` はステータス遷移がない更新では通知しないため、店舗に申請した受取時刻を通知なしで差し替えられます。チェックリストの新規フィールドの書き込み制約に従い、下書き以外では値が変わらないことをRulesで検証し、Rulesテストも追加してください。

**コメント要約**: 予約申請後の受取時刻の変更・削除を Security Rules で拒否し、Rules テストを追加する<br>`common/src/schemas/Event.ts:143`（`firestore.rules` の events 更新条件）<br>セキュリティで影響範囲の確認が必要なため自動修正の対象外

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: 指摘は妥当（画面の readonly だけでは申請後の書き換えを防げない）。ただし Rules の変更は、主催者・サポーター・店舗の既存の更新経路（`updateEvent` の全フィールド書き戻しを含む）への影響確認が必要なため、自動修正の対象外として人の判断を待つ。既存の `event_deadline_datetime` も同様に Rules で固定されていない点も合わせて判断が必要。 → ユーザーの指示（2026-12-05）で対応。下書き以外ではコミュマネの変更・削除を拒否し、店舗は常に変更不可、運営は修正のため対象外とした（`firestore.rules` の `eventApplyFixedFieldsManagerWriteValid` / `eventApplyFixedFieldsUnchanged`）。全フィールド書き戻しでも値が同じなら差分に出ないため既存の更新経路は通る。Rules テスト `tests/firestore-rules/src/eventApplyFixedFields.test.ts` を追加。（その後 RC-8 の対応で、店舗も下書きのあいだは変更できるように改めた）

---

**識別子**: RC-5（GitHub id: 4799781760）

**レビュワー**: Copilot

**指摘箇所**: `common/src/schemas/Event.ts:143`

**該当コード（レビュー時点の diff）**:

```diff
   minimum_participants: optionalDeleteField(MinimumParticipantsDbInnerSchema),
+  /** 主催者が指定した受取時刻（受取枠の終わり）。未指定はイベント開始時刻を使う（#1427） */
+  event_pickup_end_datetime: optionalDeleteField(TimestampSchema),
```

**レビュワーのコメント（原文）**:

[must] 予約申請後の変更禁止を保存側でも保証してください。現状の `firestore.rules:305-315` は主催者・店舗によるイベント更新にこのフィールドの制約を設けておらず、`updateEvent` も全フィールドを書き戻すため、画面を閲覧専用にするだけでは申請・承認後でも受取時刻を変更・削除できます。その場合、承認時と異なる時刻が以後のメールや partner 画面に表示されます。既存ステータスが下書き以外ならこの値の変更・削除を拒否する Rules と、その検証テストを追加してください。

**コメント要約**: RC-4 と同じ指摘（Copilot）<br>`common/src/schemas/Event.ts:143`<br>下書き以外では受取時刻の変更・削除を Rules で拒否し、テストを追加する

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: RC-4 と同じ指摘。判断も RC-4 と同じ（セキュリティの影響範囲確認が必要なため自動修正の対象外）。 → ユーザーの指示（2026-12-05）で対応。下書き以外ではコミュマネの変更・削除を拒否し、店舗は常に変更不可、運営は修正のため対象外とした（`firestore.rules` の `eventApplyFixedFieldsManagerWriteValid` / `eventApplyFixedFieldsUnchanged`）。全フィールド書き戻しでも値が同じなら差分に出ないため既存の更新経路は通る。Rules テスト `tests/firestore-rules/src/eventApplyFixedFields.test.ts` を追加。

---

**識別子**: RC-6（GitHub id: 4799781801）

**レビュワー**: Copilot

**指摘箇所**: `base/src/locales/messages/ja.ts:590`

**該当コード（レビュー時点の diff）**:

```diff
+    pick_up_time_hint_specified:
+      '※お店は {window} の間に商品をお届けします。この受取時刻はお店にも伝わります。開催日時やお店を変えると指定は取り消されます。',
+    pick_up_time_hint_fixed: '※お店が承認した受取時刻です。予約申請後は変更できません。',
```

**レビュワーのコメント（原文）**:

[must] この文言は `EventPickupEndField.vue` で下書き以外の全状態に表示されるため、予約申請直後の `applying_reservation` でも「お店が承認した受取時刻」と案内されます。まだ店舗が承認・却下を判断している段階なので、承認済みと誤認させないよう、承認状態に依存しない文言にしてください。

**コメント要約**: 申請中にも「お店が承認した受取時刻」と表示される<br>`base/src/locales/messages/ja.ts:590`<br>承認状態に依存しない「※予約申請後は受取時刻を変更できません。」に変更

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 申請中（承認前）にも表示されるため、承認済みと読める文言は誤り。修正方針が一意で工数 S のため手順 4a で自動修正した。

## 評価セッション（2026-12-05 11:50・review-comments-evaluate auto）

- **評価日時**: 2026-12-05 11:50 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/1427-pickup-end`
- **PR**: [#2539](https://github.com/nijuniinc/bokudeli-event-new/pull/2539)
- **対象**: 2026-12-05T02:34:38Z 以降のコメント（Rules 追加 7e7ce90da へのレビュー）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（依頼コメント・Codex のレビュー受付「重大な問題なし」・Copilot の作業結果コメント）
- **重複除外**: なし
- **手順 4a 自動修正**: なし。RC-7・RC-8 はセキュリティ項目だが、ユーザーの指示（2026-12-05「Rules での固定を進めて」）の範囲で固定の抜け道を塞ぐ修正のため対応した

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-7 | 4808561113 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 受取時刻が未指定のときは開始日時を受取時刻に使うので、開始日時も申請後に固定すべき<br>`firestore.rules:188`<br>固定する欄に `event_start_datetime` を追加。コミュマネ画面は下書き以外で readonly 済み |
| [x] | RC-8 | 4808561125 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 承認済みイベントを下書きへ戻すと、次の更新で受取時刻を変えられる（固定の迂回）<br>`firestore.rules:197`<br>下書きへ戻せるのは店舗の予約却下（申請中 → 下書き）だけにし、複数回更新の Rules テストを追加 |
| [x] | RC-9 | 6199891242 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>新規の指摘は RC-7・RC-8、残りの 1 件は対応済みの RC-5 |

---

**識別子**: RC-7（GitHub id: 4808561113）

**レビュワー**: Copilot

**指摘箇所**: `firestore.rules:188`

**該当コード（レビュー時点の diff）**:

```diff
             return (resource == null && eventMinimumParticipantsCreateValid())
                 || (resource != null && eventMinimumParticipantsManagerUpdateValid());
         }
+        // 予約申請で確定し、以後は変えられない欄（#1427 受取時刻）。Functions は Admin SDK で書くので Rules の対象外
+        function eventApplyFixedKeys() {
+            return ['event_pickup_end_datetime'];
```

**レビュワーのコメント（原文）**:

[must] 未指定のイベントでは `getEventPickupEndDatetime` が開始日時を受取時刻として使うため、コミュマネや店舗が SDK で開始日時だけを更新すると、申請・承認後でも配送時刻が変わります。未指定の場合は開始日時も固定対象に含め、実際に配送に使う時刻を保護してください。この更新を拒否する Rules テストも追加してください。

**コメント要約**: 受取時刻が未指定のときは開始日時を受取時刻に使うので、開始日時も申請後に固定すべき<br>`firestore.rules:188`<br>固定する欄に `event_start_datetime` を追加。コミュマネ画面は下書き以外で readonly 済み

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 指摘は妥当。コミュマネの画面（`EventBasicInfoCard.vue`）は下書き以外で開始日時を readonly にしており、クライアントで下書き以外のときに開始日時を書く箇所も無いため、指定の有無にかかわらず `event_start_datetime` を固定する欄に加えた（未指定のときだけ固定する条件より単純で、画面の挙動とも一致する）。Rules テストは固定する欄ごとの `describe.each` に開始日時を追加した。

---

**識別子**: RC-8（GitHub id: 4808561125）

**レビュワー**: Copilot

**指摘箇所**: `firestore.rules:197`

**該当コード（レビュー時点の diff）**:

```diff
+        }
+        // コミュマネは下書きのときだけ変更・削除できる（下書きから予約申請へ切り替える書き込みも含む）
+        function eventApplyFixedFieldsManagerWriteValid() {
+            return resource == null
+                || resource.data.get('event_status', {}).get('value', null) == 'in_draft'
+                || eventApplyFixedFieldsUnchanged();
```

**レビュワーのコメント（原文）**:

[must] コミュマネは承認済みイベントを受取時刻を変えずに `in_draft` へ戻し、次の更新で受取時刻を変更できるため、申請後の固定を迂回できます。店舗の正規の予約却下（`applying_reservation` → `in_draft`）は維持しつつ、コミュマネ・店舗双方のステータス遷移を制限し、承認後に下書きを経由して固定を解除できないようにしてください。複数回の更新による迂回を検証する Rules テストも追加してください。

**コメント要約**: 承認済みイベントを下書きへ戻すと、次の更新で受取時刻を変えられる（固定の迂回）<br>`firestore.rules:197`<br>下書きへ戻せるのは店舗の予約却下（申請中 → 下書き）だけにし、複数回更新の Rules テストを追加

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: 指摘は妥当。クライアントで下書きへ戻す書き込みは店舗の予約却下（`partner/src/pages/order/[eventId].vue`、申請中 → 下書き）だけで、コミュマネは戻さない。そこで下書き以外から下書きへ戻す書き込みを、コミュマネは常に拒否し、店舗は申請中からだけ許可した（`eventStatusResetToDraft`）。あわせて、店舗が自分のコミュニティで作るイベントの編集画面（`partner/src/pages/events/create.vue`）が下書きで開始日時と注文期限を書き換えるため、店舗も下書きのあいだは固定する欄を変更できるようにした。Rules テストに、コミュマネ・店舗の下書きへの戻しと、却下後にコミュマネが指定し直す流れを追加した。

## 評価セッション（2026-12-05 12:10・review-comments-evaluate auto）

- **評価日時**: 2026-12-05 12:10 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/1427-pickup-end`
- **PR**: [#2539](https://github.com/nijuniinc/bokudeli-event-new/pull/2539)
- **対象**: 2026-12-05T02:54:15Z 以降のコメント（RC-7・RC-8 の対応へのレビュー）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（依頼コメント・Copilot の作業結果コメント・Codex のレビュー本文）
- **重複除外**: RC-11 は RC-10 と同じ指摘（別レビュワーのため RC は分けて記録）
- **手順 4a 自動修正**: なし。RC-10・RC-11 はセキュリティ項目だが、ユーザーの指示（2026-12-05「Rules での固定を進めて」）の範囲で固定の抜け道を塞ぐ修正のため対応した

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-10 | 4808644503 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 承認済み → 申請中 → 下書きと順に戻すと、固定した欄を変えられる（RC-8 の対応の抜け道）<br>`firestore.rules:212`<br>承認前の状態（下書き・申請中）へ戻す書き込みをまとめて制限し、3 段階の更新の Rules テストを追加 |
| [x] | RC-11 | 4808644544 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | RC-10 と同じ指摘（Copilot）<br>`firestore.rules:212`<br>承認後から申請中へ戻す遷移もコミュマネ・店舗とも拒否する |
| [x] | RC-12 | 6199994240 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>新規の指摘は RC-11、残りの 1 件は対応済みの RC-5 |

---

**識別子**: RC-10（GitHub id: 4808644503）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `firestore.rules:212`

**該当コード（レビュー時点の diff）**:

```diff
+        }
+        // 店舗も下書きのときだけ変更できる。下書きへ戻せるのは予約却下（申請中 → 下書き）だけ
+        function eventApplyFixedFieldsPartnerWriteValid() {
+            return eventStatusValue(resource.data) == 'in_draft'
+                || (eventApplyFixedFieldsUnchanged()
+                    && (!eventStatusResetToDraft() || eventStatusValue(resource.data) == 'applying_reservation'));
```

**レビュワーのコメント（原文）**:

**承認済みから申請中への逆遷移も制限する**

🚨 必須修正: 店舗UIDでSDKから更新する場合、固定対象の欄を変えずに `accepting_order → applying_reservation → in_draft` と更新すると、その後は受取時刻と開始日時を変更できます。今回追加された条件は下書きへの直接の逆遷移だけを制限しており、最初の `applying_reservation` への逆遷移は許可するためです。承認後の受取時刻を固定するには、申請中への逆遷移も制限するなど、複数回の更新でも固定を解除できない条件にし、この3段階の更新を拒否するRulesテストを追加してください。

**コメント要約**: 承認済み → 申請中 → 下書きと順に戻すと、固定した欄を変えられる（RC-8 の対応の抜け道）<br>`firestore.rules:212`<br>承認前の状態（下書き・申請中）へ戻す書き込みをまとめて制限し、3 段階の更新の Rules テストを追加

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 指摘は妥当。RC-8 の対応は下書きへの直接の逆遷移だけを制限しており、店舗が承認済みから申請中へ戻し、次に予約却下として下書きへ戻すと固定を外せた。クライアントで申請中へ移すのはコミュマネの予約申請（下書き → 申請中）だけなので、承認前の状態（下書き・申請中）へ戻す書き込みを `eventStatusRevertedBeforeApproval` にまとめ、申請中へは下書きからだけ、下書きへは申請中からだけ（店舗の予約却下）移れるようにした。Rules テストに、承認後に申請中へ戻す更新（店舗・コミュマネ）と、申請中・下書きと順に戻して受取時刻を変える 3 段階の更新を追加した。

---

**識別子**: RC-11（GitHub id: 4808644544）

**レビュワー**: Copilot

**指摘箇所**: `firestore.rules:212`

**該当コード（レビュー時点の diff）**:

```diff
+        }
+        // 店舗も下書きのときだけ変更できる。下書きへ戻せるのは予約却下（申請中 → 下書き）だけ
+        function eventApplyFixedFieldsPartnerWriteValid() {
+            return eventStatusValue(resource.data) == 'in_draft'
+                || (eventApplyFixedFieldsUnchanged()
+                    && (!eventStatusResetToDraft() || eventStatusValue(resource.data) == 'applying_reservation'));
```

**レビュワーのコメント（原文）**:

[must] 直接の下書き戻しは拒否されますが、店舗は固定欄を変えずに `accepting_order → applying_reservation → in_draft` と更新し、その後で受取時刻・開始日時を変更できます。最初の遷移には制約がなく、2 回目はここで予約却下として許可されるため、承認後の固定を依然として迂回できます。コミュマネ・店舗の両方について承認後から `applying_reservation` へ戻る遷移も拒否し、この複数回更新の経路を Rules テストに追加してください。

**コメント要約**: RC-10 と同じ指摘（Copilot）<br>`firestore.rules:212`<br>承認後から申請中へ戻す遷移もコミュマネ・店舗とも拒否する

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-10 と同じ指摘。対応も RC-10 と同じ。

## 評価セッション（2026-12-05 12:20・review-comments-evaluate auto）

- **評価日時**: 2026-12-05 12:20 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/1427-pickup-end`
- **PR**: [#2539](https://github.com/nijuniinc/bokudeli-event-new/pull/2539)
- **対象**: 2026-12-05T03:04:35Z 以降のコメント（RC-10・RC-11 の対応へのレビュー）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 2（依頼コメント・Codex のレビュー受付「重大な問題なし」）
- **重複除外**: なし
- **手順 4a 自動修正**: なし。RC-13 はセキュリティ項目だが、ユーザーの指示（2026-12-05「Rules での固定を進めて」）の範囲で固定の抜け道を塞ぐ修正のため対応した

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-13 | 4808696367 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | S | 申請後にコミュマネが `partner_id` を自分に差し替えると、店舗の権限で下書きへ戻して固定を外せる<br>`firestore.rules:189`<br>予約申請後に固定する欄に `partner_id` を追加し、差し替えの経路の Rules テストを追加 |
| [x] | RC-14 | 7430821593 | 👌 修正不要 | — | 📤 スコープ外 | 🐛 バグ | 🔧 微修正 | M | 店舗の注文詳細画面を開いたまま却下・再申請されると、古い画面からの承認（イベント全体の書き戻し）が Rules で拒否される<br>`partner/src/pages/order/[eventId].vue:91-98`<br>拒否は古い受取時刻での上書きを防ぐ正しい動作。全体を書き戻す実装は既存のもの |
| [x] | RC-15 | 6200056738 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>新規の指摘は RC-13、残りの 1 件は対応済みの RC-5 |

---

**識別子**: RC-13（GitHub id: 4808696367）

**レビュワー**: Copilot

**指摘箇所**: `firestore.rules:189`

**該当コード（レビュー時点の diff）**:

```diff
                 || (resource != null && eventMinimumParticipantsManagerUpdateValid());
         }
+        // 予約申請で確定し、以後は変えられない欄（#1427 受取時刻）。Functions は Admin SDK で書くので Rules の対象外。
+        // 受取時刻が未指定のときは開始日時を受取時刻に使うので、開始日時も含める
+        function eventApplyFixedKeys() {
+            return ['event_start_datetime', 'event_pickup_end_datetime'];
```

**レビュワーのコメント（原文）**:

[must] 申請中でも `partner_id` はコミュマネが変更できるため、自分の UID に差し替えた後、店舗向け更新権限で `applying_reservation → in_draft` に戻し、受取時刻・開始日時を変更できます。これでは実際の店舗が却下しなくても申請後の固定を解除できます。申請後は店舗の認可に使う `partner_id` も変更不可にし、この複数回更新の経路を Rules テストに追加してください。

**コメント要約**: 申請後にコミュマネが `partner_id` を自分に差し替えると、店舗の権限で下書きへ戻して固定を外せる<br>`firestore.rules:189`<br>予約申請後に固定する欄に `partner_id` を追加し、差し替えの経路の Rules テストを追加

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 指摘は妥当。店舗の更新ルールは `resource.data.partner_id == request.auth.uid` で認可するため、申請後に `partner_id` を差し替えられると店舗の予約却下の経路で固定を外せる。`partner_id` はお店を選んだときに下書きで決まり、申請後に画面から変える経路は無い（下書きでの選び直しは引き続き可）ため、予約申請後に固定する欄に加えた。Rules テストに、下書きでの変更・申請中の変更拒否・差し替えて下書きへ戻す 3 段階の更新の拒否・承認後の店舗による変更拒否を追加した。

---

**識別子**: RC-14（GitHub id: 7430821593）

**レビュワー**: Copilot（作業結果コメント。インライン投稿ができなかったため PR コメントで報告）

**指摘箇所**: `firestore.rules:194-195` / `partner/src/pages/order/[eventId].vue:46,91-98`

**該当コード（レビュー時点の diff）**:

```diff
+        function eventApplyFixedFieldsUnchanged() {
+            return !request.resource.data.diff(resource.data).affectedKeys().hasAny(eventApplyFixedKeys());
+        }
```

**レビュワーのコメント（原文）**:

🚨 **必須修正** [🔧微修正/M] — `firestore.rules:194-195` の固定チェックにより、申請中以降は `event_start_datetime` / `event_pickup_end_datetime` を含む古いイベント全体の書き戻しが拒否されます。店舗詳細画面は初回取得した `event` を保持し、承認時に `eventStore.updateEvent(event)` で全体を書き戻しています（`partner/src/pages/order/[eventId].vue:46,91-98`）。画面を開いたまま却下・再申請されて受取時刻が更新された後に承認すると、購読先は最新化されても `event` は古いままのため、承認更新が Rules に拒否されます。承認時に最新イベント／状態を確認してステータスのみ更新する処理と、再申請後に古い画面から承認するテストが必要です。

**コメント要約**: 店舗の注文詳細画面を開いたまま却下・再申請されると、古い画面からの承認（イベント全体の書き戻し）が Rules で拒否される<br>`partner/src/pages/order/[eventId].vue:91-98`<br>拒否は古い受取時刻での上書きを防ぐ正しい動作。全体を書き戻す実装は既存のもの

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: 📤 スコープ外

**ラベル**: 🐛 バグ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: 指摘の状況（店舗が却下 → 主催者が受取時刻を変えて再申請 → 店舗が却下前に開いていた画面のまま承認）で Rules が拒否するのは意図どおり。Rules が無ければ、古い画面の受取時刻・開始日時で主催者が指定し直した値を黙って上書きしてしまうため、拒否のほうが正しい。開いている画面の値でイベント全体を書き戻す実装は本 PR 以前からのもので、受取時刻以外の項目でも同じ上書きが起きうる。承認・却下をステータスだけの更新にする改修は本 PR の範囲外とする。

## 評価セッション（2026-12-05 12:30・review-comments-evaluate auto）

- **評価日時**: 2026-12-05 12:30 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/1427-pickup-end`
- **PR**: [#2539](https://github.com/nijuniinc/bokudeli-event-new/pull/2539)
- **対象**: 2026-12-05T03:16:10Z 以降のコメント（RC-13 の対応へのレビュー）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（依頼コメント・Codex のレビュー受付「重大な問題なし」・Copilot のレビュー概要「Approval recommended」）
- **重複除外**: なし
- **手順 4a 自動修正**: なし（新規 RC なし）

新規の指摘はなかった。Copilot は RC-13 を解決済みと判定した。概要に未解決として残る 1 件（RC-5、GitHub id 4799781760）は対応済みで、スレッドが未解決のまま残っているだけ。
