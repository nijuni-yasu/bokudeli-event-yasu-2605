# ブランチ dev/537-shop-eatin-takeout レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 4822617123 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ, 🐛 実害 | 🔧 微修正 | S | メニューより先にメニューリストが届くと、編集を開いた時点でリストのメニューがすべて外れる<br>partner/src/pages/menu-lists.vue の openMenuList<br>そのまま保存すると元の構成が失われる<br>メニューを読み込むまで一覧を読み込み中にし、編集も開かない |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | 曜日の表示名を `$tm(...) as string[]` で取り出している<br>partner/src/components/ServiceFormatEditCard.vue<br>`as` キャストは規約で禁止。型の保証が外れる<br>既存の `ShopHoursTimeline.vue` と同じ `$t('day_of_week_short[n]')` の形 にする |
| [x] | RC-3 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | 業態一覧の曜日表示でも `$tm(...) as string[]` を使っている<br>partner/src/components/ServiceFormatSection.vue<br>RC-2 と同じく `as` キャストは規約で禁止<br>`$t('day_of_week_short[n]')` の形 で引く |
| [x] | RC-4 | 4822788059 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ, 🐛 実害 | 🔧 微修正 | S | 業態がメニューリストより先に届くと、編集を開いた時点でリストがすべて選択から外れる<br>partner/src/components/ServiceFormatSection.vue の openEdit<br>一部だけ選び直して保存すると元の関連付けが失われる<br>メニューリストを読み込むまで一覧を読み込み中にし、編集も開かない |
| [ ] | RC-5 | 4822788071 | 🟡 修正提案 | 未着手 | 📌 スコープ内 | 💾 データ, ❓ 仕様確認 | 📋 仕様追加 | M | メニューリストの使用中確認と削除が原子的でない<br>partner/src/pages/menu-lists.vue の onDeleteMenuList<br>別タブで業態を保存した直後に削除すると、業態に存在しないリストの参照が残る<br>削除を Callable にして業態の参照確認と同じ transaction で行う案。仕様 03 §5.5（クライアント直書き）の変更になる |
| [x] | RC-6 | 4822788076 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ, 🐛 実害 | 🔧 微修正 | S | 業態を参照するイベントを、店舗で絞る前にスキーマ変換している<br>functions/default/src/stores/event.ts の getUnfinishedEventsUsingServiceFormat<br>他店舗の不正なイベント 1 件で、業態の保存・削除がすべて失敗する<br>partner・店舗をクエリ条件に加え、変換できないイベントは警告ログを残して読み飛ばす |
| [x] | RC-7 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | メニューリストの既定タブを `tabs[0]!` の非 null アサーションで取り出している<br>base/src/components/EventEdit.vue の menuListTabs の watch<br>型の保証を外す書き方で、配列が空のときの扱いが読み取りにくい<br>先頭を変数に取り出して `null` 比較で分岐する |
| [ ] | RC-8 | なし | 🟡 修正提案 | 未着手 | 📌 スコープ内 | ❓ 仕様確認 | 📋 仕様追加 | M | イートインで郵便番号を店舗の値に上書きできない<br>base/src/components/EventEdit.vue の applyEatinShopAddress<br>店舗は郵便番号を持たないため、住所 1・住所 2 だけを店舗の住所にし、郵便番号は主催者の入力のまま残る<br>仕様 15 §4.5 は郵便番号も上書きして固定とある。店舗に郵便番号を持たせるか、仕様を住所だけに直すかの判断が要る |
| [x] | RC-9 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | テイクアウトのイベントをコピーすると、受取時刻を引き継がず開始時刻で業態の時間帯を判定していた<br>functions/default/src/eventCopy.ts の resolveCopyServiceFormat（CopyEventDialog も同じ判定）<br>受付 11:00〜13:00・開始 13:30 のように開始が時間帯の外のイベントは、コピーのたびに業態が外れる<br>開始時刻からの受取時刻のずれを引き継ぎ、受取時刻で判定・期限計算する |
| [x] | RC-10 | 4823656628 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ, 🐛 実害 | 🔧 微修正 | S | 申請後のイートインイベントでステップ 1 を開くと、郵便番号からの自動入力が住所 1 を上書きする<br>base/src/components/eventcreate/EventBasicInfoCard.vue の郵便番号の watch（immediate）<br>店舗の住所 2 と郵便番号の地域の住所 1 が混ざり、保存すると参加者に誤った開催場所が出る<br>申請後は郵便番号を変えられないので、自動入力を下書きのときだけにする |
| [x] | RC-11 | 4823656651 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | Stripe の事前決済では業態の 1 注文の最大個数を検査していない<br>functions/default/src/stripe.ts の createStripeCheckoutSession（2 つのトランザクション）<br>カート追加後に店舗が上限を下げると、カード決済では上限を超えた注文を確定できる<br>確定と同じ検査を共通関数にし、決済開始のトランザクションでも呼ぶ |
| [x] | RC-12 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 業態が削除されたイベントを店舗の予約詳細で開くと、日時の欄が読み込み中のまま止まる<br>partner/src/pages/order/[eventId].vue の serviceFormatType<br>業態は開催後なら削除できるため、過去のイベントで起こる<br>業態を読み終えて見つからなければ、メールと同じくデリバリーの文言にする |
| [ ] | RC-13 | なし | 🟡 修正提案 | 未着手 | 📌 スコープ内 | ❓ 仕様確認 | 📋 仕様追加 | S | 店舗の予約詳細の承認メッセージの例文が「お届けいたします」のまま<br>partner/src/locales/messages/ja.ts の order_detail.accept_order_sample<br>テイクアウト・イートインでは合わない。仕様 15 §5.2 は日時とメモの見出しだけを定めている<br>業態ごとの例文を決めてから直す |
| [x] | RC-14 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 💾 データ | 🔧 微修正 | S | メニューの新規作成を初めて開くと「入れるメニューリスト」の初期チェックが空になる<br>partner/src/pages/menu.vue の openDialog<br>業態・メニューリストの購読は参照時に始まるため、開いた時点では未読込。チェックなしで保存するとデリバリーにメニューが出ない<br>画面を開いた時点から初期値を computed で読み、読み込み前に開いたら読み終えたところでチェックを入れる。読み込み中の保存は止める |
| [x] | RC-15 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | 曜日の表示名を `$tm('day_of_week') as Record<number, string>` で取り出している<br>partner/src/components/WeeklyHoursEditor.vue<br>shop.vue から移した形だが、新しいファイルで `as` キャストが残る<br>運営画面と同じく `Array.isArray` で確かめて文字列の配列にする |
| [x] | RC-16 | 4827357643 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ, 🐛 実害 | 🔧 微修正 | S | メニューリストの削除で、未終了イベントからの参照を確かめていない<br>partner/src/pages/menu-lists.vue の onDeleteMenuList<br>申請後に業態のリストを変えると、イベントが使うリストを消せてしまい、承認時のスナップショットがメニュー 0 件になる<br>仕様 03 §5.5 のとおり、未終了イベント（削除・中止以外で終了前）が使うリストも削除しない |
| [x] | RC-17 | 4827357667 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | コピーでイートインのリストを引き継げなかった下書きで、別のリストが自動で選ばれる<br>base/src/components/EventEdit.vue の menuListTabs の watch<br>店舗の選択が残ったまま、主催者が選び直さずに違うメニュー構成で申請できる<br>仕様 15 §4.9 のとおり、カードを選んだ直後とコピーの下書きを区別し、後者は店舗の選択を外す |
| [x] | RC-18 | 4827357685 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 店舗のイベント作成で、業態を読み込む前に開始日時を決めると注文期限が開始日時のままになる<br>partner/src/pages/events/create.vue の開始日時の watch<br>業態の購読は deliveryFormat を参照したときに始まり、読み込み後に出し直さない<br>業態を読み終えたら注文期限を出し直す |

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

