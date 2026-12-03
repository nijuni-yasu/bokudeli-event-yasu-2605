# ブランチ feat/2507 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | ファイル選択ハンドラで `e.target` を `as HTMLInputElement` でキャストしている<br>`base/src/components/eventcreate/EventDescEditor.vue` の `onFileSelected`<br>規約の「`as` を使わない」に反する<br>`instanceof HTMLInputElement` の型ガードに置き換える |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 関数 props `uploadImage` の型を `eslint-disable` 付きでインライン定義している<br>`base/src/components/eventcreate/EventDescEditor.vue` の `defineProps`<br>規約の「関数 props は型エイリアスを定義する（eslint-disable 不可）」に反する<br>`managePathResolvers.ts` と同じく `.ts` に `_` 付き引数の型エイリアスを置いて import する |
| [x] | RC-3 | 6149364230 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot の review overview。4 件のインライン指摘への目次<br>PR 全体<br>本体の指摘は RC-4・RC-6・RC-7・RC-8 で個別に評価する<br>目次自体に修正要求は無いため修正不要 |
| [x] | RC-4 | 4768417280 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 💾 データ | 🔧 微修正 | S | 画像アップロード待機中に別の文章を選択すると、完了後の挿入がその文章を画像で置き換える<br>EventDescEditor.vue の insertImages<br>入力した本文が消える。ドロップ時は開始時の pos を使い続け範囲外になり得る<br>開始時の挿入位置をトランザクションごとに写像して追従させ、選択範囲は置き換えずにその位置へ挿入する |
| [x] | RC-5 | 4768480759 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 💾 データ | 🔧 微修正 | S | 画像ボタン・貼り付けのアップロード中に入力や選択変更をすると、完了時の選択位置に挿入され選択文章を置き換える<br>EventDescEditor.vue の insertImages<br>本文が意図せず消える<br>RC-4 と同じ修正（開始位置の写像追従）で解消 |
| [x] | RC-6 | 4768417350 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 画像ファイルと data URL の img を含む HTML が同時にクリップボードにあると、ファイルのアップロードを飛ばす<br>EventDescEditor.vue の onPaste<br>Image 拡張は data URL を読み込まないため、画像が何も入らない<br>HTML に http(s) の画像があるときだけ HTML 側に任せ、それ以外はファイルをアップロードする |
| [x] | RC-7 | 4768417417 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | https:example.com や https:/example.com が new URL の検証を通る<br>normalizeLinkUrl.ts<br>href に入れると現在サイトへの相対 URL として解決され、検証した URL とリンク先が食い違う<br>http:// または https:// まで揃っていない、スキームらしき入力は拒否する |
| [x] | RC-8 | 4768417501 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | サニタイズの許可属性に start と type が無い<br>sanitizeRichTextHtml.ts の ALLOWED_ATTR<br>保存済みの ol start=3 や type=a が公開画面で 1 始まり・数字に変わる<br>start と type を許可し、残ることをテストで固定する |
| [x] | RC-9 | 4768480772 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | ol start=3 のリストの開始番号がサニタイズで削除され 1 から表示される<br>sanitizeRichTextHtml.ts の ALLOWED_ATTR<br>エディタと公開画面で番号が食い違う<br>RC-8 と同じ修正で解消 |
| [x] | RC-10 | 7350472610 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 💾 データ | 🔧 微修正 | M | 画像アップロードの完了前でも、親画面の保存・遷移ボタンが押せる<br>EventDescEditor.vue の insertImages と、保存ボタンを持つ EventEdit.vue・partner の events/create.vue<br>完了前に保存すると、その画像が本文に入らないまま保存される<br>利用者の判断で、アップロード中は保存・申請・ステップ移動のボタンを無効にした |
| [x] | RC-11 | 7350472610 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 👤 UX | 🔧 微修正 | S | 指でハンドルを動かしても、画像のサイズ変更が確定しない<br>eventDescEditorExtensions.ts の EventDescImage（Tiptap 3.35.1 の ResizableNodeView は touchend を受けない）<br>スマホ・タブレットで変えたサイズが保存されず、リサイズ中の状態も解除されない<br>タッチ終了・中断時に mouseup を送り、既存の確定と後片付けを通す |
| [x] | RC-12 | 7350472610 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 元に戻すで画像の width / height 属性が戻っても、編集画面の表示サイズが残る<br>eventDescEditorExtensions.ts の EventDescImage（ResizableNodeView の update が表示サイズを付け直さない）<br>保存される HTML と編集画面の見た目が食い違う<br>NodeView の update で、属性から表示サイズを付け直す |

---

## 評価セッション（2026-12-02 19:39・shokujii-code-review）

- **評価日時**: 2026-12-02 19:39 JST
- **評価者**: Claude Code（`/shokujii-code-review`）
- **ブランチ名**: `feat/2507`
- **PR**: 未作成
- **Outdated 除外件数**: 該当なし
- **レビュー非該当スキップ件数**: 該当なし
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | ファイル選択ハンドラで `e.target` を `as HTMLInputElement` でキャストしている<br>`base/src/components/eventcreate/EventDescEditor.vue` の `onFileSelected`<br>規約の「`as` を使わない」に反する<br>`instanceof HTMLInputElement` の型ガードに置き換える |
| [x] | RC-2 | なし | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 📏 規約 | 🔧 微修正 | S | 関数 props `uploadImage` の型を `eslint-disable` 付きでインライン定義している<br>`base/src/components/eventcreate/EventDescEditor.vue` の `defineProps`<br>規約の「関数 props は型エイリアスを定義する（eslint-disable 不可）」に反する<br>`managePathResolvers.ts` と同じく `.ts` に `_` 付き引数の型エイリアスを置いて import する |

