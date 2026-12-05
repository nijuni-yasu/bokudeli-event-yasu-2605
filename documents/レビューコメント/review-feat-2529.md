# ブランチ feat/2529 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4800011605 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 共通コンポーネントが各アプリの `@/router/utils` を import している（依存反転）<br>`base/src/components/manage/event/EventSettingsSummary.vue:14`<br>リンク先を props（`detailsPath` / `shopNoticePath`）にし、user / enterprise のページから渡す |
| [x] | RC-2 | 4800011619 | 👌 修正不要 | — | 📤 スコープ外 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の受取時刻の変更を Rules でも拒否する<br>`common/src/schemas/Event.ts:143`<br>依存先 #2539 のコミットへの指摘。#2539 の RC-4 / RC-5 で扱う |
| [x] | RC-3 | 4800039764 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 バグ | 🔧 微修正 | S | 設定タブで進んだあと、概要から同じステップへのリンクで戻るとステップが切り替わらない<br>`base/src/components/manage/event/EventSettings.vue:19`<br>ステップ指定の無いページでは undefined にし、同じステップへの再入場も変化として伝える |
| [x] | RC-4 | 4800039847 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | RC-1 と同じ指摘（Copilot）<br>`base/src/components/manage/event/EventSettingsSummary.vue:14`<br>RC-1 の修正で解消 |

---

## 評価セッション（2026-12-04 21:58・review-comments-evaluate auto）