---

## 評価セッション（2026-12-07 17:50・review-comments-evaluate）

- **評価日時**: 2026-12-07 17:50 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `dev/537-shop-eatin-takeout`
- **PR**: #2579
- **レビュー対象コミット**: `7d2e7126d`（#2563）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 2（Codex への依頼コメント、Codex Review Summary）
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-4 | 4822788059 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ, 🐛 実害 | 🔧 微修正 | S | 業態がメニューリストより先に届くと、編集を開いた時点でリストがすべて選択から外れる<br>partner/src/components/ServiceFormatSection.vue の openEdit<br>一部だけ選び直して保存すると元の関連付けが失われる<br>メニューリストを読み込むまで一覧を読み込み中にし、編集も開かない |
| [ ] | RC-5 | 4822788071 | 🟡 修正提案 | 未着手 | 📌 スコープ内 | 💾 データ, ❓ 仕様確認 | 📋 仕様追加 | M | メニューリストの使用中確認と削除が原子的でない<br>partner/src/pages/menu-lists.vue の onDeleteMenuList<br>別タブで業態を保存した直後に削除すると、業態に存在しないリストの参照が残る<br>削除を Callable にして業態の参照確認と同じ transaction で行う案。仕様 03 §5.5（クライアント直書き）の変更になる |
| [x] | RC-6 | 4822788076 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🔒 セキュリティ, 🐛 実害 | 🔧 微修正 | S | 業態を参照するイベントを、店舗で絞る前にスキーマ変換している<br>functions/default/src/stores/event.ts の getUnfinishedEventsUsingServiceFormat<br>他店舗の不正なイベント 1 件で、業態の保存・削除がすべて失敗する<br>partner・店舗をクエリ条件に加え、変換できないイベントは警告ログを残して読み飛ばす |

---

**識別子**: RC-4（GitHub id: 4822788059）

**レビュワー**: Codex

**指摘箇所**: `partner/src/components/ServiceFormatSection.vue:81`

**該当コード（レビュー時点の diff）**:

