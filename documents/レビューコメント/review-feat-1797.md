# ブランチ feat/1797 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 注文期限欄のヒントに承認期限の日数「2」を直書きしていた<br>`base/src/locales/messages/ja.ts`（`shop_notice.deadline_hint_draft`）<br>定数を変えたときに文言だけ古くなる<br>`{days}` にして `SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS` を渡す |
| [ ] | RC-2 | なし | 🟡 修正提案 | 未着手 | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の注文期限（主催者指定・お店の期限）の固定が画面の readonly だけ<br>`common/src/schemas/Event.ts`（`firestore.rules` の events 更新条件）<br>PR #2539 RC-4 / RC-5（受取時刻）と同じ論点。Rules で固定するかは #2539 の判断に合わせる |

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
| [ ] | RC-2 | なし | 🟡 修正提案 | 未着手 | 📌 スコープ内 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の注文期限（主催者指定・お店の期限）の固定が画面の readonly だけ<br>`common/src/schemas/Event.ts`（`firestore.rules` の events 更新条件）<br>PR #2539 RC-4 / RC-5（受取時刻）と同じ論点。Rules で固定するかは #2539 の判断に合わせる |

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

**ステータス**: 未着手

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: 既存の `event_deadline_datetime` も Rules では固定されていない。Rules の変更は主催者・サポーター・店舗の更新経路への影響確認が必要なため、自動修正の対象外として人の判断を待つ。
