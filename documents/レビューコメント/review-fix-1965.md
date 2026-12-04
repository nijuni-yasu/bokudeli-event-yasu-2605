# ブランチ fix/1965 レビュー記録

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 6184699551 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot review overview（2 件の指摘への目次）<br>リンク先 #discussion_r4796472800 は RC-3、#discussion_r4796472845 は RC-5 で評価済み<br>目次自体に追加の修正要求はない |
| [x] | RC-2 | 4796454981 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 🐛 実害 | 🔧 微修正 | S | ポップアップで SNS 連携に成功しても、ストアの providerData が更新されない<br>`base/src/stores/currentUser.ts` の `linkProvider`（呼び出し元は profile / register/complete）<br>連携が同じ UID のため onAuthStateChanged が発火せず、「連携中」表示や連携解除ボタンが再読み込みまで出ない<br>連携成功直後に `refreshProviderData()` で現在ユーザーの providerData を同期した（ポップアップ認証後の遷移でも同期） |
| [x] | RC-3 | 4796472800 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 🐛 実害 | 🔧 微修正 | S | ポップアップで SNS 連携に成功しても、ストアの providerData が更新されない<br>`base/src/stores/currentUser.ts` の `linkProvider`（呼び出し元は profile / register/complete）<br>連携が同じ UID のため onAuthStateChanged が発火せず、「連携中」表示や連携解除ボタンが再読み込みまで出ない<br>連携成功直後に `refreshProviderData()` で現在ユーザーの providerData を同期した（ポップアップ認証後の遷移でも同期） |
| [x] | RC-4 | 4796454997 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | メール OTP 後のポップアップ連携で、予約した連携完了トーストが表示されない<br>`user/src/pages/pass-code.vue` の `completePendingLinkAfterEmailLogin`<br>同じ default レイアウトのまま遷移するため onMounted が走らず、後の再読み込みで無関係な画面に表示される<br>遷移を `useNavigateAfterSnsAuth` に置き換え、遷移後に予約トーストを消費・表示するようにした |
| [x] | RC-5 | 4796472845 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | メール OTP 後のポップアップ連携で、予約した連携完了トーストが表示されない<br>`user/src/pages/pass-code.vue` の `completePendingLinkAfterEmailLogin`<br>同じ default レイアウトのまま遷移するため onMounted が走らず、後の再読み込みで無関係な画面に表示される<br>遷移を `useNavigateAfterSnsAuth` に置き換え、遷移後に予約トーストを消費・表示するようにした |


---

## 評価セッション（2026-12-04 16:08・review-comments-evaluate）

- **評価日時**: 2026-12-04 16:08 JST
- **評価者**: Claude Code（`/review-comments-evaluate`）
- **ブランチ名**: `fix/1965`（PR #2521 はマージ済み。修正は `fix/1965-followup`）
- **PR**: https://github.com/nijuniinc/bokudeli-event-new/pull/2521
- **Outdated 除外件数**: 0
- **レビュー非該当スキップ件数**: 2（レビュー依頼の定型文 1 件、Codex レビュー本文 6184677100（接続案内ボイラープレートのみ）1 件）
- **重複除外**: なし

### RC 一覧（サマリ）

