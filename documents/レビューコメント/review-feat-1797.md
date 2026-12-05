# ブランチ feat/1797 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 注文期限欄のヒントに承認期限の日数「2」を直書きしていた<br>`base/src/locales/messages/ja.ts`（`shop_notice.deadline_hint_draft`）<br>定数を変えたときに文言だけ古くなる<br>`{days}` にして `SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS` を渡す |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の注文期限（主催者指定・お店の期限）の固定が画面の readonly だけ<br>`common/src/schemas/Event.ts`（`firestore.rules` の events 更新条件）<br>PR #2539 RC-4 / RC-5（受取時刻）と同じ論点。Rules で固定するかは #2539 の判断に合わせる |
| [x] | RC-3 | 6189142370 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>リンク先の指摘は RC-5 で扱う |
| [x] | RC-4 | 4799938042 | 👌 修正不要 | — | 📤 スコープ外 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の受取時刻の変更を Security Rules でも禁止する<br>`common/src/schemas/Event.ts:143`<br>依存先 #2539 のコミットへの指摘。#2539 の RC-4 / RC-5 で扱う |
| [x] | RC-5 | 4799953786 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の注文期限 3 フィールドの変更・削除を Rules で拒否し、テストを追加する<br>`common/src/schemas/Event.ts:147`<br>RC-2 と同じ論点。セキュリティで影響範囲の確認が必要なため自動修正の対象外 |

---

## 評価セッション（2026-12-04 21:45・shokujii-code-review）

- **評価日時**: 2026-12-04 21:45 JST
- **評価者**: Claude Code（`/shokujii-code-review`）
- **ブランチ名**: `feat/1797`
- **PR**: 未作成
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **重複除外**: なし
- **手順 3b 自動修正**: RC-1（🟡 1件）。RC-2 はセキュリティの影響範囲確認が必要なため対象外

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 注文期限欄のヒントに承認期限の日数「2」を直書きしていた<br>`base/src/locales/messages/ja.ts`（`shop_notice.deadline_hint_draft`）<br>定数を変えたときに文言だけ古くなる<br>`{days}` にして `SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS` を渡す |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の注文期限（主催者指定・お店の期限）の固定が画面の readonly だけ<br>`common/src/schemas/Event.ts`（`firestore.rules` の events 更新条件）<br>PR #2539 RC-4 / RC-5（受取時刻）と同じ論点。Rules で固定するかは #2539 の判断に合わせる |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/locales/messages/ja.ts`（`shop_notice.deadline_hint_draft`）

**該当コード（レビュー時点の diff）**:

```diff
+    deadline_hint_draft:
+      '※注文期限まで、参加者は「注文」と「キャンセル」ができます。早めたい場合は日付を選んでください（予約申請の2日後より後、15分刻み）。',
```

**レビュワーのコメント（原文）**:

🟡 選べる範囲の下限は `SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS` から計算しているのに、ヒントには「2日後」と直書きしています。定数を変えると表示だけ古くなるため、`{days}` で定数を渡してください。

**コメント要約**: 注文期限欄のヒントに承認期限の日数「2」を直書きしていた<br>`base/src/locales/messages/ja.ts`（`shop_notice.deadline_hint_draft`）<br>定数を変えたときに文言だけ古くなる<br>`{days}` にして `SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS` を渡す

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 修正方針が一意で工数 S のため手順 3b で自動修正した。予約申請エラーの理由文言（`reservation_request_reason.*`）は引数を渡す仕組みが無く、既存の `event_start_lead_time` も日数を直書きしているため、そちらは既存に合わせて直書きのままとした。

---

**識別子**: RC-2（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `common/src/schemas/Event.ts`（`event_shop_deadline_datetime` / `event_organizer_deadline_datetime`）

**該当コード（レビュー時点の diff）**:

```diff
+  /** お店の設定から出した注文期限。下書きの保存のたびに更新し、承認後は変えない（#1797） */
+  event_shop_deadline_datetime: optionalDeleteField(TimestampSchema),
+  /** 主催者が指定した注文期限。保存で上書きしない。実際の期限は event_deadline_datetime（早い方）（#1797） */
+  event_organizer_deadline_datetime: optionalDeleteField(TimestampSchema),
```

