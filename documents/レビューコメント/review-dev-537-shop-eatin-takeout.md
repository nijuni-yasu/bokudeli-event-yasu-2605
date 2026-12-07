# ブランチ dev/537-shop-eatin-takeout レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4822617123 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ, 🐛 実害 | 🔧 微修正 | S | メニューより先にメニューリストが届くと、編集を開いた時点でリストのメニューがすべて外れる<br>partner/src/pages/menu-lists.vue の openMenuList<br>そのまま保存すると元の構成が失われる<br>メニューを読み込むまで一覧を読み込み中にし、編集も開かない |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | 曜日の表示名を `$tm(...) as string[]` で取り出している<br>partner/src/components/ServiceFormatEditCard.vue<br>`as` キャストは規約で禁止。型の保証が外れる<br>既存の `ShopHoursTimeline.vue` と同じ `$t('day_of_week_short[n]')` の形 にする |
| [x] | RC-3 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | 業態一覧の曜日表示でも `$tm(...) as string[]` を使っている<br>partner/src/components/ServiceFormatSection.vue<br>RC-2 と同じく `as` キャストは規約で禁止<br>`$t('day_of_week_short[n]')` の形 で引く |

---

## 評価セッション（2026-12-07 17:26・review-comments-evaluate）

- **評価日時**: 2026-12-07 17:26 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `dev/537-shop-eatin-takeout`
- **PR**: #2579
- **レビュー対象コミット**: `7eef51623`（#2562）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 2（Codex への依頼コメント、Codex Review Summary）
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4822617123 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ, 🐛 実害 | 🔧 微修正 | S | メニューより先にメニューリストが届くと、編集を開いた時点でリストのメニューがすべて外れる<br>partner/src/pages/menu-lists.vue の openMenuList<br>そのまま保存すると元の構成が失われる<br>メニューを読み込むまで一覧を読み込み中にし、編集も開かない |

---

**識別子**: RC-1（GitHub id: 4822617123）

**レビュワー**: Codex

**指摘箇所**: `partner/src/pages/menu-lists.vue:54`

**該当コード（レビュー時点の diff）**:

```diff
+const openNewMenuList = (): void => {
+  isCreating.value = true
+  targetMenuList.value = new BokudeliPartnerMenuList(partnerId, null, {})
+}
+
+/** 編集を開くときに、削除されたメニューをリストから外しておく */
+const openMenuList = (menuList: BokudeliPartnerMenuList): void => {
+  isCreating.value = false
+  targetMenuList.value = new BokudeliPartnerMenuList(partnerId, menuList.menu_list_id, {
+    ...menuList,
+    menu_ids: activeMenusOf(menuList).map((menu) => menu.menu_id),
+  })
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  メニュー取得完了前は既存リストの編集を開始しないでください**

🚨 必須修正: この画面を直接開き、メニューリストの購読結果がメニューの購読結果より先に届いた場合、メニュー取得前でも既存リストをクリックできます。その時点では `menus` が `[]` に置き換えられているため、ここで未取得のメニューをすべて削除済みと扱い、編集対象の `menu_ids` を空にしてしまいます。その後メニューの取得が完了しても編集対象は復元されず、一部を選び直して保存すると元の構成が失われます。`partnerStore.menus != null` になるまで既存リストの編集を無効化するなど、未取得と削除済みを区別してください。

Useful? React with 👍 / 👎.

**コメント要約**: メニューより先にメニューリストの購読結果が届くと、メニュー取得前でもリストをクリックできる。openMenuList は未取得のメニューを削除済みとみなして `menu_ids` を空にする。そのまま一部を選び直して保存すると、元の構成が失われる。メニューを読み込むまで一覧を読み込み中にし、編集も開かないようにする。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 💾 データ, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 「未取得」と「削除済み」を同じ扱いにしており、保存するとメニューリストの中身を失う実害がある（チェックリスト「対象外・未設定と取得失敗を同一表示にしていないか」）。`menuLists` をメニュー読み込みまで null にし、`openMenuList` でもメニュー未取得なら開かないようにした。

---

## 評価セッション（2026-12-07 17:40・shokujii-code-review）

- **評価日時**: 2026-12-07 17:40 JST
- **評価者**: Claude Code（`/shokujii-code-review` セルフレビュー）
- **ブランチ名**: `dev/537-shop-eatin-takeout`
- **PR**: #2579
- **レビュー対象**: #2563（店舗の業態）の未コミット差分
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | 曜日の表示名を `$tm(...) as string[]` で取り出している<br>partner/src/components/ServiceFormatEditCard.vue<br>`as` キャストは規約で禁止。型の保証が外れる<br>既存の `ShopHoursTimeline.vue` と同じ `$t('day_of_week_short[n]')` の形 にする |
| [x] | RC-3 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | 業態一覧の曜日表示でも `$tm(...) as string[]` を使っている<br>partner/src/components/ServiceFormatSection.vue<br>RC-2 と同じく `as` キャストは規約で禁止<br>`$t('day_of_week_short[n]')` の形 で引く |

---

**識別子**: RC-2（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `partner/src/components/ServiceFormatEditCard.vue:22`

**該当コード（レビュー時点の diff）**:

```diff
+const { t: $t, tm: $tm } = useI18n()
+const dayOfWeekShort = $tm('day_of_week_short') as string[]
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: 曜日の表示名を `$tm('day_of_week_short') as string[]` で取り出している。`as` キャストは規約で禁止 → 既存の `user/src/components/shop/ShopHoursTimeline.vue` と同じく `$t('day_of_week_short[n]')` の形 で引き、曜日は定数 `[0..6]` で回す。

**コメント要約**: 曜日の表示名を `$tm(...) as string[]` で取り出している。`as` キャストは規約で禁止されており、型の保証が外れる。既存の `ShopHoursTimeline.vue` と同じく `$t` で 1 つずつ引く。曜日は 0〜6 の定数で回す。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🧹 品質

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: チェックリスト「`as` によるキャストを使用していないか」に該当。修正方針が一意で工数 S のため自動修正した。

---

**識別子**: RC-3（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `partner/src/components/ServiceFormatSection.vue:25`

**該当コード（レビュー時点の diff）**:

```diff
+const { t: $t, tm: $tm } = useI18n()
+const dayOfWeekShort = $tm('day_of_week_short') as string[]
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: 業態一覧の曜日表示でも `$tm('day_of_week_short') as string[]` を使っている → RC-2 と同じく `$t('day_of_week_short[n]')` の形 で引く。

**コメント要約**: 業態一覧の曜日表示でも `$tm(...) as string[]` を使っている。RC-2 と同じく `as` キャストは規約で禁止。`$t` で曜日ごとに引けばキャストは要らない。一覧と編集で書き方もそろう。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🧹 品質

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-2 と同じ理由で自動修正した。