```diff
+const menuLists = computed(() => partnerStore.menuLists ?? [])
+const menuListNameById = computed(
+  () => new Map(menuLists.value.map((menuList) => [menuList.menu_list_id, menuList.menu_list_name])),
+)
...
+/** 編集を開くときに、削除されたメニューリストを選択から外しておく */
+const openEdit = (format: PartnerServiceFormat): void => {
+  const form = toServiceFormatForm(format)
+  form.menu_list_ids = form.menu_list_ids.filter((id) => menuListNameById.value.has(id))
+  target.value = { serviceFormatId: format.id, create: false, form }
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  メニューリストの取得完了まで業態の編集を開始しないでください**

🚨 必須修正: 店舗画面を直接開き、業態の購読結果がメニューリストより先に届いた場合、既存業態をクリックすると、未取得のリストがすべて削除済みとして選択から外れます。`menuLists` は取得前の `null` を `[]` に置き換えており、後から取得が完了しても編集フォームの `menu_list_ids` は復元されません。未終了イベントに使われていない業態では、一部のリストだけ選び直して保存すると元の関連付けが失われます。`partnerStore.menuLists != null` になるまで既存業態の編集を無効化するなど、未取得と削除済みを区別してください。

Useful? React with 👍 / 👎.

**コメント要約**: 業態の購読がメニューリストより先に届くと、リスト取得前でも業態の編集を開ける。openEdit は未取得のリストを削除済みとみなして選択から外す。一部だけ選び直して保存すると、元の関連付けが失われる。メニューリストを読み込むまで一覧を読み込み中にし、編集も開かないようにする。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 💾 データ, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-1 と同じ「未取得」と「削除済み」の取り違えで、保存すると業態とメニューリストの関連付けを失う。`formats` をメニューリスト読み込みまで null にし、`openEdit` でもリスト未取得なら開かないようにした。

---

**識別子**: RC-5（GitHub id: 4822788071）

**レビュワー**: Codex

**指摘箇所**: `partner/src/pages/menu-lists.vue:124`

**該当コード（レビュー時点の diff）**:

```diff
+  const usingFormatNames = formatNamesByMenuList.value.get(menuList.menu_list_id) ?? []
+  if (usingFormatNames.length > 0) {
+    notification.show($t('menu_lists.delete_error_in_use', [usingFormatNames.join('」「')]), 'error')
+    return
+  }
+  if (!window.confirm($t('menu_lists.delete_confirm', [menuList.menu_list_name]))) {
+    return
+  }
+  try {
+    await partnerStore.deleteMenuList(menuList.menu_list_id)
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  メニューリストの参照確認と削除を原子的に実行してください**

🚨 必須修正: 複数タブで操作し、この画面で削除確認を開いている間に別タブで同じリストを使う業態を保存すると、確認後の削除が成功し、業態に存在しないリストへの参照が残ります。使用中判定は確認ダイアログより前の購読データだけで行われ、`deleteMenuList` は単純な `deleteDoc`、Rules も本人の削除を無条件に許可しています。`upsertServiceFormatHandler` の存在確認トランザクションも、業態保存後の削除までは防げません。削除を Callable に移し、業態からの参照確認と削除を同じトランザクションで行うなど、業態の保存と競合しても使用中リストを削除できないようにしてください。

Useful? React with 👍 / 👎.

**コメント要約**: メニューリストの使用中確認は購読データだけで行い、削除は単純な deleteDoc で、Rules も本人の削除を許している。別タブで同じリストを使う業態を保存した直後に削除すると、業態に存在しないリストの参照が残る。Codex の案は、削除を Callable に移して業態の参照確認と同じ transaction で行うこと。仕様 03 §5.5 の「メニューリストはクライアントから直接書く」を変えることになる。

**評価**: 🟡 修正提案

**ステータス**: 未着手

**PRスコープ**: 📌 スコープ内

**ラベル**: 💾 データ, ❓ 仕様確認

**変更種別**: 📋 仕様追加

**想定工数**: M

**判断理由**: 同じ店舗アカウントが 2 つのタブで同時に操作したときだけ起きる競合で、起きた場合も業態の一覧で「削除されたメニューリスト」と警告され、編集を開くと外れる（承認トリガーも欠落 ID を読み飛ばす仕様）。一方で、確実に防ぐには削除の Callable 化と Rules の delete 禁止が要り、仕様 03 §5.5 の書き込み方針を変える。仕様判断が必要なため自動修正の対象外とし、人の判断を待つ。

---

**識別子**: RC-6（GitHub id: 4822788076）

**レビュワー**: Codex

**指摘箇所**: `functions/default/src/stores/event.ts:649`

**該当コード（レビュー時点の diff）**:

```diff
+  const eventsQuery = getFirestore()
+    .collectionGroup('events')
+    .where('service_format_id', '==', serviceFormatId)
+    .withConverter(new ShokujiiEventConverter())
+  const snapshot = await (transaction === undefined ? eventsQuery.get() : transaction.get(eventsQuery))
+  return snapshot.docs
+    .map((doc) => doc.data())
+    .filter(
+      (event) =>
+        event.partner_id === partnerId &&
+        event.shop_id === shopId &&
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  イベントをスキーマ変換する前に対象店舗へ絞り込んでください**

🚨 必須修正: 別店舗のイベントに同じ `service_format_id` と不正な値（例: `event_max_people: 0`）が保存されると、対象店舗とは無関係でも `doc.data()` 内の `EventAppSchema.parse` が例外を投げ、業態の更新・削除が両方とも失敗します。`firestore.rules` のコミュニティ管理者向け作成権限は、これらのフィールドを制約していないため、この入力は直接書き込みで作成可能です。現在の店舗チェックは全件の変換後なので防御になりません。`partner_id` と `shop_id` をクエリ条件に加えるなど、対象外イベントがスキーマ変換に到達しないようにしてください。

Useful? React with 👍 / 👎.

**コメント要約**: 業態を参照するイベントを、partner・店舗で絞る前に全件スキーマ変換している。コミュニティ管理者は同じ service_format_id を持つ不正なイベントを直接書ける。その 1 件で変換が例外を投げ、無関係な店舗の業態の保存・削除がすべて失敗する。partner・店舗をクエリ条件に加え、対象外のイベントを変換しないようにする。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🔒 セキュリティ, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 他者が書けるデータ 1 件で店舗の操作を止められる。クエリに `partner_id` / `shop_id` を加え（`firestore.indexes.json` に collectionGroup の複合インデックスを追加し、不要になった単一フィールドの上書きは削除）、同じ店舗の不正なイベントも変換できなければ警告ログを残して読み飛ばすようにした（不正なイベントは業態を使えないため）。エミュレータテストに不正なイベントのケースを追加した。

## 評価セッション（2026-12-07 19:05・shokujii-code-review）

- **評価日時**: 2026-12-07 19:05 JST
- **評価者**: Claude Code（`/shokujii-code-review` セルフレビュー）
- **ブランチ名**: `dev/537-shop-eatin-takeout`
- **PR**: #2579
- **レビュー対象**: #2564（イベント作成で業態とメニューリストを選ぶ）の未コミット差分
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-7 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | メニューリストの既定タブを `tabs[0]!` の非 null アサーションで取り出している<br>base/src/components/EventEdit.vue の menuListTabs の watch<br>型の保証を外す書き方で、配列が空のときの扱いが読み取りにくい<br>先頭を変数に取り出して `null` 比較で分岐する |
| [ ] | RC-8 | なし | 🟡 修正提案 | 未着手 | 📌 スコープ内 | ❓ 仕様確認 | 📋 仕様追加 | M | イートインで郵便番号を店舗の値に上書きできない<br>base/src/components/EventEdit.vue の applyEatinShopAddress<br>店舗は郵便番号を持たないため、住所 1・住所 2 だけを店舗の住所にし、郵便番号は主催者の入力のまま残る<br>仕様 15 §4.5 は郵便番号も上書きして固定とある。店舗に郵便番号を持たせるか、仕様を住所だけに直すかの判断が要る |
| [x] | RC-9 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | テイクアウトのイベントをコピーすると、受取時刻を引き継がず開始時刻で業態の時間帯を判定していた<br>functions/default/src/eventCopy.ts の resolveCopyServiceFormat（CopyEventDialog も同じ判定）<br>受付 11:00〜13:00・開始 13:30 のように開始が時間帯の外のイベントは、コピーのたびに業態が外れる<br>開始時刻からの受取時刻のずれを引き継ぎ、受取時刻で判定・期限計算する |

---

**識別子**: RC-7（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/components/EventEdit.vue:516`

**該当コード（レビュー時点の diff）**:

```diff
+  if (!tabs.some((list) => list.menu_list_id === e.menu_list_id)) {
+    e.menu_list_id = tabs[0]!.menu_list_id
+  }
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: 既定のメニューリストを `tabs[0]!` で取り出している → 先頭を変数に取り出し、`null` 比較で空配列を弾いてから使う。

**コメント要約**: メニューリストの既定タブを `tabs[0]!` の非 null アサーションで取り出している。型の保証を外す書き方で、空配列のときの扱いが読み取りにくい。先頭を変数に取り出し、`null` 比較で分岐する。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🧹 品質

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: `as` キャストと同じく型の保証を外す書き方のため。修正方針が一意で工数 S のため自動修正した。

---

**識別子**: RC-8（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/components/EventEdit.vue:712`

**該当コード（レビュー時点の diff）**:

```diff
+/** イートインの会場住所は店舗の住所（15 §4.5） */
+const applyEatinShopAddress = (e: BokudeliEvent, shop: BokudeliPartnerShop): void => {
+  const base = shop.shop_address_base ?? ''
+  const detail = shop.shop_address_detail ?? ''
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [📋仕様追加/M]: 仕様 15 §4.5 はイートインで「郵便番号・住所 1 を店舗の住所で上書きし、編集不可」とするが、`PartnerShop` は郵便番号を持たない。実装は住所 1・住所 2 だけを店舗の住所にし、郵便番号は主催者の入力のまま残している → 店舗に郵便番号を持たせるか、仕様を「住所だけ上書き」に直すかを決める。

**コメント要約**: イートインで郵便番号を店舗の値に上書きできない。店舗は郵便番号を持たないため、住所 1・住所 2 だけを店舗の住所にし、郵便番号は主催者の入力のまま残る。仕様 15 §4.5 は郵便番号も上書きして固定とある。店舗に郵便番号を持たせるか、仕様を直すかの判断が要る。

**評価**: 🟡 修正提案

**ステータス**: 未着手

**PRスコープ**: 📌 スコープ内

**ラベル**: ❓ 仕様確認

**変更種別**: 📋 仕様追加

**想定工数**: M

**判断理由**: 仕様とデータ構造の食い違いで、方針が一意に決まらないため自動修正しない。郵便番号は店舗カードの距離計算と配達範囲（デリバリーのみ）に使うだけで、イートインの判定には使わない。参加者に見せる会場住所は店舗の住所になる。

---

**識別子**: RC-9（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `functions/default/src/eventCopy.ts:89`

**該当コード（レビュー時点の diff）**:

```diff
+  if (!canCarryOverServiceFormat(format, menuListId, menuList != null, startTime) || format == null) {
```

**レビュワーのコメント（原文）**:

🚨 **必須修正** [🔧微修正/S]: コピーは受取時刻を引き継がないため、テイクアウトも開始時刻で業態の時間帯を判定している。仕様 15 §4.9 は「テイクアウトは受取時刻」で判定する → 開始時刻からの受取時刻のずれを引き継ぎ、受取時刻で判定・期限計算する。コピー画面（CopyEventDialog）の候補日も同じ判定にそろえる。

**コメント要約**: テイクアウトのイベントをコピーすると、受取時刻を引き継がず開始時刻で業態の時間帯を判定していた。開始が時間帯の外のイベント（受付 11:00〜13:00・開始 13:30 など）は、コピーのたびに業態が外れる。開始時刻からの受取時刻のずれを引き継ぎ、受取時刻で判定・期限計算する。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 仕様 15 §4.9 の判定基準と食い違い、正しく作ったテイクアウトのイベントがコピーで店舗の選択を失う。common に `getCopiedServiceFormatEventTimes` を追加し、Functions とコピー画面の両方で使うようにした。

---

## 評価セッション（2026-12-07 19:20・review-comments-evaluate）

- **評価日時**: 2026-12-07 19:20 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto モード）
- **ブランチ名**: `dev/537-shop-eatin-takeout`
- **PR**: #2579
- **レビュー対象コミット**: `b0714c9b7`（#2564）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 2（Codex への依頼コメント、Codex Review Summary）
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-10 | 4823656628 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ, 🐛 実害 | 🔧 微修正 | S | 申請後のイートインイベントでステップ 1 を開くと、郵便番号からの自動入力が住所 1 を上書きする<br>base/src/components/eventcreate/EventBasicInfoCard.vue の郵便番号の watch（immediate）<br>店舗の住所 2 と郵便番号の地域の住所 1 が混ざり、保存すると参加者に誤った開催場所が出る<br>申請後は郵便番号を変えられないので、自動入力を下書きのときだけにする |
| [x] | RC-11 | 4823656651 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | Stripe の事前決済では業態の 1 注文の最大個数を検査していない<br>functions/default/src/stripe.ts の createStripeCheckoutSession（2 つのトランザクション）<br>カート追加後に店舗が上限を下げると、カード決済では上限を超えた注文を確定できる<br>確定と同じ検査を共通関数にし、決済開始のトランザクションでも呼ぶ |

---

**識別子**: RC-10（GitHub id: 4823656628）

**レビュワー**: Codex

**指摘箇所**: `base/src/components/EventEdit.vue:736`

**該当コード（レビュー時点の diff）**:

```diff
+/** 下書きのイートインで、郵便番号からの住所の自動入力などで住所が店舗と食い違ったら店舗の住所に戻す */
+watch(
+  () => ({
+    isEatin: selectedFormat.value?.service_format === 'eatin',
+    shop: resolvedShopFromMaster.value,
+    base: event.value?.event_address_base,
+    detail: event.value?.event_address_detail,
+  }),
+  ({ isEatin, shop }) => {
+    const e = event.value
+    if (e == null || e.event_status.value !== 'in_draft' || !isEatin || shop == null) {
+      return
+    }
+    applyEatinShopAddress(e, shop)
+  },
+)
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  申請後のイートイン住所を郵便番号の自動補完から保護してください**

🚨 必須修正: 開催地として入力した郵便番号と店舗の所在地が異なるイートインイベントで、予約申請後に編集画面のステップ1を開くと、`EventBasicInfoCard.vue` の即時実行される郵便番号の watch が `event_address_base` を元の開催地の住所に上書きします。店舗選択時には郵便番号を変更しておらず、こちらの住所復元も下書き以外では実行されないため、店舗の住所2と別地域の住所1が混在し、そのまま保存すると参加者に誤った開催場所が表示されます。イートインでは申請後も郵便番号による自動補完を抑止するなど、保存済みの店舗住所を維持してください。

Useful? React with 👍 / 👎.

**コメント要約**: 申請後のイートインイベントでステップ 1 を開くと、`EventBasicInfoCard.vue` の郵便番号の watch（immediate）が住所 1 を郵便番号の地域の住所で上書きする。店舗の住所に戻す watch は下書きのときだけ動くため、店舗の住所 2 と別地域の住所 1 が混ざる。そのまま保存すると参加者に誤った開催場所が出る。申請後は郵便番号を変えられないので、自動入力を下書きのときだけにする。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 💾 データ, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 保存で開催場所が壊れる実害がある。申請後は郵便番号が読み取り専用で、住所は保存済みの値が正しいため、`EventBasicInfoCard.vue` の自動入力を下書きのときだけにした。下書きのイートインは従来どおり EventEdit の watch が店舗の住所に戻す。partner の作成画面も申請後は郵便番号を変えられないため、同じ扱いで問題ない。

---

**識別子**: RC-11（GitHub id: 4823656651）

**レビュワー**: Codex

**指摘箇所**: `functions/default/src/memberOrders.ts:412`

**該当コード（レビュー時点の diff）**:

```diff
+    assertWithinMaxQuantityPerOrder(
+      await getEventMaxQuantityPerOrder(eventData, transaction),
+      orders.filter((order) => isPartnerSuppliedItem(order.item_type)).length,
+    )
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  Stripe 決済経路でも業態の最大注文個数を検査してください**

🚨 必須修正: 商品をカートに入れた後で店舗が業態の `max_quantity_per_order` を引き下げると、クレジットカード決済では新しい上限を超えた注文を確定できます。`base/src/components/pages/cart.vue` の `startOrderProcess` は、有料の事前決済ではこの `confirmOrderHandler` を呼ばず、`createStripeCheckoutSession` に分岐しますが、`functions/default/src/stripe.ts` の両方の決済準備トランザクションと `stripeWebhook.ts` の注文確定処理には業態の個数検査がありません。使用中の業態でも最大個数の変更は許可されているため、カート追加時の検査だけでは防げません。Stripe の決済開始前にも同じ上限検査を適用してください。

Useful? React with 👍 / 👎.

**コメント要約**: 有料の事前決済は `confirmOrderHandler` を通らず `createStripeCheckoutSession` に進むが、そこには業態の最大個数の検査がない。カート追加後に店舗が上限を下げると、カード決済では上限を超えた注文を確定できる。使用中の業態でも上限は変えられるため、カート追加時の検査だけでは防げない。決済開始前にも同じ検査をする。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 決済経路によって上限の検査が抜けている。`serviceFormatOrderLimit.ts` に `assertOrdersWithinServiceFormatMaxQuantity` を追加し、確定（`memberOrders.ts`）と `stripe.ts` の 2 つの決済準備トランザクションから、売り切れ・メニュー上限の検査と同じ位置（書き込みの前）で呼ぶようにした。Webhook は売り切れ・メニュー上限も決済開始時に検査する作りのため、そこにはそろえない。

---

## 評価セッション（2026-12-07 19:45・shokujii-code-review）

- **評価日時**: 2026-12-07 19:45 JST
- **評価者**: Claude Code（`/shokujii-code-review` セルフレビュー）
- **ブランチ名**: `dev/537-shop-eatin-takeout`
- **PR**: #2579
- **レビュー対象**: #2565（参加者向け表示・店舗の予約詳細・メールの出し分け）の未コミット差分
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-12 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 業態が削除されたイベントを店舗の予約詳細で開くと、日時の欄が読み込み中のまま止まる<br>partner/src/pages/order/[eventId].vue の serviceFormatType<br>業態は開催後なら削除できるため、過去のイベントで起こる<br>業態を読み終えて見つからなければ、メールと同じくデリバリーの文言にする |
| [ ] | RC-13 | なし | 🟡 修正提案 | 未着手 | 📌 スコープ内 | ❓ 仕様確認 | 📋 仕様追加 | S | 店舗の予約詳細の承認メッセージの例文が「お届けいたします」のまま<br>partner/src/locales/messages/ja.ts の order_detail.accept_order_sample<br>テイクアウト・イートインでは合わない。仕様 15 §5.2 は日時とメモの見出しだけを定めている<br>業態ごとの例文を決めてから直す |

---

**識別子**: RC-12（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `partner/src/pages/order/[eventId].vue:64`

**該当コード（レビュー時点の diff）**:

```diff
+const serviceFormatType = computed(() =>
+  eventStore.event == null ? null : resolveEventServiceFormatType(eventStore.event, partnerStore.serviceFormatsByShop),
+)
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: `resolveEventServiceFormatType` は読み込み中と業態が見つからないときの両方で null を返す。業態は開催後のイベントしか使っていなければ削除できるため、過去のイベントを開くと日時の欄が読み込み中のまま止まる → 業態を読み終えて見つからなければ、メールと同じくデリバリーの文言にする。

**コメント要約**: 業態が削除されたイベントを店舗の予約詳細で開くと、日時の欄が読み込み中のまま止まる。`resolveEventServiceFormatType` が読み込み中と見つからないときを区別しないため。業態は開催後なら削除できるので、過去のイベントで起こる。業態を読み終えて見つからなければ、メールと同じくデリバリーの文言にする。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 「読み込み中」と「見つからない」を同じ表示にしている（チェックリスト「対象外・未設定と取得失敗を同一表示にしていないか」）。`partnerStore.serviceFormatsByShop` が null でない（すべて読み終えた）ときはデリバリーに倒すようにした。参加者向けの表示は、見つからないときは店舗名だけを出す。

---

**識別子**: RC-13（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `partner/src/locales/messages/ja.ts:314`

**該当コード（レビュー時点の diff）**:

```diff
     organizer_memo: '【配送メモ】 {0}',
+    organizer_memo_takeout: '【受け取りについて】 {0}',
+    organizer_memo_eatin: '【お店への相談事項】 {0}',
     accept_or_decline: '予約を承認しますか？',
     accept_order: '予約内容を承認する',
     decline_order: '予約内容の変更を依頼する',
     send_email_message: 'お店から主催者へのメッセージ',
     accept_order_sample: 'ご予約ありがとうございます。ご指定のお時間にお届けいたしますので、よろしくお願いします。',
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [📋仕様追加/S]: 承認時のメッセージの例文が「ご指定のお時間にお届けいたします」のままで、テイクアウト・イートインでは合わない。仕様 15 §5.2 は日時とメモの見出しだけを定めている → 業態ごとの例文を決めてから直す。

**コメント要約**: 店舗の予約詳細で承認するときのメッセージの例文が「お届けいたします」のまま。テイクアウト・イートインでは合わない。仕様 15 §5.2 は日時とメモの見出しだけを定めていて、例文は決まっていない。業態ごとの例文を決めてから直す。

**評価**: 🟡 修正提案

**ステータス**: 未着手

**PRスコープ**: 📌 スコープ内

**ラベル**: ❓ 仕様確認

**変更種別**: 📋 仕様追加

**想定工数**: S

**判断理由**: 店舗に見せる文面で、仕様に例文が無いため自動修正しない。例文は店舗が書き換えて送るもので、誤った案内が参加者に届くわけではない。

---

## 評価セッション（2026-12-08 00:10・shokujii-code-review）

- **評価日時**: 2026-12-08 00:10 JST
- **評価者**: Claude Code（`/shokujii-code-review` セルフレビュー）
- **ブランチ名**: `dev/537-shop-eatin-takeout`
- **PR**: #2579
- **レビュー対象**: 仕様の作り直し（f62a4d4ce）以降の #2563 / #2564 / #2565 / #2562 の 8 コミット（d8d59c151..afb6a6363）
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-14 | なし | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 💾 データ | 🔧 微修正 | S | メニューの新規作成を初めて開くと「入れるメニューリスト」の初期チェックが空になる<br>partner/src/pages/menu.vue の openDialog<br>業態・メニューリストの購読は参照時に始まるため、開いた時点では未読込。チェックなしで保存するとデリバリーにメニューが出ない<br>画面を開いた時点から初期値を computed で読み、読み込み前に開いたら読み終えたところでチェックを入れる。読み込み中の保存は止める |
| [x] | RC-15 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🧹 品質 | 🔧 微修正 | S | 曜日の表示名を `$tm('day_of_week') as Record<number, string>` で取り出している<br>partner/src/components/WeeklyHoursEditor.vue<br>shop.vue から移した形だが、新しいファイルで `as` キャストが残る<br>運営画面と同じく `Array.isArray` で確かめて文字列の配列にする |

---

**識別子**: RC-14（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `partner/src/pages/menu.vue:73`

**該当コード（レビュー時点の diff）**:

```diff
 const openDialog = (menu: BokudeliPartnerMenu) => {
   targetMenu.value = Object.assign(Object.create(Object.getPrototypeOf(menu)), menu)
+  const formatsByShop = partnerStore.serviceFormatsByShop
+  newMenuListIds.value =
+    isNewMenu(menu) && formatsByShop != null
+      ? getDefaultNewMenuListIds(
+          formatsByShop,
+          menuLists.value.map((menuList) => menuList.menu_list_id),
+        )
+      : []
 }
```

**レビュワーのコメント（原文）**:

🚨 **必須修正** [🔧微修正/S]: `partnerStore.serviceFormatsByShop` と `menuLists` は参照したときに購読を始める computed で、メニュー画面ではダイアログを開くまで誰も参照しない。初めて新規作成を開いた時点では必ず null（または空）になり、初期チェックが入らない。そのまま保存すると新しいメニューがデリバリーのリストに入らず、03 §4.2.2「これまでどおりデリバリーに出る」を満たさない → 画面を開いた時点から初期値を computed で参照し、読み込み前に開いたときは読み終えたところでチェックを入れる。読み込み中の保存は止める。

**コメント要約**: メニューの新規作成を初めて開くと、「入れるメニューリスト」の初期チェックが空になる。業態とメニューリストの購読は参照したときに始まるため、開いた時点では読み込まれていない。チェックなしで保存すると、新しいメニューがデリバリーに出ない。画面を開いた時点から初期値を読み、読み込み前に開いたら読み終えたところでチェックを入れる。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害, 💾 データ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 仕様 03 §4.2.2 の初期値が実際には入らない。`defaultNewMenuListIds`（業態・メニューリストを読み終えるまで null）を `watch(..., { immediate: true })` で画面表示時から参照して購読を始め、新規作成を開いたときに未読込なら `newMenuListIds` を null にしてスピナーを出し、読み終えたところで初期チェックを入れる。null のまま保存したときは「読み込み中」の通知を出して保存しない。

---

**識別子**: RC-15（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `partner/src/components/WeeklyHoursEditor.vue:12`

**該当コード（レビュー時点の diff）**:

```diff
+const dayOfWeek = $tm('day_of_week') as Record<number, string>
```

**レビュワーのコメント（原文）**:

🟡 **修正提案** [🔧微修正/S]: 店舗設定（shop.vue）から移した曜日の取り出しで、`as` キャストが新しいファイルに残っている → 運営画面（support の店舗一覧）と同じく `Array.isArray` で確かめて文字列の配列にする。

**コメント要約**: 曜日の表示名を `$tm('day_of_week') as Record<number, string>` で取り出している。shop.vue から移した形だが、新しいファイルに `as` キャストが残る。規約で `as` は禁止。運営画面と同じく `Array.isArray` で確かめて文字列の配列にする。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🧹 品質

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: チェックリスト「`as` によるキャストを使用していないか」。表示は同じで、型ガードで置き換えられる。

## 評価セッション（2026-12-08 00:25・review-comments-evaluate）

- **評価日時**: 2026-12-08 00:25 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto）
- **ブランチ名**: `dev/537-shop-eatin-takeout`
- **PR**: #2579
- **レビュー対象**: Codex レビュー（Reviewed commit `9c2b48d5ba`、依頼 2026-12-07T15:07:38Z 以降）
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 1（Codex の受付コメント）

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-16 | 4827357643 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 💾 データ, 🐛 実害 | 🔧 微修正 | S | メニューリストの削除で、未終了イベントからの参照を確かめていない<br>partner/src/pages/menu-lists.vue の onDeleteMenuList<br>申請後に業態のリストを変えると、イベントが使うリストを消せてしまい、承認時のスナップショットがメニュー 0 件になる<br>仕様 03 §5.5 のとおり、未終了イベント（削除・中止以外で終了前）が使うリストも削除しない |
| [x] | RC-17 | 4827357667 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | コピーでイートインのリストを引き継げなかった下書きで、別のリストが自動で選ばれる<br>base/src/components/EventEdit.vue の menuListTabs の watch<br>店舗の選択が残ったまま、主催者が選び直さずに違うメニュー構成で申請できる<br>仕様 15 §4.9 のとおり、カードを選んだ直後とコピーの下書きを区別し、後者は店舗の選択を外す |
| [x] | RC-18 | 4827357685 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | 店舗のイベント作成で、業態を読み込む前に開始日時を決めると注文期限が開始日時のままになる<br>partner/src/pages/events/create.vue の開始日時の watch<br>業態の購読は deliveryFormat を参照したときに始まり、読み込み後に出し直さない<br>業態を読み終えたら注文期限を出し直す |

---

**識別子**: RC-16（GitHub id: 4827357643）

**レビュワー**: chatgpt-codex-connector[bot]

**指摘箇所**: `partner/src/pages/menu-lists.vue:124`

**該当コード（レビュー時点の diff）**:

```diff
+  const usingFormatNames = formatNamesByMenuList.value.get(menuList.menu_list_id) ?? []
+  if (usingFormatNames.length > 0) {
+    notification.show($t('menu_lists.delete_error_in_use', [usingFormatNames.join('」「')]), 'error')
+    return
+  }
```

**レビュワーのコメント（原文）**:

未終了イベントが参照するメニューリストも削除対象から除外してください。🚨 必須修正: リスト A を使うイベントの予約申請後に、店舗が業態のリストを B に変更すると、A は業態から参照されなくなるため、この判定では削除できてしまいます。同時操作は不要で、イベント側の `menu_list_id` は申請後に変更できないため参照が取り残されます。その後に店舗が予約を承認すると、`eventMenusSnapshot.ts` の `resolveSnapshotMenus` が削除済みリストを空配列として扱い、既存の店舗メニューを削除してメニュー 0 件でスナップショットを保存します。仕様書「03_複数店舗・複数メニューリスト.md」§5.5 に従い、業態だけでなく未終了イベントからの参照も確認して削除を拒否してください。

**コメント要約**: メニューリストの削除で、業態からの参照しか確かめていない。申請後に業態のリストを変えると、イベントが使っているリストを消せてしまう。承認時のスナップショットがメニュー 0 件になる。仕様 03 §5.5 のとおり、未終了イベントが使うリストも削除しない。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 💾 データ, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 仕様 03 §5.5 に明記された条件の実装漏れ。base の event store に `hasUnfinishedEventUsingMenuList`（partner_id・menu_list_id・終了時刻で collectionGroup を検索し、削除済み・中止を除く）を追加し、削除の確認前に呼ぶ。events の複合インデックス（partner_id, menu_list_id, event_end_datetime）を追加した。同時操作の競合（確認と削除が原子的でない）は RC-5 の判断に含める。

---

**識別子**: RC-17（GitHub id: 4827357667）

**レビュワー**: chatgpt-codex-connector[bot]

**指摘箇所**: `base/src/components/EventEdit.vue:527`

**該当コード（レビュー時点の diff）**:

```diff
+  if (!tabs.some((list) => list.menu_list_id === e.menu_list_id)) {
+    e.menu_list_id = first.menu_list_id
+  }
```

**レビュワーのコメント（原文）**:

コピー元のリストを引き継げない場合は店舗を再選択させてください。🚨 必須修正: イートインイベントのコピー時に、元のリストがコピー先の部に含まれない場合、`resolveCopyServiceFormat` は `menu_list_id` を外しますが `shop_id` は残します。コピー先の業態と営業時間が有効なら店舗を解除する watch は発火せず、ここで別リストの先頭が自動選択されるため、主催者が店舗を選び直さないまま異なるメニュー構成で保存・申請できます。仕様書「15_イベント作成と表示の業態別出し分け.md」§4.9 では、この場合は店舗の選択を外すと定めています。新規作成時の既定タブ選択と、コピー時にリストを引き継げなかった状態を区別して、後者では店舗の再選択を求めてください。

**コメント要約**: コピーでイートインのリストを引き継げなかった下書きで、先頭のリストが自動で選ばれる。店舗の選択が残るので、主催者は選び直さずに違うメニュー構成で申請できる。仕様 15 §4.9 は店舗の選択を外すと定めている。カードを選んだ直後とコピーの下書きを区別し、後者は店舗の選択を外す。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 仕様 15 §4.9 と食い違う。カードを選んでリストを空にしたときだけ `menuListSelectionPending` を立て、立っていないのにイートインのリストが未選択なら `clearShopSelectionForDraft('menu_list_unavailable')` で店舗の選択を外し、理由を通知する。

---

**識別子**: RC-18（GitHub id: 4827357685）

**レビュワー**: chatgpt-codex-connector[bot]

**指摘箇所**: `partner/src/pages/events/create.vue:158`

**該当コード（レビュー時点の diff）**:

```diff
+    const format = deliveryFormat.value
+    event.value.event_deadline_datetime =
+      (format == null ? null : computeServiceFormatDeadlineMillis(format, { event_start_datetime: startTime })) ??
+      startTime
```

**レビュワーのコメント（原文）**:

業態の取得完了時にも店舗作成イベントの注文期限を再計算してください。🚨 必須修正: partner のイベント作成画面を直接開いて最初に開催日時を設定すると、`deliveryFormat` の評価によって初めて業態の購読が開始されるため、この時点では業態が未取得で、注文期限が開始日時そのものになります。watch の監視対象は開始日時だけなので、後から業態を取得しても期限は再計算されず、`submit` にも再計算がないため、そのまま保存・申請できます。例えば前日締切の店舗でもイベント開始まで注文を受け付ける設定になってしまいます。開始日時と `deliveryFormat` の両方を監視し、業態の取得完了後に設定された注文期限を反映してください。

**コメント要約**: 店舗のイベント作成で、業態を読み込む前に開始日時を決めると、注文期限が開始日時のままになる。業態の購読は参照したときに始まり、読み込み後に出し直さない。前日締切の店舗でも開始まで注文を受け付けてしまう。業態を読み終えたら注文期限を出し直す。

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 実害あり。`deliveryFormat` を watch して画面を開いた時点から購読を始め、業態の無いまま注文期限を出したとき（`deadlineWaitingForFormat`）は、業態を読み終えたところで出し直す。保存済みイベントの編集では、開始日時を変えない限り期限を上書きしない。