**レビュワーのコメント（原文）**:

🟡 承認時の期限で固定する仕組みが、画面の readonly と「下書きのときだけ再計算する」保存処理だけです。Firestore SDK から直接書けば申請後でも変えられます。PR #2539 で受取時刻について同じ指摘（RC-4 / RC-5）が出ているので、Rules で固定するかどうかをそちらの判断に合わせてください。

**コメント要約**: 予約申請後の注文期限（主催者指定・お店の期限）の固定が画面の readonly だけ<br>`common/src/schemas/Event.ts`（`firestore.rules` の events 更新条件）<br>PR #2539 RC-4 / RC-5（受取時刻）と同じ論点。Rules で固定するかは #2539 の判断に合わせる

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: 既存の `event_deadline_datetime` も Rules では固定されていない。Rules の変更は主催者・サポーター・店舗の更新経路への影響確認が必要なため、自動修正の対象外として人の判断を待つ。 → ユーザーの指示（2026-12-05）で対応。#2539 で追加した予約申請後に固定する欄の一覧（`eventApplyFixedKeys`）に注文期限の 3 欄を加え、下書き以外ではコミュマネ・店舗の変更・削除を拒否（店舗も下書きのあいだは変更可。#2539 RC-8 の対応に合わせた）、運営は修正のため対象外とした。Rules テスト `tests/firestore-rules/src/eventApplyFixedFields.test.ts` を 3 欄分に広げた。

---

## 評価セッション（2026-12-04 21:50・review-comments-evaluate auto）

- **評価日時**: 2026-12-04 21:50 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/1797`
- **PR**: [#2541](https://github.com/nijuniinc/bokudeli-event-new/pull/2541)
- **対象**: 2026-12-04T12:40:00Z 以降のコメント
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 4（Codex のサマリ・依頼コメント・Copilot のエラー返信・Codex のレビュー受付）
- **重複除外**: なし（RC-4 は依存先 PR の指摘として記録）
- **手順 4a 自動修正**: なし（RC-5 はセキュリティの影響範囲確認が必要なため対象外）

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-3 | 6189142370 | 👌 修正不要 | — | — | 📝 その他 | — | — | Copilot のレビュー概要（目次）<br>リンク先の指摘は RC-5 で扱う |
| [x] | RC-4 | 4799938042 | 👌 修正不要 | — | 📤 スコープ外 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の受取時刻の変更を Security Rules でも禁止する<br>`common/src/schemas/Event.ts:143`<br>依存先 #2539 のコミットへの指摘。#2539 の RC-4 / RC-5 で扱う |
| [x] | RC-5 | 4799953786 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の注文期限 3 フィールドの変更・削除を Rules で拒否し、テストを追加する<br>`common/src/schemas/Event.ts:147`<br>RC-2 と同じ論点。セキュリティで影響範囲の確認が必要なため自動修正の対象外 |

---

**識別子**: RC-3（GitHub id: 6189142370）

**レビュワー**: Copilot（レビュー概要）

**指摘箇所**: `PR 全体（レビュー本文）`

**該当コード（レビュー時点の diff）**:

```diff
（レビュー本文のため diff なし）
```

**レビュワーのコメント（原文）**:

### 🟡 Changes recommended（個別指摘への目次）

**コメント要約**: Copilot のレビュー概要（目次）<br>リンク先の指摘は RC-5 で扱う

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: 📝 その他

**変更種別**: —

**想定工数**: —

**判断理由**: 個別指摘の目次。リンク先は RC-5 で評価する。

---

**識別子**: RC-4（GitHub id: 4799938042）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `common/src/schemas/Event.ts:143`

**該当コード（レビュー時点の diff）**:

```diff
   minimum_participants: optionalDeleteField(MinimumParticipantsDbInnerSchema),