---

**識別子**: RC-1（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/components/eventcreate/EventDescEditor.vue:144`

**該当コード（レビュー時点の diff）**:

```diff
+const onFileSelected = async (e: Event) => {
+  const input = e.target as HTMLInputElement
+  const files = Array.from(input.files ?? [])
+  input.value = ''
+  if (editor.value == null || files.length === 0) return
+  await insertImages(editor.value, files)
+}
```

**レビュワーのコメント（原文）**:

🟡 `e.target as HTMLInputElement` は `as` キャスト。規約では `as` を使わず型で解決する。`instanceof HTMLInputElement` の型ガードで絞り込む。

**コメント要約**: ファイル選択ハンドラで `e.target` を `as HTMLInputElement` でキャストしている。場所は `EventDescEditor.vue` の `onFileSelected`。規約の「`as` を使わない」に反する。`instanceof HTMLInputElement` の型ガードに置き換える。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 本 PR で新規に書いたコードの規約違反で、直し方が一つに決まるため自動修正した。

---

**識別子**: RC-2（GitHub id: なし・エージェントレビュー）

**レビュワー**: Claude Code（shokujii-code-review）

**指摘箇所**: `base/src/components/eventcreate/EventDescEditor.vue:30`

**該当コード（レビュー時点の diff）**:

```diff
+const props = withDefaults(
+  defineProps<{
+    readonly?: boolean
+    error?: boolean
+    /** 本文画像をアップロードし、表示用 URL を返す。失敗時は表示用メッセージを持つ Error を投げる */
+    // 関数型のパラメータ名に no-unused-vars が出る（CommunityEdit.vue と同じ回避）
+    // eslint-disable-next-line no-unused-vars
+    uploadImage: (file: File) => Promise<string>
+  }>(),
+  { readonly: false, error: false },
+)
```

**レビュワーのコメント（原文）**:

🟡 関数 props を `eslint-disable` 付きのインライン型で定義している。規約は「関数 props は型エイリアスを定義し、eslint-disable は不可」。`managePathResolvers.ts` と同じく `.ts` に型エイリアス（引数名は `_` 始まり）を置いて import する。

**コメント要約**: 関数 props `uploadImage` の型を `eslint-disable` 付きでインライン定義している。場所は `EventDescEditor.vue` の `defineProps`。規約の「関数 props は型エイリアスを定義する（eslint-disable 不可）」に反する。`.ts` に型エイリアス `EventDescImageUploader` を置いて import する。

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 📏 規約

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: `.vue` 内の型エイリアスでも no-unused-vars が出るため、既存の `managePathResolvers.ts` と同じく `.ts` 側へ置いた。直し方が一つに決まるため自動修正した。

---

## 評価セッション（2026-12-02 20:05・review-comments-evaluate）

- **評価日時**: 2026-12-02 20:05 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto）
- **ブランチ名**: `feat/2507`
- **PR**: #2508
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 5（Codex Review Summary、レビュー依頼の定型文、Copilot のエラー返信、Copilot の承知返信、Codex の review receipt）
- **重複除外**: なし
- **partial**: false

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-3 | 6149364230 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot の review overview。4 件のインライン指摘への目次<br>PR 全体<br>本体の指摘は RC-4・RC-6・RC-7・RC-8 で個別に評価する<br>目次自体に修正要求は無いため修正不要 |
| [x] | RC-4 | 4768417280 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 💾 データ | 🔧 微修正 | S | 画像アップロード待機中に別の文章を選択すると、完了後の挿入がその文章を画像で置き換える<br>EventDescEditor.vue の insertImages<br>入力した本文が消える。ドロップ時は開始時の pos を使い続け範囲外になり得る<br>開始時の挿入位置をトランザクションごとに写像して追従させ、選択範囲は置き換えずにその位置へ挿入する |
| [x] | RC-5 | 4768480759 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 💾 データ | 🔧 微修正 | S | 画像ボタン・貼り付けのアップロード中に入力や選択変更をすると、完了時の選択位置に挿入され選択文章を置き換える<br>EventDescEditor.vue の insertImages<br>本文が意図せず消える<br>RC-4 と同じ修正（開始位置の写像追従）で解消 |
| [x] | RC-6 | 4768417350 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 画像ファイルと data URL の img を含む HTML が同時にクリップボードにあると、ファイルのアップロードを飛ばす<br>EventDescEditor.vue の onPaste<br>Image 拡張は data URL を読み込まないため、画像が何も入らない<br>HTML に http(s) の画像があるときだけ HTML 側に任せ、それ以外はファイルをアップロードする |
| [x] | RC-7 | 4768417417 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害 | 🔧 微修正 | S | https:example.com や https:/example.com が new URL の検証を通る<br>normalizeLinkUrl.ts<br>href に入れると現在サイトへの相対 URL として解決され、検証した URL とリンク先が食い違う<br>http:// または https:// まで揃っていない、スキームらしき入力は拒否する |
| [x] | RC-8 | 4768417501 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | サニタイズの許可属性に start と type が無い<br>sanitizeRichTextHtml.ts の ALLOWED_ATTR<br>保存済みの ol start=3 や type=a が公開画面で 1 始まり・数字に変わる<br>start と type を許可し、残ることをテストで固定する |
| [x] | RC-9 | 4768480772 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | ol start=3 のリストの開始番号がサニタイズで削除され 1 から表示される<br>sanitizeRichTextHtml.ts の ALLOWED_ATTR<br>エディタと公開画面で番号が食い違う<br>RC-8 と同じ修正で解消 |

---

**識別子**: RC-3（GitHub id: 6149364230）

**レビュワー**: copilot-pull-request-reviewer[bot]

**指摘箇所**: （PR 全体の review overview）

**該当コード（レビュー時点の diff）**:

```diff
（インライン指摘なし）
```

**レビュワーのコメント（原文）**:

<!-- ccr-overview-v2 -->

### 🟡 Changes recommended

Asynchronous image uploads can overwrite newly selected text or use stale, out-of-range insertion positions after intervening edits.

<details open>
<summary><strong>4 open issues</strong></summary>

- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/high-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/high-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/high-v2-light.png" alt="High severity" width="62" height="18" align="texttop"></picture> [アップロード完了時に選択範囲や挿入位置がずれる](https://github.com/nijuniinc/bokudeli-event-new/pull/2508#discussion_r4768417280) · New
- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [data URL画像がクリップボードから挿入されない](https://github.com/nijuniinc/bokudeli-event-new/pull/2508#discussion_r4768417350) · New
- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [不完全なHTTPS URLがリンクとして受け入れられる](https://github.com/nijuniinc/bokudeli-event-new/pull/2508#discussion_r4768417417) · New
- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [サニタイズでリストの開始番号と番号形式が失われる](https://github.com/nijuniinc/bokudeli-event-new/pull/2508#discussion_r4768417501) · New
</details>

<details>
<summary><strong>What changed in this PR</strong></summary>

共有の開催内容エディタを TinyMCE から Tiptap に置き換え、Tiny Cloud への依存を解消する変更です。関連する #2507・#2444・#884 に対応しています。

**変更内容:**
- Tiptap の編集ツールバー、画像アップロード、リンク入力を実装。
- 表示前の HTML サニタイズと貼り付け時の書式整理を追加。
- 旧依存を削除し、既存 HTML の互換性と変換処理のテストを追加。

| File | Description |
| ---- | ----------- |
| `user/​package.json` | TinyMCE 依存を削除。 |
| `package-lock.json` | 依存の置き換えを反映。 |
| `enterprise/​package.json` | TinyMCE 依存を削除。 |
| `documents/​レビューコメント/​review-feat-2507.md` | セルフレビュー対応を記録。 |
| `base/​src/​utils/​sanitizeRichTextHtml.ts` | 表示用 HTML のサニタイズを追加。 |
| `base/​src/​utils/​sanitizeRichTextHtml.test.ts` | 危険要素の除去と書式保持を検証。 |
| `base/​src/​utils/​normalizePastedRichTextHtml.ts` | 貼り付け時の見出し・文字色を整理。 |
| `base/​src/​utils/​normalizePastedRichTextHtml.test.ts` | 貼り付け変換を検証。 |
| `base/​src/​utils/​normalizeLinkUrl.ts` | リンク入力の検証・補完を追加。 |
| `base/​src/​utils/​normalizeLinkUrl.test.ts` | URL の受け入れ条件を検証。 |
| `base/​src/​utils/​extractImagesFromHtml.ts` | コメントのエディタ呼称を変更。 |
| `base/​src/​utils/​eventDetailStyle.ts` | 旧エディタ用スタイルを削除。 |
| `base/​src/​utils/​eventDescEditorExtensions.ts` | Tiptap の対応書式を定義。 |
| `base/​src/​utils/​eventDescEditorExtensions.test.ts` | 既存 HTML の読み込み互換性を検証。 |
| `base/​src/​stores/​event.ts` | 本文画像アップロードの名称を変更。 |
| `base/​src/​locales/​messages/​ja.ts` | 新エディタの日本語文言を追加。 |
| `base/​src/​composable/​validators.ts` | コメントのエディタ呼称を変更。 |
| `base/​src/​components/​RichTextViewer.vue` | Viewer を改名し、表示前にサニタイズ。 |
| `base/​src/​components/​PublicAlbumGallery.vue` | 本文画像に関するコメントを更新。 |
| `base/​src/​components/​manage/​event/​EventFlyer.vue` | 開催内容をテキスト表示に変更。 |
| `base/​src/​components/​EventDetailsCard.vue` | 新 Viewer に切り替え。 |
| `base/​src/​components/​eventcreate/​EventDetailCard.vue` | 新エディタに切り替え、API キー参照を削除。 |
| `base/​src/​components/​eventcreate/​EventDescEditor.vue` | Tiptap の編集 UI とモデル同期を実装。 |
| `base/​package.json` | Tiptap・DOMPurify・jsdom を追加。 |
</details>

<sub>Review effort: Balanced</sub>

**コメント要約**: Copilot の review overview。4 件のインライン指摘への目次。PR 全体。本体の指摘は RC-4・RC-6・RC-7・RC-8 で個別に評価する。目次自体に修正要求は無いため修正不要

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**: リンク先の #discussion_r4768417280 / r4768417350 / r4768417417 / r4768417501 はインライン取得結果にあり、それぞれ RC-4・RC-6・RC-7・RC-8 で評価した。目次自体に追加の修正要求は無い。

---

**識別子**: RC-4（GitHub id: 4768417280）

**レビュワー**: Copilot

**指摘箇所**: `base/src/components/eventcreate/EventDescEditor.vue:61`

**該当コード（レビュー時点の diff）**:

```diff
@@ -0,0 +1,448 @@
+<script setup lang="ts">
+import { ref, watch } from 'vue'
+import { useI18n } from 'vue-i18n'
+import { EditorContent, useEditor, type Editor } from '@tiptap/vue-3'
+import {
+  mdiCircle,
+  mdiFormatBold,
+  mdiFormatHeader3,
+  mdiFormatItalic,
+  mdiFormatListBulleted,
+  mdiFormatListNumbered,
+  mdiFormatStrikethroughVariant,
+  mdiFormatUnderline,
+  mdiImagePlusOutline,
+  mdiLinkVariant,
+  mdiRedo,
+  mdiUndo,
+} from '@mdi/js'
+import { normalizePastedRichTextHtml } from '@shokujii/base/utils/normalizePastedRichTextHtml'
+import { normalizeLinkUrl } from '@shokujii/base/utils/normalizeLinkUrl'
+import {
+  buildEventDescExtensions,
+  EVENT_DESC_IMAGE_MIME_TYPES,
+  type EventDescImageUploader,
+} from '@shokujii/base/utils/eventDescEditorExtensions'
+
+/**
+ * イベントの開催内容（event_desc）用リッチテキストエディタ（#2507）。
+ * 書式はツールバーで付けられる範囲に限る。過去に TinyMCE で保存した HTML も読み込める。
+ */
+const props = withDefaults(
+  defineProps<{
+    readonly?: boolean
+    error?: boolean
+    uploadImage: EventDescImageUploader
+  }>(),
+  { readonly: false, error: false },
+)
+
+const model = defineModel<string>({ required: true })
+
+const { t: $t } = useI18n()
+
+/** 赤の文字色。黒（本文色 #2E263DB3）を選んだときは色指定を外して本文色に戻す */
+const RED_COLOR = '#FF4C51'
+
+const uploading = ref(false)
+const uploadError = ref('')
+
+// FileHandler のコールバックは @tiptap/core の Editor を渡すため、使う chain だけに絞って受ける
+const insertImages = async (target: Pick<Editor, 'chain'>, files: File[], pos?: number): Promise<void> => {
+  if (props.readonly) return
+  uploadError.value = ''
+  uploading.value = true
+  try {
+    let insertPos = pos
+    for (const file of files) {
+      const src = await props.uploadImage(file)
+      const content = { type: 'image', attrs: { src } }
+      if (insertPos == null) {
+        target.chain().focus().insertContent(content).run()
```

**レビュワーのコメント（原文）**:

[must] 画像ボタン／貼り付けのアップロード待機中に別の文章を選択すると、完了後の `insertContent()` がその文章を画像で置換します。ドロップ側も同じ問題を持ち、63 行目で開始時の `pos` を使い続けるため、待機中の本文削除で挿入位置が範囲外になることがあります。開始時に挿入用プレースホルダーを作り、編集による位置変更に追従させてから画像へ置換してください。

**コメント要約**: 画像アップロード待機中に別の文章を選択すると、完了後の挿入がその文章を画像で置き換える。EventDescEditor.vue の insertImages。入力した本文が消える。ドロップ時は開始時の pos を使い続け範囲外になり得る。開始時の挿入位置をトランザクションごとに写像して追従させ、選択範囲は置き換えずにその位置へ挿入する

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害, 💾 データ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 実際に本文が失われる不具合で、修正方針が一意。insertUploadedImages に切り出し、transaction.mapping で位置を追従させる形に直した。選択中・手前への入力・本文削除・複数枚の 4 ケースを vitest で固定した。プレースホルダー挿入は undo 履歴が増えるため採らず、位置の写像で同じ効果を得た。

---

**識別子**: RC-5（GitHub id: 4768480759）

**レビュワー**: chatgpt-codex-connector[bot]

**指摘箇所**: `base/src/components/eventcreate/EventDescEditor.vue:61`

**該当コード（レビュー時点の diff）**:

```diff
@@ -0,0 +1,448 @@
+<script setup lang="ts">
+import { ref, watch } from 'vue'
+import { useI18n } from 'vue-i18n'
+import { EditorContent, useEditor, type Editor } from '@tiptap/vue-3'
+import {
+  mdiCircle,
+  mdiFormatBold,
+  mdiFormatHeader3,
+  mdiFormatItalic,
+  mdiFormatListBulleted,
+  mdiFormatListNumbered,
+  mdiFormatStrikethroughVariant,
+  mdiFormatUnderline,
+  mdiImagePlusOutline,
+  mdiLinkVariant,
+  mdiRedo,
+  mdiUndo,
+} from '@mdi/js'
+import { normalizePastedRichTextHtml } from '@shokujii/base/utils/normalizePastedRichTextHtml'
+import { normalizeLinkUrl } from '@shokujii/base/utils/normalizeLinkUrl'
+import {
+  buildEventDescExtensions,
+  EVENT_DESC_IMAGE_MIME_TYPES,
+  type EventDescImageUploader,
+} from '@shokujii/base/utils/eventDescEditorExtensions'
+
+/**
+ * イベントの開催内容（event_desc）用リッチテキストエディタ（#2507）。
+ * 書式はツールバーで付けられる範囲に限る。過去に TinyMCE で保存した HTML も読み込める。
+ */
+const props = withDefaults(
+  defineProps<{
+    readonly?: boolean
+    error?: boolean
+    uploadImage: EventDescImageUploader
+  }>(),
+  { readonly: false, error: false },
+)
+
+const model = defineModel<string>({ required: true })
+
+const { t: $t } = useI18n()
+
+/** 赤の文字色。黒（本文色 #2E263DB3）を選んだときは色指定を外して本文色に戻す */
+const RED_COLOR = '#FF4C51'
+
+const uploading = ref(false)
+const uploadError = ref('')
+
+// FileHandler のコールバックは @tiptap/core の Editor を渡すため、使う chain だけに絞って受ける
+const insertImages = async (target: Pick<Editor, 'chain'>, files: File[], pos?: number): Promise<void> => {
+  if (props.readonly) return
+  uploadError.value = ''
+  uploading.value = true
+  try {
+    let insertPos = pos
+    for (const file of files) {
+      const src = await props.uploadImage(file)
+      const content = { type: 'image', attrs: { src } }
+      if (insertPos == null) {
+        target.chain().focus().insertContent(content).run()
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  アップロード中の編集で画像の挿入位置が変わらないようにする**

🟡 修正提案。画像ボタンまたは貼り付けからアップロードを開始した後、完了までに本文の入力や選択位置の変更を行うと、画像が開始時ではなく完了時の選択位置に挿入されます。この経路では `pos` が渡されず、`await props.uploadImage(file)` 後の `insertContent()` が現在の選択範囲を使うため、別の文章を選択して待っていた場合はその文章を画像で置き換えてしまいます。アップロード開始時にプレースホルダーを挿入するなど、待機中の編集に追従して挿入位置を保持し、完了時の選択範囲を上書きしないようにしてください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**: 画像ボタン・貼り付けのアップロード中に入力や選択変更をすると、完了時の選択位置に挿入され選択文章を置き換える。EventDescEditor.vue の insertImages。本文が意図せず消える。RC-4 と同じ修正（開始位置の写像追従）で解消

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害, 💾 データ

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-4 と同一の不具合を Codex が別コメントで指摘したもの。RC-4 の修正で解消した。

---

**識別子**: RC-6（GitHub id: 4768417350）

**レビュワー**: Copilot

**指摘箇所**: `base/src/components/eventcreate/EventDescEditor.vue:86`

**該当コード（レビュー時点の diff）**:

```diff
+  mdiFormatBold,
+  mdiFormatHeader3,
+  mdiFormatItalic,
+  mdiFormatListBulleted,
+  mdiFormatListNumbered,
+  mdiFormatStrikethroughVariant,
+  mdiFormatUnderline,
+  mdiImagePlusOutline,
+  mdiLinkVariant,
+  mdiRedo,
+  mdiUndo,
+} from '@mdi/js'
+import { normalizePastedRichTextHtml } from '@shokujii/base/utils/normalizePastedRichTextHtml'
+import { normalizeLinkUrl } from '@shokujii/base/utils/normalizeLinkUrl'
+import {
+  buildEventDescExtensions,
+  EVENT_DESC_IMAGE_MIME_TYPES,
+  type EventDescImageUploader,
+} from '@shokujii/base/utils/eventDescEditorExtensions'
+
+/**
+ * イベントの開催内容（event_desc）用リッチテキストエディタ（#2507）。
+ * 書式はツールバーで付けられる範囲に限る。過去に TinyMCE で保存した HTML も読み込める。
+ */
+const props = withDefaults(
+  defineProps<{
+    readonly?: boolean
+    error?: boolean
+    uploadImage: EventDescImageUploader
+  }>(),
+  { readonly: false, error: false },
+)
+
+const model = defineModel<string>({ required: true })
+
+const { t: $t } = useI18n()
+
+/** 赤の文字色。黒（本文色 #2E263DB3）を選んだときは色指定を外して本文色に戻す */
+const RED_COLOR = '#FF4C51'
+
+const uploading = ref(false)
+const uploadError = ref('')
+
+// FileHandler のコールバックは @tiptap/core の Editor を渡すため、使う chain だけに絞って受ける
+const insertImages = async (target: Pick<Editor, 'chain'>, files: File[], pos?: number): Promise<void> => {
+  if (props.readonly) return
+  uploadError.value = ''
+  uploading.value = true
+  try {
+    let insertPos = pos
+    for (const file of files) {
+      const src = await props.uploadImage(file)
+      const content = { type: 'image', attrs: { src } }
+      if (insertPos == null) {
+        target.chain().focus().insertContent(content).run()
+      } else {
+        target.chain().focus().insertContentAt(insertPos, content).run()
+        insertPos += 1
+      }
+    }
+  } catch (error) {
+    console.error('Image upload failed:', error)
+    uploadError.value =
+      error instanceof Error && error.message !== '' ? error.message : $t('event_desc_editor.image_upload_failed')
+  } finally {
+    uploading.value = false
+  }
+}
+
+const editor = useEditor({
+  content: model.value ?? '',
+  editable: !props.readonly,
+  extensions: buildEventDescExtensions({
+    onDrop: (currentEditor, files, pos) => {
+      void insertImages(currentEditor, files, pos)
+    },
+    onPaste: (currentEditor, files, pasteContent) => {
+      // HTML ごと貼り付けたときは HTML 側の img を使う（二重挿入を避ける）
+      if (pasteContent != null && pasteContent !== '') return
+      void insertImages(currentEditor, files)
```

**レビュワーのコメント（原文）**:

[must] 画像ファイルと `<img src="data:image/png;base64,...">` の HTML が同時にクリップボードへ入る場合、この return でファイルのアップロードを飛ばします。一方、使用版 v3.35.1 の Image は既定で data URL の画像を読み込まないため、画像が何も挿入されません（[default branch の同じ解析規則](https://github.com/ueberdosis/tiptap/blob/7c880161f3768f93a56d1b17a754fc593f3c5265/packages/extension-image/src/image.ts#L127-L127)）。HTML があるだけではスキップせず、永続的に表示できる画像 URL があるか確認し、data/file/blob URL の場合はファイルをアップロードして HTML 側の画像を置き換えてください。

**コメント要約**: 画像ファイルと data URL の img を含む HTML が同時にクリップボードにあると、ファイルのアップロードを飛ばす。EventDescEditor.vue の onPaste。Image 拡張は data URL を読み込まないため、画像が何も入らない。HTML に http(s) の画像があるときだけ HTML 側に任せ、それ以外はファイルをアップロードする

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: HTML 側の img が data: / blob: だとスキーマで落ちるのは事実。hasRemoteImage を追加し、http(s) の画像があるときだけアップロードを省くようにした。指摘は HTML 側の画像を置き換える案だが、data URL の img はスキーマで落ちるので、ファイルをアップロードするだけで二重挿入にならない。

---

**識別子**: RC-7（GitHub id: 4768417417）

**レビュワー**: Copilot

**指摘箇所**: `base/src/utils/normalizeLinkUrl.ts:12`

**該当コード（レビュー時点の diff）**:

```diff
@@ -0,0 +1,16 @@
+/**
+ * リンク挿入ダイアログの入力を、http / https の URL にそろえる。
+ * スキームが無ければ https:// を補う。それ以外のスキームや不正な形式は null。
+ */
+export function normalizeLinkUrl(input: string): string | null {
+  const trimmed = input.trim()
+  if (trimmed === '') return null
+  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
+  try {
+    const url = new URL(withScheme)
+    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
+    return withScheme
```

**レビュワーのコメント（原文）**:

[must] `https:example.com/path` や `https:/example.com/path` は `new URL()` で検証を通りますが、元の文字列を HTTPS ページの `href` に設定すると現在のサイトへの相対 URL として解決されます。検証した URL と実際のリンク先が異なるため、`http://`・`https://` の区切りが不完全な入力は拒否してください。

**コメント要約**: https:example.com や https:/example.com が new URL の検証を通る。normalizeLinkUrl.ts。href に入れると現在サイトへの相対 URL として解決され、検証した URL とリンク先が食い違う。http:// または https:// まで揃っていない、スキームらしき入力は拒否する

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: href の解決規則上、指摘どおりリンク先が変わる。http(s):// で始まるものだけ通し、それ以外のスキーム形式は null にした。localhost:3000 のような host:port はスキームとみなさず https:// を補う。テストを追加した。

---

**識別子**: RC-8（GitHub id: 4768417501）

**レビュワー**: Copilot

**指摘箇所**: `base/src/utils/sanitizeRichTextHtml.ts:49`

**該当コード（レビュー時点の diff）**:

```diff
@@ -0,0 +1,68 @@
+import DOMPurify from 'dompurify'
+
+/**
+ * 開催内容など、利用者が書いたリッチテキスト HTML を表示用に許可リストで絞る。
+ * 過去に TinyMCE で保存された HTML（表・色付き span 等）も見た目を保てるよう、表示側は編集側より広く許可する。
+ */
+const ALLOWED_TAGS = [
+  'p',
+  'br',
+  'div',
+  'span',
+  'h1',
+  'h2',
+  'h3',
+  'h4',
+  'h5',
+  'h6',
+  'strong',
+  'b',
+  'em',
+  'i',
+  'u',
+  's',
+  'strike',
+  'del',
+  'sub',
+  'sup',
+  'a',
+  'ul',
+  'ol',
+  'li',
+  'img',
+  'blockquote',
+  'hr',
+  'pre',
+  'code',
+  'table',
+  'caption',
+  'colgroup',
+  'col',
+  'thead',
+  'tbody',
+  'tfoot',
+  'tr',
+  'th',
+  'td',
+]
+
+const ALLOWED_ATTR = ['href', 'target', 'rel', 'src', 'alt', 'title', 'width', 'height', 'style', 'colspan', 'rowspan']
```

**レビュワーのコメント（原文）**:

[must] `start` と `type` が許可リストにないため、保存済みの `<ol start="3">` は公開画面で 1 始まりに、`<ol type="a">` は数字のリストに変わります。本文を編集しなくても表示が変わるため、両属性を許可し、サニタイズ後も開始番号と番号形式が残るテストを追加してください。

**コメント要約**: サニタイズの許可属性に start と type が無い。sanitizeRichTextHtml.ts の ALLOWED_ATTR。保存済みの ol start=3 や type=a が公開画面で 1 始まり・数字に変わる。start と type を許可し、残ることをテストで固定する

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 本文を編集しなくても表示が変わる回帰で、直し方が一意。start / type を許可属性に追加し、テストを追加した。

---

**識別子**: RC-9（GitHub id: 4768480772）

**レビュワー**: chatgpt-codex-connector[bot]

**指摘箇所**: `base/src/utils/sanitizeRichTextHtml.ts:49`

**該当コード（レビュー時点の diff）**:

```diff
@@ -0,0 +1,68 @@
+import DOMPurify from 'dompurify'
+
+/**
+ * 開催内容など、利用者が書いたリッチテキスト HTML を表示用に許可リストで絞る。
+ * 過去に TinyMCE で保存された HTML（表・色付き span 等）も見た目を保てるよう、表示側は編集側より広く許可する。
+ */
+const ALLOWED_TAGS = [
+  'p',
+  'br',
+  'div',
+  'span',
+  'h1',
+  'h2',
+  'h3',
+  'h4',
+  'h5',
+  'h6',
+  'strong',
+  'b',
+  'em',
+  'i',
+  'u',
+  's',
+  'strike',
+  'del',
+  'sub',
+  'sup',
+  'a',
+  'ul',
+  'ol',
+  'li',
+  'img',
+  'blockquote',
+  'hr',
+  'pre',
+  'code',
+  'table',
+  'caption',
+  'colgroup',
+  'col',
+  'thead',
+  'tbody',
+  'tfoot',
+  'tr',
+  'th',
+  'td',
+]
+
+const ALLOWED_ATTR = ['href', 'target', 'rel', 'src', 'alt', 'title', 'width', 'height', 'style', 'colspan', 'rowspan']
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  番号付きリストの開始番号を表示時にも保持する**

🟡 修正提案。開催内容に `<ol start="3">` のような途中の番号から始まるリストがある場合、今回の許可リストに `start` がないため、公開画面では開始番号が削除されて 1 から表示されます。[Tiptap の OrderedList 実装](https://github.com/ueberdosis/tiptap/blob/main/packages/extension-list/src/ordered-list/ordered-list.ts) は `start` の読み込み・出力に対応しているため、既存 HTML や貼り付けたリストについてエディタと公開画面で番号が食い違います。`start` を許可属性に追加し、開始番号付きのリストがサニタイズ後も維持されるテストを追加してください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**: ol start=3 のリストの開始番号がサニタイズで削除され 1 から表示される。sanitizeRichTextHtml.ts の ALLOWED_ATTR。エディタと公開画面で番号が食い違う。RC-8 と同じ修正で解消

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-8 と同一の指摘を Codex が別コメントで出したもの。RC-8 の修正で解消した。

---

## 評価セッション（2026-12-03 00:38・review-comments-evaluate）

- **評価日時**: 2026-12-03 00:38 JST
- **評価者**: Claude Code（`/review-comments-evaluate` auto）
- **ブランチ名**: `feat/2507`
- **PR**: #2508（対象 HEAD `716e7bd08`。画像リサイズ追加後の再レビュー）
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 2（レビュー依頼の定型文 7350363840、Codex の「Didn't find any major issues」7350412485）
- **重複除外**: なし
- **partial**: true（Codex は問題なしのサマリのみ。具体的な指摘は Copilot の会話コメント 1 件を 3 指摘に分割）

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-10 | 7350472610 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 💾 データ | 🔧 微修正 | M | 画像アップロードの完了前でも、親画面の保存・遷移ボタンが押せる<br>EventDescEditor.vue の insertImages と、保存ボタンを持つ EventEdit.vue・partner の events/create.vue<br>完了前に保存すると、その画像が本文に入らないまま保存される<br>利用者の判断で、アップロード中は保存・申請・ステップ移動のボタンを無効にした |
| [x] | RC-11 | 7350472610 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 🐛 実害, 👤 UX | 🔧 微修正 | S | 指でハンドルを動かしても、画像のサイズ変更が確定しない<br>eventDescEditorExtensions.ts の EventDescImage（Tiptap 3.35.1 の ResizableNodeView は touchend を受けない）<br>スマホ・タブレットで変えたサイズが保存されず、リサイズ中の状態も解除されない<br>タッチ終了・中断時に mouseup を送り、既存の確定と後片付けを通す |
| [x] | RC-12 | 7350472610 | 🟡 修正提案 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | 元に戻すで画像の width / height 属性が戻っても、編集画面の表示サイズが残る<br>eventDescEditorExtensions.ts の EventDescImage（ResizableNodeView の update が表示サイズを付け直さない）<br>保存される HTML と編集画面の見た目が食い違う<br>NodeView の update で、属性から表示サイズを付け直す |

### RC-10（GitHub id: 7350472610）

**識別子**: RC-10（GitHub id: 7350472610）

**レビュワー**: Copilot

**指摘箇所**: PR トップレベル（リンク先 `base/src/components/eventcreate/EventDescEditor.vue:52-57`）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

インライン投稿ツールを利用できないため、該当行へのリンク付きで報告します。

- 🚨 [必須修正：アップロード中の保存](https://github.com/nijuniinc/bokudeli-event-new/blob/716e7bd08bcb66643de0561afb9c83527c73c8cd/base/src/components/eventcreate/EventDescEditor.vue#L52-L57)：画像挿入前でも親画面から保存・遷移でき、画像が保存されません。完了まで保存・遷移を待つ必要があります。

**コメント要約**: 画像アップロードの完了前でも、親画面の保存・遷移ボタンが押せる。EventDescEditor.vue の insertImages と、保存ボタンを持つ EventEdit.vue・partner の events/create.vue。完了前に保存すると、その画像が本文に入らないまま保存される。利用者の判断で、アップロード中は保存・申請・ステップ移動のボタンを無効にした

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX, 💾 データ

**変更種別**: 🔧 微修正

**想定工数**: M

**判断理由**: （2026-12-03 追記）利用者が「保存ボタンを無効化する方向」と判断したため、📌 スコープ内として対応した。EventDescEditor の uploading を v-model で EventDetailCard の descImageUploading に渡し、EventEdit.vue では isProcessing に含めて戻る・次へ・下書き保存・申請を止める。partner の events/create.vue では下書き保存・更新と申請ボタンを止める。

（評価時）指摘は妥当。ただし保存した本文が壊れるわけではなく、アップロード中の画像が入らないだけで、利用者が画面で気づける。TinyMCE 時代も、アップロード完了前に保存すると blob: URL のまま保存され得た。直すには、エディタのアップロード状態を EventDetailCard 経由で EventEdit.vue（下書き保存・申請・更新の複数経路）と partner の events/create.vue に伝える必要がある。保存ボタンを無効にするか完了を待つかは UX の判断なので、❓ 要確認・工数 M とし、自動修正しない。Copilot は 🚨 としたが、データ破損や金銭影響はないため 🟡 と評価する

---
### RC-11（GitHub id: 7350472610）

**識別子**: RC-11（GitHub id: 7350472610）

**レビュワー**: Copilot

**指摘箇所**: PR トップレベル（リンク先 `base/src/utils/eventDescEditorExtensions.ts:52-57`）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

インライン投稿ツールを利用できないため、該当行へのリンク付きで報告します。

- 🚨 [必須修正：タッチ操作のリサイズ](https://github.com/nijuniinc/bokudeli-event-new/blob/716e7bd08bcb66643de0561afb9c83527c73c8cd/base/src/utils/eventDescEditorExtensions.ts#L52-L57)：Tiptap 3.35.1 の ResizableNodeView は touchend で確定処理を呼ばず、タッチ操作によるサイズ変更が保存されません。タッチ終了でも確定・後片付けできるようにしてください。

**コメント要約**: 指でハンドルを動かしても、画像のサイズ変更が確定しない。eventDescEditorExtensions.ts の EventDescImage（Tiptap 3.35.1 の ResizableNodeView は touchend を受けない）。スマホ・タブレットで変えたサイズが保存されず、リサイズ中の状態も解除されない。タッチ終了・中断時に mouseup を送り、既存の確定と後片付けを通す

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 🐛 実害, 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: node_modules/@tiptap/core の ResizableNodeView を読んで確認した。touchstart で touchmove と mouseup だけを登録し、touchend は受けない。ハンドルは touchstart で preventDefault するため、互換の mouseup も来ない。EventDescImage の addNodeView で親の NodeView を包み、ハンドルの touchstart を捕捉フェーズで受ける。touchend / touchcancel のときに document へ mouseup を送り、既存の handleMouseUp で onCommit と後片付けを通すようにした。タッチで操作を終えられることを vitest で固定した

---
### RC-12（GitHub id: 7350472610）

**識別子**: RC-12（GitHub id: 7350472610）

**レビュワー**: Copilot

**指摘箇所**: PR トップレベル（リンク先 `base/src/utils/eventDescEditorExtensions.ts:41-49`）

**該当コード（レビュー時点の diff）**:

（インライン指摘なし）

**レビュワーのコメント（原文）**:

インライン投稿ツールを利用できないため、該当行へのリンク付きで報告します。

- 🟡 [修正提案：リサイズの取り消し](https://github.com/nijuniinc/bokudeli-event-new/blob/716e7bd08bcb66643de0561afb9c83527c73c8cd/base/src/utils/eventDescEditorExtensions.ts#L41-L49)：Undo で画像の属性が戻っても NodeView の表示サイズは更新されず、保存結果と編集画面が食い違います。属性変更時に表示サイズを同期してください。

**コメント要約**: 元に戻すで画像の width / height 属性が戻っても、編集画面の表示サイズが残る。eventDescEditorExtensions.ts の EventDescImage（ResizableNodeView の update が表示サイズを付け直さない）。保存される HTML と編集画面の見た目が食い違う。NodeView の update で、属性から表示サイズを付け直す

**評価**: 🟡 修正提案

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: ResizableNodeView.update は Image 拡張の onUpdate を呼ぶだけで、onUpdate は width / height を同期対象から外している。そのため元に戻すと属性だけが戻り、img の style が残る。包んだ NodeView の update で、node.attrs の width / height から img の style を付け直すようにした。元に戻すと表示サイズも戻ることを vitest で固定した

---