| 対応 | RC | GitHub id | 評価 | ステータス | PRスコープ | ラベル | 種別 | 工数 | 要約 |
|:----:|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| [x] | RC-1 | 6184699551 | 👌 修正不要 | — | — | — | 👀 確認のみ | — | Copilot review overview（2 件の指摘への目次）<br>リンク先 #discussion_r4796472800 は RC-3、#discussion_r4796472845 は RC-5 で評価済み<br>目次自体に追加の修正要求はない |
| [x] | RC-2 | 4796454981 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 🐛 実害 | 🔧 微修正 | S | ポップアップで SNS 連携に成功しても、ストアの providerData が更新されない<br>`base/src/stores/currentUser.ts` の `linkProvider`（呼び出し元は profile / register/complete）<br>連携が同じ UID のため onAuthStateChanged が発火せず、「連携中」表示や連携解除ボタンが再読み込みまで出ない<br>連携成功直後に `refreshProviderData()` で現在ユーザーの providerData を同期した（ポップアップ認証後の遷移でも同期） |
| [x] | RC-3 | 4796472800 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX, 🐛 実害 | 🔧 微修正 | S | ポップアップで SNS 連携に成功しても、ストアの providerData が更新されない<br>`base/src/stores/currentUser.ts` の `linkProvider`（呼び出し元は profile / register/complete）<br>連携が同じ UID のため onAuthStateChanged が発火せず、「連携中」表示や連携解除ボタンが再読み込みまで出ない<br>連携成功直後に `refreshProviderData()` で現在ユーザーの providerData を同期した（ポップアップ認証後の遷移でも同期） |
| [x] | RC-4 | 4796454997 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | メール OTP 後のポップアップ連携で、予約した連携完了トーストが表示されない<br>`user/src/pages/pass-code.vue` の `completePendingLinkAfterEmailLogin`<br>同じ default レイアウトのまま遷移するため onMounted が走らず、後の再読み込みで無関係な画面に表示される<br>遷移を `useNavigateAfterSnsAuth` に置き換え、遷移後に予約トーストを消費・表示するようにした |
| [x] | RC-5 | 4796472845 | 🚨 必須修正 | ✅ 対応済み | 📌 スコープ内 | 👤 UX | 🔧 微修正 | S | メール OTP 後のポップアップ連携で、予約した連携完了トーストが表示されない<br>`user/src/pages/pass-code.vue` の `completePendingLinkAfterEmailLogin`<br>同じ default レイアウトのまま遷移するため onMounted が走らず、後の再読み込みで無関係な画面に表示される<br>遷移を `useNavigateAfterSnsAuth` に置き換え、遷移後に予約トーストを消費・表示するようにした |


---

**識別子**: RC-1（GitHub id: 6184699551）

**レビュワー**: Copilot（copilot-pull-request-reviewer[bot]）

**指摘箇所**: PR トップレベル（レビュー本文）

**該当コード（レビュー時点の diff）**:

```diff
（インライン指摘なし）
```

**レビュワーのコメント（原文）**:

<!-- ccr-overview-v2 -->

### 🟡 Changes recommended

Popup account linking leaves profile provider state stale, hiding the unlink button, while the email-OTP flow leaves its success toast unconsumed after navigation.

<details open>
<summary><strong>2 open issues</strong></summary>

- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [連携成功後にproviderDataが更新されない](https://github.com/nijuniinc/bokudeli-event-new/pull/2521#discussion_r4796472800) · New
- <picture><source media="(prefers-color-scheme: dark)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-dark.svg"><source media="(prefers-color-scheme: light)" srcset="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.svg"><img src="https://github.githubassets.com/static/images/icons/copilot-code-review/medium-v2-light.png" alt="Medium severity" width="62" height="18" align="texttop"></picture> [OTP後のポップアップ連携で予約トーストが表示されない](https://github.com/nijuniinc/bokudeli-event-new/pull/2521#discussion_r4796472845) · New
</details>

<details>
<summary><strong>What changed in this PR</strong></summary>

#1965 の Google 認証エラー対策として、SNS 認証をポップアップ優先に統一し、認証後の処理を共通化する PR です。

**変更内容:**
- ログイン・連携・再認証を、ポップアップがブロックされた場合のみリダイレクトへ切り替えます。
- 認証後の遷移と pending 連携処理を共通化し、キャンセル通知を追加します。
- フォールバック・認証後処理のテストを追加します。

| File | Description |
| ---- | ----------- |
| `user/​tests/​utils/​snsAuthEntry.test.ts` | SNS 認証開始・成功・キャンセルのテスト |
| `user/​tests/​router/​authReturnNavigation.test.ts` | 認証結果に応じた遷移のテスト |
| `user/​src/​utils/​useNavigateAfterSnsAuth.ts` | 認証後の遷移と予約通知の表示 |
| `user/​src/​utils/​snsAuthEntry.ts` | SNS 認証開始処理の共通化 |
| `user/​src/​router/​index.ts` | 認証復帰処理を共通関数へ委譲 |
| `user/​src/​router/​authReturnNavigation.ts` | 認証後の案内・遷移判定を集約 |
| `user/​src/​pages/​register/​index.vue` | 新規登録を共通認証処理へ移行 |
| `user/​src/​pages/​register/​complete.vue` | X 連携のキャンセル通知を追加 |
| `user/​src/​pages/​profile.vue` | SNS 連携のキャンセル通知を追加 |
| `user/​src/​pages/​pass-code.vue` | ポップアップ連携後の処理を全環境で実行 |
| `user/​src/​pages/​login.vue` | ログインを共通認証処理へ移行 |
| `user/​src/​locales/​messages/​ja.ts` | キャンセル通知の日本語文言を追加 |
| `base/​src/​utils/​redirect.ts` | pending 連携処理を共通化 |
| `base/​src/​utils/​redirect.test.ts` | ポップアップ経由の pending 連携テスト |
| `base/​src/​utils/​providerService.ts` | ポップアップ優先とフォールバックを実装 |
| `base/​src/​utils/​providerService.test.ts` | 認証方式の切り替え・キャンセルを検証 |
</details>

<sub>Review effort: Balanced</sub>

**コメント要約**:

- Copilot review overview（2 件の指摘への目次）
- リンク先 #discussion_r4796472800 は RC-3、#discussion_r4796472845 は RC-5 で評価済み
- 目次自体に追加の修正要求はない

**評価**: 👌 修正不要

**ステータス**: —

**PRスコープ**: —

**ラベル**: —

**変更種別**: 👀 確認のみ

**想定工数**: —

**判断理由**: 目次のみの overview。リンク先 2 件はインライン側（RC-3・RC-5）で評価し、修正済み。


---

**識別子**: RC-2（GitHub id: 4796454981）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `base/src/utils/providerService.ts:104`

**該当コード（レビュー時点の diff）**:

```diff
…（diff 先頭省略・3 行）
 
-export const signInByProviderService = async (providerService: ProviderIdType) => {
-  const provider = getProvider(providerService)
+/** 利用者がポップアップを閉じた・別のポップアップで置き換えられたときのエラーコード */
+const POPUP_CANCELLED_ERROR_CODES: readonly string[] = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']
 
-  if (import.meta.env.DEV) {
-    return await signInWithPopup(getAuth(), provider)
-  } else {
-    return await signInWithRedirect(getAuth(), provider)
+const getErrorCode = (error: unknown): string | null => {
+  if (typeof error !== 'object' || error == null || !('code' in error)) {
+    return null
   }
+  return typeof error.code === 'string' ? error.code : null
+}
+
+/** 利用者がポップアップを閉じたなど、SNS 認証がキャンセルされたときは true */
+export const isPopupCancelledError = (error: unknown): boolean => {
+  const code = getErrorCode(error)
+  return code != null && POPUP_CANCELLED_ERROR_CODES.includes(code)
 }
 
+/** ブラウザがポップアップをブロックしたときは true */
+export const isPopupBlockedError = (error: unknown): boolean => getErrorCode(error) === 'auth/popup-blocked'
+
 /**
+ * ポップアップ方式で認証し、ポップアップがブロックされたときだけリダイレクト方式でやり直す（#1965）。
  *
- * @param user
- * @param providerService
- * @returns
+ * - `openPopup` は await を挟まず同期的に呼び出す（ボタン押下の直後に window.open させ、ブロッカーに止められないため）。
+ *   呼び出し側もボタン押下から本関数までの間に await を挟まないこと。
+ * - 利用者がポップアップを閉じた場合（`auth/popup-closed-by-user` 等）はリダイレクトに切り替えず、そのまま throw する。
+ * - リダイレクトに切り替えた場合はページを離れるため、返る Promise は解決しない。
+ *   戻ってきたあとの処理は `getRedirectResult`（`redirect.ts` の `handleRedirect`）が担う。
  */
-export const linkByProviderService = async (user: User, providerService: ProviderIdType) => {
-  const provider = getProvider(providerService)
-
-  if (import.meta.env.DEV) {
-    return await linkWithPopup(user, provider)
-  } else {
-    return await linkWithRedirect(user, provider)
+export const runPopupWithRedirectFallback = async <T>(
+  openPopup: () => Promise<T>,
+  startRedirect: () => Promise<never>,
+): Promise<T> => {
+  try {
+    return await openPopup()
+  } catch (error: unknown) {
+    if (isPopupBlockedError(error)) {
+      return await startRedirect()
+    }
+    throw error
   }
 }
 
-export const reauthenticateByProviderService = async (user: User, providerService: ProviderIdType) => {
+export const signInByProviderService = (providerService: ProviderIdType): Promise<UserCredential> => {
   const provider = getProvider(providerService)
+  const auth = getAuth()
+  return runPopupWithRedirectFallback(
+    () => signInWithPopup(auth, provider),
+    () => signInWithRedirect(auth, provider),
+  )
+}
 
-  if (import.meta.env.DEV) {
-    return await reauthenticateWithPopup(user, provider)
-  } else {
-    return await reauthenticateWithRedirect(user, provider)
-  }
+/** 既存ユーザーに SNS アカウントを連携する（ポップアップ基本・ブロック時のみリダイレクト） */
+export const linkByProviderService = (user: User, providerService: ProviderIdType): Promise<UserCredential> => {
+  const provider = getProvider(providerService)
+  return runPopupWithRedirectFallback(
+    () => linkWithPopup(user, provider),
+    () => linkWithRedirect(user, provider),
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  ポップアップ連携成功後にストアの providerData を更新してください**

🚨 必須修正: 本番のプロフィール画面で SNS 連携のポップアップが成功しても、画面は未連携表示のままになります。`base/src/stores/currentUser.ts` の `linkProvider()` は連携後に `providerData` を更新せず、その更新を `onAuthStateChanged` に依存していますが、Firebase SDK は同じ UID への連携ではこの通知を発行せず、ユーザーの `providerData` 配列を差し替えます。そのため、ストアは古い配列を保持し、`profile.vue` の連携済みアカウント表示や連携解除操作がページ再読み込みまで利用できません。従来の本番のリダイレクトではストアが再生成されていましたが、ポップアップ方式では、連携成功後にストアの `providerData` を明示的に同期する必要があります。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**:

- ポップアップで SNS 連携に成功しても、ストアの providerData が更新されない
- `base/src/stores/currentUser.ts` の `linkProvider`（呼び出し元は profile / register/complete）
- 連携が同じ UID のため onAuthStateChanged が発火せず、「連携中」表示や連携解除ボタンが再読み込みまで出ない
- 連携成功直後に `refreshProviderData()` で現在ユーザーの providerData を同期した（ポップアップ認証後の遷移でも同期）

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 妥当。従来の本番はリダイレクトでページが再読み込みされストアが作り直されていたが、ポップアップ化で再読み込みが無くなり、本 PR で生じた不具合。`unlinkProvider` は既に providerData を更新しており、`linkProvider` 側だけ欠けていた。ストアに `refreshProviderData()` を追加し、`linkProvider` の連携直後と `useNavigateAfterSnsAuth`（ログイン・登録・パスコード後の自動連携）で呼ぶようにした。PR #2521 は評価前にマージ済みのため、追修正ブランチ `fix/1965-followup` の新 PR で対応（`base/src/stores/currentUser.test.ts` を追加）。


---

**識別子**: RC-3（GitHub id: 4796472800）

**レビュワー**: Copilot

**指摘箇所**: `base/src/utils/providerService.ts:104`

**該当コード（レビュー時点の diff）**:

```diff
…（diff 先頭省略・3 行）
 
-export const signInByProviderService = async (providerService: ProviderIdType) => {
-  const provider = getProvider(providerService)
+/** 利用者がポップアップを閉じた・別のポップアップで置き換えられたときのエラーコード */
+const POPUP_CANCELLED_ERROR_CODES: readonly string[] = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']
 
-  if (import.meta.env.DEV) {
-    return await signInWithPopup(getAuth(), provider)
-  } else {
-    return await signInWithRedirect(getAuth(), provider)
+const getErrorCode = (error: unknown): string | null => {
+  if (typeof error !== 'object' || error == null || !('code' in error)) {
+    return null
   }
+  return typeof error.code === 'string' ? error.code : null
+}
+
+/** 利用者がポップアップを閉じたなど、SNS 認証がキャンセルされたときは true */
+export const isPopupCancelledError = (error: unknown): boolean => {
+  const code = getErrorCode(error)
+  return code != null && POPUP_CANCELLED_ERROR_CODES.includes(code)
 }
 
+/** ブラウザがポップアップをブロックしたときは true */
+export const isPopupBlockedError = (error: unknown): boolean => getErrorCode(error) === 'auth/popup-blocked'
+
 /**
+ * ポップアップ方式で認証し、ポップアップがブロックされたときだけリダイレクト方式でやり直す（#1965）。
  *
- * @param user
- * @param providerService
- * @returns
+ * - `openPopup` は await を挟まず同期的に呼び出す（ボタン押下の直後に window.open させ、ブロッカーに止められないため）。
+ *   呼び出し側もボタン押下から本関数までの間に await を挟まないこと。
+ * - 利用者がポップアップを閉じた場合（`auth/popup-closed-by-user` 等）はリダイレクトに切り替えず、そのまま throw する。
+ * - リダイレクトに切り替えた場合はページを離れるため、返る Promise は解決しない。
+ *   戻ってきたあとの処理は `getRedirectResult`（`redirect.ts` の `handleRedirect`）が担う。
  */
-export const linkByProviderService = async (user: User, providerService: ProviderIdType) => {
-  const provider = getProvider(providerService)
-
-  if (import.meta.env.DEV) {
-    return await linkWithPopup(user, provider)
-  } else {
-    return await linkWithRedirect(user, provider)
+export const runPopupWithRedirectFallback = async <T>(
+  openPopup: () => Promise<T>,
+  startRedirect: () => Promise<never>,
+): Promise<T> => {
+  try {
+    return await openPopup()
+  } catch (error: unknown) {
+    if (isPopupBlockedError(error)) {
+      return await startRedirect()
+    }
+    throw error
   }
 }
 
-export const reauthenticateByProviderService = async (user: User, providerService: ProviderIdType) => {
+export const signInByProviderService = (providerService: ProviderIdType): Promise<UserCredential> => {
   const provider = getProvider(providerService)
+  const auth = getAuth()
+  return runPopupWithRedirectFallback(
+    () => signInWithPopup(auth, provider),
+    () => signInWithRedirect(auth, provider),
+  )
+}
 
-  if (import.meta.env.DEV) {
-    return await reauthenticateWithPopup(user, provider)
-  } else {
-    return await reauthenticateWithRedirect(user, provider)
-  }
+/** 既存ユーザーに SNS アカウントを連携する（ポップアップ基本・ブロック時のみリダイレクト） */
+export const linkByProviderService = (user: User, providerService: ProviderIdType): Promise<UserCredential> => {
+  const provider = getProvider(providerService)
+  return runPopupWithRedirectFallback(
+    () => linkWithPopup(user, provider),
+    () => linkWithRedirect(user, provider),
```

**レビュワーのコメント（原文）**:

[must] ポップアップ連携に成功しても、プロフィールの表示が「連携する」のまま残り、連携解除ボタンが表示されません。`base/src/stores/currentUser.ts:66–69` は `onAuthStateChanged` で `providerData` を更新していますが、同じ UID への連携ではこの通知は発火しません。同ファイルの `linkProvider` で、連携成功直後に `providerData.value = userCredential.user.providerData` を反映してください。

**コメント要約**:

- ポップアップで SNS 連携に成功しても、ストアの providerData が更新されない
- `base/src/stores/currentUser.ts` の `linkProvider`（呼び出し元は profile / register/complete）
- 連携が同じ UID のため onAuthStateChanged が発火せず、「連携中」表示や連携解除ボタンが再読み込みまで出ない
- 連携成功直後に `refreshProviderData()` で現在ユーザーの providerData を同期した（ポップアップ認証後の遷移でも同期）

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX, 🐛 実害

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-2 と同じ指摘（別レビュワー・別 GitHub id のため採番）。RC-2 の修正で解消。


---

**識別子**: RC-4（GitHub id: 4796454997）

**レビュワー**: Codex（chatgpt-codex-connector[bot]）

**指摘箇所**: `user/src/pages/pass-code.vue:179`

**該当コード（レビュー時点の diff）**:

```diff
@@ -161,26 +165,25 @@ const completePendingLinkAfterEmailLogin = async (): Promise<'linked' | 'skipped
     if (userCredential == null) {
       return 'skipped'
     }
-    // 本番は linkWithRedirect により /pass-code へ復帰し、router/index.ts が
-    // handleRedirect / updateProfileFromProviders / 完了トーストを処理する。
-    // DEV のみ linkWithPopup が同期的に UserCredential を返すため、ここで同期処理する。
-    if (import.meta.env.DEV) {
-      await updateProfileFromProviders(userCredential)
-      setPendingToast(
-        $t('profile.linkage_completed', {
-          snsName: $t(`sns_name['${userCredential.providerId}']`),
-        }),
-        'success',
-      )
-      const redirectPath = getRedirectPath() ?? '/'
-      await router.push(redirectPath)
-      return 'linked'
-    }
+    // ポップアップで連携できたときは、ここで後処理する（#1965）。
+    // ポップアップがブロックされたときは linkWithRedirect で /pass-code へ復帰し、
+    // router/index.ts が handleRedirect / updateProfileFromProviders / 完了トーストを処理する（ここには戻らない）。
+    await updateProfileFromProviders(userCredential)
+    setPendingToast(
+      $t('profile.linkage_completed', {
+        snsName: $t(`sns_name['${userCredential.providerId}']`),
+      }),
+      'success',
+    )
+    const redirectPath = getRedirectPath() ?? '/'
+    await router.push(redirectPath)
```

**レビュワーのコメント（原文）**:

**<sub><sub>![P2 Badge](https://img.shields.io/badge/P2-yellow?style=flat)</sub></sub>  OTP 後のポップアップ連携でも完了トーストを消費してください**

🚨 必須修正: メール OTP ログイン後の SNS 自動連携がポップアップで成功し、元のページやトップへ戻る場合、ここで予約した連携完了トーストが表示されません。`/pass-code` と通常ページは同じ default レイアウトを再利用しますが、`user/src/layouts/default.vue` が予約トーストを消費するのは `onMounted` のみで、この `router.push()` では再実行されません。予約が残るため、その後の再読み込みなどで遅れて無関係な画面に表示されることもあります。従来の本番フローではリダイレクトによる再読み込みで表示されていたので、今回追加した `useNavigateAfterSnsAuth` と同様に、同じレイアウト内の遷移後にもトーストを消費・表示してください。

Useful? React with 👍 / 👎.

<!-- codex-code-review-finding:v1 -->

**コメント要約**:

- メール OTP 後のポップアップ連携で、予約した連携完了トーストが表示されない
- `user/src/pages/pass-code.vue` の `completePendingLinkAfterEmailLogin`
- 同じ default レイアウトのまま遷移するため onMounted が走らず、後の再読み込みで無関係な画面に表示される
- 遷移を `useNavigateAfterSnsAuth` に置き換え、遷移後に予約トーストを消費・表示するようにした

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: 妥当。/pass-code と遷移先は同じ default レイアウトで、`router.push` では予約トーストが消費されない。従来の本番はリダイレクトの再読み込みで表示されていたため、本 PR で生じた不具合。login / register と同じ `useNavigateAfterSnsAuth` を使うようにした（遷移は push から replace になるが、リダイレクト復帰時の router ガードの遷移と同じ扱い）。PR #2521 は評価前にマージ済みのため、追修正ブランチ `fix/1965-followup` の新 PR で対応。


---

**識別子**: RC-5（GitHub id: 4796472845）

**レビュワー**: Copilot

**指摘箇所**: `user/src/pages/pass-code.vue:179`

**該当コード（レビュー時点の diff）**:

```diff
@@ -161,26 +165,25 @@ const completePendingLinkAfterEmailLogin = async (): Promise<'linked' | 'skipped
     if (userCredential == null) {
       return 'skipped'
     }
-    // 本番は linkWithRedirect により /pass-code へ復帰し、router/index.ts が
-    // handleRedirect / updateProfileFromProviders / 完了トーストを処理する。
-    // DEV のみ linkWithPopup が同期的に UserCredential を返すため、ここで同期処理する。
-    if (import.meta.env.DEV) {
-      await updateProfileFromProviders(userCredential)
-      setPendingToast(
-        $t('profile.linkage_completed', {
-          snsName: $t(`sns_name['${userCredential.providerId}']`),
-        }),
-        'success',
-      )
-      const redirectPath = getRedirectPath() ?? '/'
-      await router.push(redirectPath)
-      return 'linked'
-    }
+    // ポップアップで連携できたときは、ここで後処理する（#1965）。
+    // ポップアップがブロックされたときは linkWithRedirect で /pass-code へ復帰し、
+    // router/index.ts が handleRedirect / updateProfileFromProviders / 完了トーストを処理する（ここには戻らない）。
+    await updateProfileFromProviders(userCredential)
+    setPendingToast(
+      $t('profile.linkage_completed', {
+        snsName: $t(`sns_name['${userCredential.providerId}']`),
+      }),
+      'success',
+    )
+    const redirectPath = getRedirectPath() ?? '/'
+    await router.push(redirectPath)
```

**レビュワーのコメント（原文）**:

[must] メール OTP 後のポップアップ連携でも、遷移後に予約トーストを消費してください。同じ default レイアウトへ戻ると `onMounted` が再実行されず、連携完了通知が表示されないまま残り、後の再読み込みで表示されます。login/register と同様に `useNavigateAfterSnsAuth` を setup で初期化し、この遷移にも使ってください。

**コメント要約**:

- メール OTP 後のポップアップ連携で、予約した連携完了トーストが表示されない
- `user/src/pages/pass-code.vue` の `completePendingLinkAfterEmailLogin`
- 同じ default レイアウトのまま遷移するため onMounted が走らず、後の再読み込みで無関係な画面に表示される
- 遷移を `useNavigateAfterSnsAuth` に置き換え、遷移後に予約トーストを消費・表示するようにした

**評価**: 🚨 必須修正

**ステータス**: ✅ 対応済み

**PRスコープ**: 📌 スコープ内

**ラベル**: 👤 UX

**変更種別**: 🔧 微修正

**想定工数**: S

**判断理由**: RC-4 と同じ指摘（別レビュワー・別 GitHub id のため採番）。RC-4 の修正で解消。


---