+  /** 主催者が指定した受取時刻（受取枠の終わり）。未指定はイベント開始時刻を使う（#1427） */
+  event_pickup_end_datetime: optionalDeleteField(TimestampSchema),
```

**レビュワーのコメント（原文）**:

**予約申請後の受取時刻の変更をSecurity Rulesでも禁止する**

🚨 必須修正: コミュニティ管理者がFirestore SDKから直接更新すると、予約申請・承認後でも受取時刻を変更・削除できます。`firestore.rules` の `/communities/{community}/events/{event}` の更新条件にはこのフィールドの不変性チェックがなく、変更禁止は画面の閲覧専用表示だけです。変更された値は店舗の注文詳細や後続メールに使われますが、`eventStatusChangeMail.ts` はステータスが変わらなければ通知しないため、店舗へ申請した受取時刻を通知なしで差し替えられます。下書き以外ではこの値の変更・削除を拒否するRulesと、その検証テストを追加してください。

**コメント要約**: 予約申請後の受取時刻の変更を Security Rules でも禁止する<br>`common/src/schemas/Event.ts:143`<br>依存先 #2539 のコミットへの指摘。#2539 の RC-4 / RC-5 で扱う

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: 📤 スコープ外

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: 指摘箇所は依存先 #2539（#1427）のコミットで、#2539 の RC-4 / RC-5 と同じ指摘。本 PR では扱わず #2539 側の判断に従う。

---

**識別子**: RC-5（GitHub id: 4799953786）

**レビュワー**: Copilot

**指摘箇所**: `common/src/schemas/Event.ts:147`

**該当コード（レビュー時点の diff）**:

```diff
+  event_pickup_end_datetime: optionalDeleteField(TimestampSchema),
+  /** お店の設定から出した注文期限。下書きの保存のたびに更新し、承認後は変えない（#1797） */
+  event_shop_deadline_datetime: optionalDeleteField(TimestampSchema),
+  /** 主催者が指定した注文期限。保存で上書きしない。実際の期限は event_deadline_datetime（早い方）（#1797） */
+  event_organizer_deadline_datetime: optionalDeleteField(TimestampSchema),
```

**レビュワーのコメント（原文）**:

[must] 予約申請後の期限固定を保存側でも保証してください。`firestore.rules:305-315` はこれらのフィールドにも実際の `event_deadline_datetime` にも不変性チェックがなく、主催者は SDK から申請・承認後でも変更・削除できます。ステータスを変えない更新では `eventStatusChangeMail.ts` の通知も送られないため、店舗に伝えた期限を通知なしで差し替え、注文・キャンセル可能期間を変更できてしまいます。下書き以外では期限関連3フィールドの変更・削除を拒否する Rules と検証テストを追加してください。

**コメント要約**: 予約申請後の注文期限 3 フィールドの変更・削除を Rules で拒否し、テストを追加する<br>`common/src/schemas/Event.ts:147`<br>RC-2 と同じ論点。セキュリティで影響範囲の確認が必要なため自動修正の対象外

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: 指摘は妥当（セルフレビュー RC-2 と同じ論点）。Rules の変更は主催者・サポーター・店舗の既存の更新経路への影響確認が必要なため、自動修正の対象外として人の判断を待つ。#2539 RC-4 / RC-5 と合わせて判断する。 → ユーザーの指示（2026-12-05）で対応。#2539 で追加した予約申請後に固定する欄の一覧（`eventApplyFixedKeys`）に注文期限の 3 欄を加え、下書き以外ではコミュマネ・店舗の変更・削除を拒否（店舗も下書きのあいだは変更可。#2539 RC-8 の対応に合わせた）、運営は修正のため対象外とした。Rules テスト `tests/firestore-rules/src/eventApplyFixedFields.test.ts` を 3 欄分に広げた。

## 評価セッション（2026-12-05 11:55・review-comments-evaluate auto）

- **評価日時**: 2026-12-05 11:55 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/1797`
- **PR**: [#2541](https://github.com/nijuniinc/bokudeli-event-new/pull/2541)
- **対象**: 2026-12-05T02:34:38Z 以降のコメント（Rules 追加へのレビュー）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 3（依頼コメント・Copilot のエラー返信・Codex のレビュー受付「重大な問題なし」）
- **重複除外**: なし
- **手順 4a 自動修正**: なし（新規 RC なし）

新規の指摘はなかった。依存先 #2539 で受けた指摘（開始日時の固定・下書きへ戻す迂回）の対応は、rebase で本 PR の Rules にも入っている。