- **評価日時**: 2026-12-04 21:58 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/2529`
- **PR**: [#2542](https://github.com/nijuniinc/bokudeli-event-new/pull/2542)
- **対象**: 2026-12-04T12:47:00Z 以降のコメント
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: Codex のサマリ・依頼コメント・レビュー受付、Copilot のレビュー概要
- **重複除外**: RC-4 は RC-1 と同じ指摘（別レビュワーのため RC は分けて記録）
- **手順 4a 自動修正**: RC-1・RC-3・RC-4（🚨 2件 / 🟡 1件）

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4800011605 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 共通コンポーネントが各アプリの `@/router/utils` を import している（依存反転）<br>`base/src/components/manage/event/EventSettingsSummary.vue:14`<br>リンク先を props（`detailsPath` / `shopNoticePath`）にし、user / enterprise のページから渡す |
| [x] | RC-2 | 4800011619 | 👌 修正不要 | — | 📤 スコープ外 | 🔒 セキュリティ | 🔧 微修正 | M | 予約申請後の受取時刻の変更を Rules でも拒否する<br>`common/src/schemas/Event.ts:143`<br>依存先 #2539 のコミットへの指摘。#2539 の RC-4 / RC-5 で扱う |
| [x] | RC-3 | 4800039764 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 バグ | 🔧 微修正 | S | 設定タブで進んだあと、概要から同じステップへのリンクで戻るとステップが切り替わらない<br>`base/src/components/manage/event/EventSettings.vue:19`<br>ステップ指定の無いページでは undefined にし、同じステップへの再入場も変化として伝える |
| [x] | RC-4 | 4800039847 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | RC-1 と同じ指摘（Copilot）<br>`base/src/components/manage/event/EventSettingsSummary.vue:14`<br>RC-1 の修正で解消 |

---

**識別子**: RC-1（GitHub id: 4800011605）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `base/src/components/manage/event/EventSettingsSummary.vue:14`

**該当コード（レビュー時点の diff）**:

```diff
+import { isOrganizerDeadlineApplied } from '@shokujii/common/utils/eventShopDeadline.js'
+import { getEventEditDetailsPath, getEventEditShopNoticePath } from '@/router/utils'
```

**レビュワーのコメント（原文）**:

**設定画面へのリンクを各 app から注入してください**

🚨 必須修正: user と enterprise で共有する新規 base コンポーネントに `@/router/utils` への依存を追加しています。これは AGENTS.md の新規コードにおける依存反転禁止、およびチェックリストの「base 内に app の router 依存を新規追加しない」という規約に反します。現状は両 app に同名の関数があるため動きますが、共有パネルが呼び出し元 app のルーター実装に結合されます。各 app の shell で生成したリンクか resolver を props で渡し、このパネルは表示に限定してください。

**コメント要約**: 共通コンポーネントが各アプリの `@/router/utils` を import している（依存反転）<br>`base/src/components/manage/event/EventSettingsSummary.vue:14`<br>リンク先を props（`detailsPath` / `shopNoticePath`）にし、user / enterprise のページから渡す

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 規約（新規コードで base → app の依存反転を作らない）に反する。修正方針が一意で工数 S のため手順 4a で自動修正した。

---

**識別子**: RC-2（GitHub id: 4800011619）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `common/src/schemas/Event.ts:143`

**該当コード（レビュー時点の diff）**:

```diff
+  /** 主催者が指定した受取時刻（受取枠の終わり）。未指定はイベント開始時刻を使う（#1427） */
+  event_pickup_end_datetime: optionalDeleteField(TimestampSchema),
```

**レビュワーのコメント（原文）**:

**予約申請後の受取時刻の変更を保存側でも拒否してください**

🚨 必須修正: 主催者が Firestore SDK からイベントを更新する場合、予約申請後・承認後でも追加された受取時刻を変更・削除できます。確認した `firestore.rules` の events 更新条件にはこのフィールドの不変性検証がなく、`EventPickupEndField.vue` の readonly だけでは固定されません。（以下略: 既存ステータスが下書き以外の場合は変更・削除を拒否する Rules と検証テストを追加してください）

**コメント要約**: 予約申請後の受取時刻の変更を Rules でも拒否する<br>`common/src/schemas/Event.ts:143`<br>依存先 #2539 のコミットへの指摘。#2539 の RC-4 / RC-5 で扱う

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: 📤 スコープ外

**ラベル**: 🔒 セキュリティ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: 依存先 #2539（#1427）のコミットへの指摘で、#2539 の RC-4 / RC-5 と同じ。本 PR では扱わない。

---

**識別子**: RC-3（GitHub id: 4800039764）

**レビュワー**: Copilot

**指摘箇所**: `base/src/components/manage/event/EventSettings.vue:19`

**該当コード（レビュー時点の diff）**:

```diff
+const step = computed(() => {
+  const q = route.query.step
+  return typeof q === 'string' ? q : '4'
+})
```

**レビュワーのコメント（原文）**:

[must] `settings?step=4` から「進む」でステップ5へ移動し、概要タブ経由で「イベント詳細」リンクを押すと、ステップ5が残ります。概要タブでも既定値が `'4'` のため、戻ったときに `props.step` が変わらず、`EventEdit.vue` の watch が発火しません。設定タブ以外では `undefined` を返すなど、同じステップへの再入場でも指定が反映されるようにしてください。

**コメント要約**: 設定タブで進んだあと、概要から同じステップへのリンクで戻るとステップが切り替わらない<br>`base/src/components/manage/event/EventSettings.vue:19`<br>ステップ指定の無いページでは undefined にし、同じステップへの再入場も変化として伝える

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 バグ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 指摘どおりの不具合。初期値だけ 4 にし、以後はクエリの値（無ければ undefined）を渡すよう手順 4a で自動修正した。

---

**識別子**: RC-4（GitHub id: 4800039847）

**レビュワー**: Copilot

**指摘箇所**: `base/src/components/manage/event/EventSettingsSummary.vue:14`

**該当コード（レビュー時点の diff）**:

```diff
+import { isOrganizerDeadlineApplied } from '@shokujii/common/utils/eventShopDeadline.js'
+import { getEventEditDetailsPath, getEventEditShopNoticePath } from '@/router/utils'
```

**レビュワーのコメント（原文）**:

[imo] 🟡 修正提案: `@/router/utils` は利用側アプリのモジュールなので、共通コンポーネントから直接 import すると base → user / enterprise の依存逆転を新設します。リンク先または型付き resolver を props にし、両アプリのページから渡してください。

**コメント要約**: RC-1 と同じ指摘（Copilot）<br>`base/src/components/manage/event/EventSettingsSummary.vue:14`<br>RC-1 の修正で解消

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-1 と同じ指摘。RC-1 の修正で解消した。

## 評価セッション（2026-12-05 11:55・review-comments-evaluate auto）

- **評価日時**: 2026-12-05 11:55 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `feat/2529`
- **PR**: [#2542](https://github.com/nijuniinc/bokudeli-event-new/pull/2542)
- **対象**: 2026-12-05T02:34:38Z 以降のコメント
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 4（依頼コメント・Copilot のエラー返信・Codex のレビュー受付「重大な問題なし」・Copilot のレビュー概要「Approval recommended」）
- **重複除外**: なし
- **手順 4a 自動修正**: なし（新規 RC なし）

新規の指摘はなかった。Copilot は前回の RC-1・RC-3 を解決済みと判定した。
