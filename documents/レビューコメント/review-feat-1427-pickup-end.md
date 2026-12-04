# ブランチ feat/1427-pickup-end レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 新規の受取時刻欄で `defineModel` と `defineProps` を併用していた<br>`base/src/components/eventcreate/EventPickupEndField.vue`<br>規約「props と model を同時に定義しない」に反する<br>`shop` も `defineModel('shop')` にし、`EventShopNotice.vue` から `v-model:shop` で渡す |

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
